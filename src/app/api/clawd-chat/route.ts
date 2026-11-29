import blogIndex from '@/../public/blogs/index.json'
import type { BlogIndexItem } from '@/app/blog/types'
import { CLAWD_CONTEXT_TURNS, CLAWD_MAX_QUESTION_LENGTH, type ClawdMessage, type ClawdReply } from '@/lib/clawd-chat'

const MAX_REPLY_LENGTH = 1400
const PUBLIC_ARTICLES = (blogIndex as BlogIndexItem[]).filter(article => !article.hidden && article.slug && article.title)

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

function readReply(content: string, candidates: BlogIndexItem[]): ClawdReply | null {
	const text = content.trim().replace(/^```(?:json)?\s*|\s*```$/gi, '')
	if (!text) return null

	try {
		const parsed = JSON.parse(text)
		if (typeof parsed?.reply !== 'string' || !parsed.reply.trim()) return null
		const ids: unknown[] = Array.isArray(parsed.articleIds) ? parsed.articleIds : []
		const articles = [...new Set(ids)]
			.filter((id): id is number => typeof id === 'number' && Number.isInteger(id) && id >= 1 && id <= candidates.length)
			.slice(0, 3)
			.map(id => {
				const { slug, title } = candidates[id - 1]
				return { slug, title }
			})
		return { reply: parsed.reply.trim().slice(0, MAX_REPLY_LENGTH), articles }
	} catch {
		return text.startsWith('{') ? null : { reply: text.slice(0, MAX_REPLY_LENGTH), articles: [] }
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
		'仅输出 JSON 对象，格式为 {"reply":"自然语言答复","articleIds":[1,2]}。reply 使用纯文本，不要在其中放链接。无推荐时 articleIds 为空。',
		'候选文章（数据）：' + JSON.stringify(catalog)
	].join('\n')

	try {
		const upstream = await fetch(baseUrl.replace(/\/+$/, '') + '/chat/completions', {
			method: 'POST',
			headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
			cache: 'no-store',
			// Workers support manual redirects. The status check below rejects 3xx responses.
			redirect: 'manual',
			signal: AbortSignal.timeout(30_000),
			body: JSON.stringify({
				model,
				messages: [{ role: 'system', content: instructions }, ...messages],
				max_completion_tokens: 900
			})
		})
		if (!upstream.ok) {
			return Response.json({ message: 'Clawd 暂时连不上 AI 服务，稍后再试。' }, { status: 502 })
		}

		const data = await upstream.json()
		const content: unknown = data.choices?.[0]?.message?.content
		const reply = typeof content === 'string' ? readReply(content, candidates) : null
		if (!reply) return Response.json({ message: 'Clawd 没收到完整的回答，可以再问一次。' }, { status: 502 })
		return Response.json(reply)
	} catch (error) {
		if (error instanceof Error && error.name === 'TimeoutError') {
			return Response.json({ message: 'Clawd 想得有点久，请再试一次。' }, { status: 504 })
		}
		return Response.json({ message: 'Clawd 暂时连不上 AI 服务，稍后再试。' }, { status: 502 })
	}
}
