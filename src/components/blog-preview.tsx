'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { ArrowLeft, Calendar, Clock } from 'lucide-react'
import { INIT_DELAY } from '@/consts'
import { useMarkdownRender } from '@/hooks/use-markdown-render'
import { useSize } from '@/hooks/use-size'
import { BlogSidebar } from '@/components/blog-sidebar'
import { BlogToc } from '@/components/blog-toc'
import { SidebarNavCard } from '@/components/nav-card'
import { useConfigStore } from '@/app/(home)/stores/config-store'

type BlogPreviewProps = {
	markdown: string
	title: string
	tags: string[]
	date: string
	summary?: string
	cover?: string
	slug?: string
}

export function BlogPreview({ markdown, title, tags, date, summary, cover, slug }: BlogPreviewProps) {
	const { maxSM: isMobile } = useSize()
	const { content, toc, loading } = useMarkdownRender(markdown)
	const { siteContent } = useConfigStore()
	const summaryInContent = siteContent.summaryInContent ?? false
	const [readProgress, setReadProgress] = useState(0)

	const readingStats = useMemo(() => {
		const plain = markdown
			.replace(/```[\s\S]*?```/g, ' ')
			.replace(/!\[.*?\]\(.*?\)/g, ' ')
			.replace(/[#>*`_\-\[\]()]/g, ' ')
			.trim()
		const cjkChars = (plain.match(/[\u4e00-\u9fa5]/g) || []).length
		const latinWords = (plain.replace(/[\u4e00-\u9fa5]/g, ' ').match(/[a-zA-Z0-9_]+/g) || []).length
		const wordCount = cjkChars + latinWords
		const minutes = Math.max(1, Math.round(wordCount / 380))
		return { wordCount, minutes }
	}, [markdown])

	useEffect(() => {
		const updateProgress = () => {
			const doc = document.documentElement
			const maxScroll = doc.scrollHeight - window.innerHeight
			if (maxScroll <= 0) {
				setReadProgress(0)
				return
			}
			setReadProgress(Math.min(1, Math.max(0, window.scrollY / maxScroll)))
		}
		updateProgress()
		window.addEventListener('scroll', updateProgress, { passive: true })
		window.addEventListener('resize', updateProgress)
		return () => {
			window.removeEventListener('scroll', updateProgress)
			window.removeEventListener('resize', updateProgress)
		}
	}, [])

	if (loading) {
		return <div className='text-secondary flex h-full items-center justify-center text-sm'>渲染中...</div>
	}

	return (
		<>
			{/* Reading progress bar */}
			<div className='pointer-events-none fixed inset-x-0 top-0 z-40 h-[3px] bg-transparent'>
				<div
					className='bg-linear h-full transition-[width] duration-100 ease-out'
					style={{ width: `${Math.round(readProgress * 100)}%` }}
				/>
			</div>

			<div className='mx-auto flex max-w-[1364px] justify-center gap-6 px-6 pt-10 pb-16 max-lg:pt-24 max-sm:px-3'>
				{!isMobile && (
					<aside aria-label='文章导航与目录' className='sticky top-6 flex w-[216px] shrink-0 flex-col items-end gap-3 self-start max-lg:hidden'>
						<SidebarNavCard />
						<BlogToc toc={toc} delay={INIT_DELAY} />
					</aside>
				)}

				<motion.article
					initial={{ opacity: 0, y: 12 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ delay: INIT_DELAY / 2 }}
					className='card bg-article static min-w-0 flex-1 overflow-auto rounded-3xl! px-8 py-9 sm:px-12 sm:py-10'>
					<div>
						<div className='mb-6 flex flex-wrap items-center justify-between gap-3'>
							<Link
								href='/blog'
								className='text-secondary hover:text-brand inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/70 px-3 py-1 text-xs font-medium transition-colors'>
								<ArrowLeft className='h-3.5 w-3.5' />
								<span>返回文章列表</span>
							</Link>

							<div className='text-secondary flex items-center gap-3 text-xs'>
								<span className='inline-flex items-center gap-1'>
									<Calendar className='h-3.5 w-3.5' />
									{date}
								</span>
								<span className='inline-flex items-center gap-1'>
									<Clock className='h-3.5 w-3.5' />约 {readingStats.minutes} 分钟 · {readingStats.wordCount.toLocaleString()} 字
								</span>
							</div>
						</div>

						<h1 className='text-primary text-2xl leading-snug font-bold tracking-tight sm:text-[28px]'>{title}</h1>

						{tags.length > 0 && (
							<div className='mt-4 flex flex-wrap items-center gap-2'>
								{tags.map(t => (
									<span
										key={t}
										className='bg-brand/10 text-brand rounded-full px-2.5 py-0.5 text-xs font-medium'>
										#{t}
									</span>
								))}
							</div>
						)}

						{summary && summaryInContent && (
							<div className='border-brand/40 text-secondary mt-6 rounded-r-xl border-l-2 bg-white/60 px-4 py-3 text-sm leading-relaxed'>
								{summary}
							</div>
						)}

						<div className='border-primary/8 mt-6 border-t pt-6'>
							<div className='prose max-w-none cursor-text'>{content}</div>
						</div>
					</div>
				</motion.article>

				{!isMobile && (
					<div className='hidden shrink-0 xl:block'>
						<BlogSidebar cover={cover} summary={summary} slug={slug} />
					</div>
				)}
			</div>
		</>
	)
}
