import Link from 'next/link'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import {
	CLAWD_CONTEXT_TURNS,
	CLAWD_MAX_QUESTION_LENGTH,
	CLAWD_STREAM_TYPE,
	readClawdLines,
	type ClawdMessage,
	type ClawdReply,
	type ClawdStreamEvent
} from '@/lib/clawd-chat'
import styles from './clawd-pet.module.css'

type ChatTurn = ClawdReply & { question: string }

type ClawdChatProps = {
	id: string
	open: boolean
	onClose: () => void
	onThinkingChange: (thinking: boolean) => void
}

async function readChatResponse(response: Response, onText: (text: string) => void): Promise<ClawdReply> {
	if (response.ok && response.body && response.headers.get('content-type')?.includes(CLAWD_STREAM_TYPE)) {
		let reply = ''
		for await (const line of readClawdLines(response.body)) {
			if (!line) continue
			const event = JSON.parse(line) as ClawdStreamEvent
			if (event.type === 'delta') {
				reply += event.text
				onText(reply)
			} else if (event.type === 'done' && reply.trim() && Array.isArray(event.articles)) {
				return { reply: reply.trim(), articles: event.articles }
			} else if (event.type === 'error') {
				throw new Error(event.message)
			}
		}
		throw new Error('Clawd 的回复中断了，可以再问一次。')
	}

	const result = (await response.json().catch(() => null)) as (ClawdReply & { message?: string }) | null
	if (response.ok && typeof result?.reply === 'string' && Array.isArray(result.articles)) return result
	throw new Error(result?.message || 'Clawd 暂时没能回答，请再试一次。')
}

export default function ClawdChat({ id, open, onClose, onThinkingChange }: ClawdChatProps) {
	const [draft, setDraft] = useState('')
	const [turns, setTurns] = useState<ChatTurn[]>([])
	const [pendingQuestion, setPendingQuestion] = useState('')
	const [pendingReply, setPendingReply] = useState('')
	const [error, setError] = useState('')
	const logRef = useRef<HTMLDivElement>(null)
	const requestRef = useRef<AbortController | null>(null)

	useEffect(() => () => requestRef.current?.abort(), [])

	useEffect(() => {
		const log = logRef.current
		if (open && log) log.scrollTop = log.scrollHeight
	}, [open, turns, pendingQuestion, pendingReply])

	async function sendQuestion(event: FormEvent<HTMLFormElement>) {
		event.preventDefault()
		const question = draft.trim()
		if (!question || requestRef.current) return

		const controller = new AbortController()
		requestRef.current = controller
		setDraft('')
		setError('')
		setPendingQuestion(question)
		setPendingReply('')
		onThinkingChange(true)

		const messages = turns.slice(-CLAWD_CONTEXT_TURNS).flatMap<ClawdMessage>(turn => [
			{ role: 'user', content: turn.question },
			{ role: 'assistant', content: turn.reply }
		])
		messages.push({ role: 'user', content: question })

		try {
			const response = await fetch('/api/clawd-chat', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json', Accept: CLAWD_STREAM_TYPE },
				body: JSON.stringify({ messages }),
				signal: controller.signal
			})
			const result = await readChatResponse(response, setPendingReply)
			setTurns(current => [...current, { question, reply: result.reply, articles: result.articles }])
		} catch (cause) {
			if (!controller.signal.aborted) {
				setDraft(current => current || question)
				setError(cause instanceof Error ? cause.message : 'Clawd 暂时没能回答，请再试一次。')
			}
		} finally {
			requestRef.current = null
			if (!controller.signal.aborted) {
				setPendingQuestion('')
				setPendingReply('')
				onThinkingChange(false)
			}
		}
	}

	return (
		<section
			id={id}
			className={styles.chat}
			aria-labelledby={id + '-title'}
			hidden={!open}
			onKeyDown={event => {
				if (event.key === 'Escape') onClose()
			}}>
			<header className={styles.chatHeader}>
				<h2 id={id + '-title'}>Clawd</h2>
				<button type='button' className={styles.closeChat} aria-label='关闭 Clawd 聊天' onClick={onClose}>
					<X size={18} aria-hidden='true' />
				</button>
			</header>
			<div ref={logRef} className={styles.chatLog} role='log' aria-label='聊天记录'>
				<p className={styles.assistantMessage}>嗨，我是 Clawd。想找文章，或者有个技术问题？</p>
				{turns.map((turn, index) => (
					<div key={index} className={styles.turn}>
						<p className={styles.userMessage}>{turn.question}</p>
						<div className={styles.assistantMessage}>
							<p>{turn.reply}</p>
							{turn.articles.length > 0 && (
								<ul className={styles.articleLinks}>
									{turn.articles.map(({ slug, title }) => (
										<li key={slug}>
											<Link href={'/blog/' + encodeURIComponent(slug)}>{title}</Link>
										</li>
									))}
								</ul>
							)}
						</div>
					</div>
				))}
				{pendingQuestion && (
					<div className={styles.turn}>
						<p className={styles.userMessage}>{pendingQuestion}</p>
						<p className={styles.assistantMessage} aria-live='off'>
							{pendingReply || 'Clawd 正在想…'}
						</p>
					</div>
				)}
			</div>
			{error && (
				<p className={styles.chatError} role='alert'>
					{error}
				</p>
			)}
			<form className={styles.chatForm} onSubmit={sendQuestion}>
				<input
					aria-label='发给 Clawd 的消息'
					placeholder='问问 Clawd…'
					value={draft}
					onChange={event => setDraft(event.target.value)}
					maxLength={CLAWD_MAX_QUESTION_LENGTH}
					required
				/>
				<button type='submit' disabled={!draft.trim() || !!pendingQuestion}>
					发送
				</button>
			</form>
		</section>
	)
}
