export const CLAWD_MAX_QUESTION_LENGTH = 500
export const CLAWD_CONTEXT_TURNS = 4

export type ClawdMessage = {
	role: 'user' | 'assistant'
	content: string
}

export type ClawdReply = {
	reply: string
	articles: { slug: string; title: string }[]
}
