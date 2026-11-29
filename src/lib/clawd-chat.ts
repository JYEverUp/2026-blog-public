export const CLAWD_MAX_QUESTION_LENGTH = 500
export const CLAWD_CONTEXT_TURNS = 4
export const CLAWD_STREAM_TYPE = 'application/x-ndjson'

export type ClawdMessage = {
	role: 'user' | 'assistant'
	content: string
}

export type ClawdReply = {
	reply: string
	articles: { slug: string; title: string }[]
}

export type ClawdStreamEvent = { type: 'delta'; text: string } | { type: 'done'; articles: ClawdReply['articles'] } | { type: 'error'; message: string }

export async function* readClawdLines(body: ReadableStream<Uint8Array>) {
	const reader = body.getReader()
	const decoder = new TextDecoder()
	let buffer = ''
	let ended = false

	try {
		while (!ended) {
			const { done, value } = await reader.read()
			ended = done
			buffer += decoder.decode(value, { stream: !done })
			const lines = buffer.split('\n')
			buffer = lines.pop() ?? ''
			for (const line of lines) yield line.replace(/\r$/, '')
		}
		if (buffer) yield buffer.replace(/\r$/, '')
	} finally {
		if (!ended) await reader.cancel().catch(() => {})
		reader.releaseLock()
	}
}
