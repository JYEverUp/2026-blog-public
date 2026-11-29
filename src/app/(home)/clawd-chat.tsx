import Link from 'next/link'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { CLAWD_CONTEXT_TURNS, CLAWD_MAX_QUESTION_LENGTH, type ClawdMessage, type ClawdReply } from '@/lib/clawd-chat'
import styles from './clawd-pet.module.css'

type ChatTurn = ClawdReply & { question: string }

type ClawdChatProps = {
	id: string
	open: boolean
	onClose: () => void
	onThinkingChange: (thinking: boolean) => void
}

export default function ClawdChat({ id, open, onClose, onThinkingChange }: ClawdChatProps) {
	const [draft, setDraft] = useState('')
	const [turns, setTurns] = useState<ChatTurn[]>([])
	const [pendingQuestion, setPendingQuestion] = useState('')
	const [error, setError] = useState('')
	const logRef = useRef<HTMLDivElement>(null)
	const requestRef = useRef<AbortController | null>(null)

	useEffect(() => () => requestRef.current?.abort(), [])

	useEffect(() => {
		const log = logRef.current
		if (open && log) log.scrollTop = log.scrollHeight
	}, [open, turns, pendingQuestion])

	async function sendQuestion(event: FormEvent<HTMLFormElement>) {
		event.preventDefault()
		const question = draft.trim()
		if (!question || requestRef.current) return

		const controller = new AbortController()
		requestRef.current = controller
		setDraft('')
		setError('')
		setPendingQuestion(question)
		onThinkingChange(true)

		const messages = turns.slice(-CLAWD_CONTEXT_TURNS).flatMap<ClawdMessage>(turn => [
			{ role: 'user', content: turn.question },
			{ role: 'assistant', content: turn.reply }
		])
		messages.push({ role: 'user', content: question })

		try {
			const response = await fetch('/api/clawd-chat', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ messages }),
				signal: controller.signal
			})
			const result = (await response.json().catch(() => null)) as (ClawdReply & { message?: string }) | null
			if (!response.ok || typeof result?.reply !== 'string' || !Array.isArray(result.articles)) {
				throw new Error(result?.message || 'Clawd 暂时没能回答，请再试一次。')
			}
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
						<p className={styles.assistantMessage}>Clawd 正在想…</p>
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
