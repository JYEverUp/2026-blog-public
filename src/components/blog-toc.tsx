'use client'

import clsx from 'clsx'
import { motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'

type TocItem = {
	id: string
	text: string
	level: number
}

type BlogTocProps = {
	toc: TocItem[]
	delay?: number
}

export function BlogToc({ toc, delay = 0 }: BlogTocProps) {
	const [activeIds, setActiveIds] = useState<Set<string>>(new Set())
	const baseLevel = toc.reduce((level, item) => Math.min(level, item.level), 6)
	const minActiveId = useMemo(() => {
		return Array.from(activeIds).sort((a, b) => toc.findIndex(item => item.id === a) - toc.findIndex(item => item.id === b))[0]
	}, [activeIds, toc])

	useEffect(() => {
		if (toc.length === 0) return

		const observers = new Map<string, IntersectionObserver>()

		toc.forEach(item => {
			const element = document.getElementById(item.id)
			if (!element) return

			const observer = new IntersectionObserver(
				entries => {
					entries.forEach(entry => {
						setActiveIds(prev => {
							const newSet = new Set(prev)
							if (entry.isIntersecting) newSet.add(entry.target.id)
							else newSet.delete(entry.target.id)

							return newSet
						})
					})
				},
				{
					rootMargin: '-112px 0px -100px 0px',
					threshold: 0
				}
			)

			observer.observe(element)
			observers.set(item.id, observer)
		})

		return () => {
			observers.forEach(observer => observer.disconnect())
		}
	}, [toc])

	return (
		<motion.div
			initial={{ opacity: 0, y: 8 }}
			animate={{ opacity: 1, y: 0 }}
			transition={{ delay }}
			className='bg-card w-full rounded-2xl border p-4 text-xs backdrop-blur-md'>
			<h2 className='text-secondary mb-3 text-xs font-semibold tracking-wider uppercase'>目录</h2>
			<div className='border-primary/10 relative max-h-[calc(100vh-214px)] space-y-2 overflow-y-auto border-l pl-3 pr-1'>
				{toc.length === 0 && <div className='text-secondary'>暂无目录</div>}
				{toc.map(item => {
					const isActive = item.id === minActiveId
					return (
						<a
							key={item.id + item.level}
							href={`#${encodeURIComponent(item.id)}`}
							className={clsx(
								'relative block leading-relaxed [overflow-wrap:anywhere] transition-colors',
								isActive ? 'text-brand font-medium' : 'text-secondary hover:text-primary'
							)}
							style={{ paddingInlineStart: (item.level - baseLevel) * 10 }}>
							{isActive && <span className='bg-brand absolute top-1.5 -left-[14px] h-3 w-[3px] rounded-full' />}
							{item.text}
						</a>
					)
				})}
			</div>
		</motion.div>
	)
}
