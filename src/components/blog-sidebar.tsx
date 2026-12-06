'use client'

import { motion } from 'motion/react'
import { ANIMATION_DELAY, INIT_DELAY } from '@/consts'
import LikeButton from '@/components/like-button'
import { ScrollTopButton } from '@/components/scroll-top-button'
import { useConfigStore } from '@/app/(home)/stores/config-store'

type BlogSidebarProps = {
	cover?: string
	summary?: string
	slug?: string
}

export function BlogSidebar({ cover, summary, slug }: BlogSidebarProps) {
	const { siteContent } = useConfigStore()
	const summaryInContent = siteContent.summaryInContent ?? false

	return (
		<div className='sticky top-[88px] flex w-[208px] shrink-0 flex-col items-start gap-4 self-start max-sm:hidden'>
			{cover && (
				<motion.div
					initial={{ opacity: 0, y: 8 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ delay: INIT_DELAY + ANIMATION_DELAY * 1 }}
					className='bg-card w-full rounded-2xl border p-3 backdrop-blur-md'>
					<img src={cover} alt='cover' className='h-auto w-full rounded-xl border object-cover' />
				</motion.div>
			)}

			{summary && !summaryInContent && (
				<motion.div
					initial={{ opacity: 0, y: 8 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ delay: INIT_DELAY + ANIMATION_DELAY * 2 }}
					className='bg-card w-full rounded-2xl border p-4 text-xs backdrop-blur-md'>
					<h2 className='text-secondary mb-2 text-xs font-semibold tracking-wider uppercase'>核心摘要</h2>
					<div className='text-secondary scrollbar-none max-h-[240px] cursor-text overflow-auto leading-relaxed'>{summary}</div>
				</motion.div>
			)}

			<div className='flex items-center gap-3'>
				<LikeButton slug={slug} delay={(INIT_DELAY + ANIMATION_DELAY * 4) * 1000} />
				<ScrollTopButton delay={INIT_DELAY + ANIMATION_DELAY * 5} />
			</div>
		</div>
	)
}
