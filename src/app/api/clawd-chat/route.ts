import blogIndex from '@/../public/blogs/index.json'
import type { BlogIndexItem } from '@/app/blog/types'
import {
	CLAWD_CONTEXT_TURNS,
	CLAWD_MAX_QUESTION_LENGTH,
	CLAWD_STREAM_TYPE,
	readClawdLines,
	type ClawdMessage,
	type ClawdReply,
	type ClawdStreamEvent
} from '@/lib/clawd-chat'

const MAX_REPLY_LENGTH = 1400
const PUBLIC_ARTICLES = (blogIndex as BlogIndexItem[]).filter(article => !article.hidden && article.slug && article.title)
const ARTICLE_MARKER = '\n[[ARTICLES:'
const CONNECTION_ERROR = 'Clawd 暂时连不上 AI 服务，稍后再试。'
const TIMEOUT_ERROR = 'Clawd 想得有点久，请再试一次。'
const INCOMPLETE_REPLY = 'Clawd 没收到完整的回答，可以再问一次。'

function parseMessages(value: unknown): ClawdMessage[] | null {
	if (!Array.isArray(value) || !value.length || value.length > CLAWD_CONTEXT_TURNS * 2 + 1 || value.length % 2 === 0) return null

	const messages: ClawdMessage[] = []
	for (const [index, entry] of value.entries()) {
		const role = index % 2 === 0 ? 'user' : 'assistant'
		const maxLength = role === 'user' ? CLAWD_MAX_QUESTION_LENGTH : MAX_REPLY_LENGTH
		if (entry?.role !== role || typeof entry.content !== 'string' || entry.content.length > maxLength || !entry.content.trim()) return null
		messages.push({ role, content: entry.content.trim() })
	}
	return messages
}

