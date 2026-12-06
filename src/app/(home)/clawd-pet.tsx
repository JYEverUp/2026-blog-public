'use client'

import { useEffect, useId, useRef, useState } from 'react'
import ClawdChat from './clawd-chat'
import styles from './clawd-pet.module.css'

const COLLAPSED_KEY = 'blog:clawd-collapsed'

function ClawdSprite({ waving = false, thinking = false }: { waving?: boolean; thinking?: boolean }) {
	return (
		<span className={styles.sprite} data-waving={waving || undefined} data-thinking={thinking || undefined} aria-hidden='true'>
			<span className={styles.body} />
			<span className={styles.eyes} />
		</span>
	)
}

export default function ClawdPet() {
	const contentId = useId()
	const chatId = useId()
	const [collapsed, setCollapsed] = useState<boolean | null>(null)
	const [chatOpen, setChatOpen] = useState(false)
	const [greeting, setGreeting] = useState(0)
	const [thinking, setThinking] = useState(false)
	const petButtonRef = useRef<HTMLButtonElement>(null)

	useEffect(() => {
		const defaultCollapsed = window.innerWidth < 640
		try {
			const saved = window.localStorage.getItem(COLLAPSED_KEY)
			setCollapsed(saved !== null ? saved === 'true' : defaultCollapsed)
		} catch {
			setCollapsed(defaultCollapsed)
		}
	}, [])

	if (collapsed === null) return null

	function toggleChat() {
		setChatOpen(!chatOpen)
		if (!chatOpen) setGreeting(count => count + 1)
	}

	function closeChat() {
		setChatOpen(false)
		petButtonRef.current?.focus()
	}

	function toggleClawd() {
		const next = !collapsed
		setChatOpen(false)
		setCollapsed(next)
		try {
			window.localStorage.setItem(COLLAPSED_KEY, String(next))
		} catch {
			// The control still works when browser storage is unavailable.
		}
	}

	return (
		<div className={styles.pet}>
			<div id={contentId} className={styles.content} hidden={collapsed}>
				<button
					ref={petButtonRef}
					type='button'
					className={styles.greetButton}
					onClick={toggleChat}
					aria-label='和 Clawd 聊天'
					aria-controls={chatId}
					aria-expanded={chatOpen}>
					<ClawdSprite key={greeting} waving={greeting > 0} thinking={thinking} />
				</button>
				<ClawdChat id={chatId} open={chatOpen} onClose={closeChat} onThinkingChange={setThinking} />
			</div>
			<button type='button' className={styles.toggleButton} onClick={toggleClawd} aria-controls={contentId} aria-expanded={!collapsed}>
				{collapsed ? (
					<>
						<ClawdSprite />
						唤回 Clawd
					</>
				) : (
					'收起'
				)}
			</button>
		</div>
	)
}