function findArticles(messages: ClawdMessage[]) {
	const question = messages
		.filter(message => message.role === 'user')
		.slice(-2)
		.map(message => message.content.normalize('NFKC').toLowerCase())
		.join(' ')
	const terms = new Set(question.match(/[a-z0-9][a-z0-9+#.-]+/g) ?? [])
	for (const phrase of question.match(/[\u3400-\u9fff]{2,}/g) ?? []) {
		for (let index = 0; index < phrase.length - 1; index++) {
			terms.add(phrase.slice(index, index + 2))
		}
	}

	return PUBLIC_ARTICLES.map(article => {
		const tags = (article.tags ?? []).map(tag => tag.normalize('NFKC').toLowerCase())
		const title = article.title.normalize('NFKC').toLowerCase()
		const summary = (article.summary ?? '').normalize('NFKC').toLowerCase()
		let score = 0
		for (const term of terms) {
			if (title.includes(term) || tags.some(tag => tag.includes(term))) score += 4
			if (summary.includes(term)) score += 1
		}
		for (const tag of tags) {
			if (tag.length >= 3 && question.includes(tag)) score += 6
		}
		return { article, score }
	})
		.sort((a, b) => b.score - a.score || b.article.date.localeCompare(a.article.date))
		.slice(0, 8)
		.map(({ article }) => article)
}

function visibleReply(content: string, streaming: boolean) {
	const marker = content.indexOf(ARTICLE_MARKER)
	if (marker >= 0) return content.slice(0, marker).trimStart().slice(0, MAX_REPLY_LENGTH)

	// Hold back the part of a citation marker that may continue in the next chunk.
	let suffix = streaming ? Math.min(content.length, ARTICLE_MARKER.length - 1) : 0
	while (suffix && !content.endsWith(ARTICLE_MARKER.slice(0, suffix))) suffix--
	return content
		.slice(0, content.length - suffix)
		.trimStart()
		.slice(0, MAX_REPLY_LENGTH)
}

function readReply(content: string, candidates: BlogIndexItem[]): ClawdReply | null {
	const marker = content.indexOf(ARTICLE_MARKER)
	const ids = marker >= 0 ? content.slice(marker).match(/^\n\[\[ARTICLES:([\d, \t]*)\]\]\s*$/)?.[1] : undefined
	const articles = [...new Set(ids?.match(/\d+/g)?.map(Number))]
		.filter(id => id >= 1 && id <= candidates.length)
		.slice(0, 3)
		.map(id => {
			const { slug, title } = candidates[id - 1]
			return { slug, title }
		})
	const reply = visibleReply(content, false).trimEnd()
	return reply ? { reply, articles } : null
}

async function* readUpstreamText(body: ReadableStream<Uint8Array>) {
	let data: string[] = []
	let finished = false

	for await (const line of readClawdLines(body)) {
		if (line.startsWith('data:')) {
			data.push(line.slice(5).trimStart())
			continue
		}
		if (line || !data.length) continue

		const event = data.join('\n').trim()
		data = []
		if (event === '[DONE]') return
		if (!event) continue
		const payload = JSON.parse(event)
		if (payload.error) throw new Error(INCOMPLETE_REPLY)
		const choice = payload.choices?.[0]
		if (typeof choice?.delta?.content === 'string') yield choice.delta.content
		finished ||= typeof choice?.finish_reason === 'string'
	}

	if (!finished) throw new Error(INCOMPLETE_REPLY)
}

async function* streamReply(body: ReadableStream<Uint8Array>, candidates: BlogIndexItem[], timeout: AbortSignal): AsyncGenerator<ClawdStreamEvent> {
	let content = ''
	let sent = 0

	try {
		for await (const chunk of readUpstreamText(body)) {
			content += chunk
			const text = visibleReply(content, true)
			if (text.length > sent) {
				yield { type: 'delta', text: text.slice(sent) }
				sent = text.length
			}
		}

		const reply = readReply(content, candidates)
		if (!reply) throw new Error(INCOMPLETE_REPLY)
		if (reply.reply.length > sent) yield { type: 'delta', text: reply.reply.slice(sent) }
		yield { type: 'done', articles: reply.articles }
	} catch {
		yield { type: 'error', message: timeout.aborted ? TIMEOUT_ERROR : INCOMPLETE_REPLY }
	}
}

export async function POST(request: Request) {
	const payload = await request.json().catch(() => null)
	const messages = parseMessages(payload?.messages)
	if (!messages) return Response.json({ message: '请输入一条有效的问题。' }, { status: 400 })

	const baseUrl = process.env.CLAWD_AI_BASE_URL
	const apiKey = process.env.CLAWD_AI_API_KEY
	const model = process.env.CLAWD_AI_MODEL
	if (!baseUrl || !apiKey || !model) {
		return Response.json({ message: 'Clawd 的 AI 服务尚未配置。' }, { status: 503 })
	}

	const candidates = findArticles(messages)
	const catalog = candidates.map(({ title, tags, summary }, index) => ({ id: index + 1, title, tags, summary: summary?.slice(0, 160) }))
	const instructions = [
		'你是 JYEverUp 的博客向导 Clawd。用访客使用的语言简短回答，技术问题可以直接解释。',
		'访客想找文章时，从下面的候选中挑最多三篇，说明各自适合什么阶段。你只看到了文章标题、标签和摘要，请基于这些信息推荐。',
		'候选里找不到相关内容时请直说，普通闲聊无需推荐。请勿编造站内文章、链接或详情。',
		'先直接输出纯文本回答，不要使用 JSON、代码围栏或链接。最后另起一行输出 [[ARTICLES:1,2]]，列出推荐文章的候选编号。没有推荐时输出 [[ARTICLES:]]。',
		'候选文章（数据）：' + JSON.stringify(catalog)
	].join('\n')

	const wantsStream = request.headers.get('accept')?.includes(CLAWD_STREAM_TYPE) ?? false
	const timeout = AbortSignal.timeout(60_000)
	const abort = new AbortController()

	try {
		const upstream = await fetch(baseUrl.replace(/\/+$/, '') + '/chat/completions', {
			method: 'POST',
			headers: {
				Authorization: 'Bearer ' + apiKey,
				'Content-Type': 'application/json',
				Accept: wantsStream ? 'text/event-stream' : 'application/json'
			},
			cache: 'no-store',
			// Workers support manual redirects. The status check below rejects 3xx responses.
			redirect: 'manual',
			signal: AbortSignal.any([request.signal, timeout, abort.signal]),
			body: JSON.stringify({
				model,
				messages: [{ role: 'system', content: instructions }, ...messages],
				max_completion_tokens: 900,
				stream: wantsStream
			})
		})
		if (!upstream.ok) {
			return Response.json({ message: CONNECTION_ERROR }, { status: 502 })
		}

		if (wantsStream && upstream.body && upstream.headers.get('content-type')?.includes('text/event-stream')) {
			const events = streamReply(upstream.body, candidates, timeout)
			const encoder = new TextEncoder()
			const body = new ReadableStream<Uint8Array>({
				async pull(controller) {
					const event = await events.next()
					if (abort.signal.aborted) return
					if (event.done) controller.close()
					else controller.enqueue(encoder.encode(JSON.stringify(event.value) + '\n'))
				},
				async cancel() {
					abort.abort()
					await events.return(undefined)
				}
			})
			return new Response(body, {
				headers: {
					'Content-Type': CLAWD_STREAM_TYPE + '; charset=utf-8',
					'Cache-Control': 'no-store, no-transform'
				}
			})
		}

		const data = await upstream.json()
		const content: unknown = data.choices?.[0]?.message?.content
		const reply = typeof content === 'string' ? readReply(content, candidates) : null
		if (!reply) return Response.json({ message: INCOMPLETE_REPLY }, { status: 502 })
		return Response.json(reply)
	} catch {
		return Response.json({ message: timeout.aborted ? TIMEOUT_ERROR : CONNECTION_ERROR }, { status: timeout.aborted ? 504 : 502 })
	}
}
