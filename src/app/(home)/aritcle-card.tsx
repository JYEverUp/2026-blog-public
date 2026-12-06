import Card from '@/components/card'
import { useCenterStore } from '@/hooks/use-center'
import { useLatestBlog } from '@/hooks/use-blog-index'
import { useConfigStore } from './stores/config-store'
import { CARD_SPACING } from '@/consts'
import dayjs from 'dayjs'
import Link from 'next/link'
import { FileText } from 'lucide-react'
import { HomeDraggableLayer } from './home-draggable-layer'

export default function ArticleCard() {
	const center = useCenterStore()
	const { cardStyles, siteContent } = useConfigStore()
	const { blog, loading } = useLatestBlog()
	const styles = cardStyles.articleCard
	const hiCardStyles = cardStyles.hiCard

	const x = styles.offsetX !== null ? center.x + styles.offsetX : center.x - hiCardStyles.width / 2 - CARD_SPACING - styles.width
	const y = styles.offsetY !== null ? center.y + styles.offsetY : center.y + hiCardStyles.height / 2 + CARD_SPACING

	return (
		<HomeDraggableLayer cardKey='articleCard' x={x} y={y} width={styles.width} height={styles.height}>
			<Card
				order={styles.order}
				width={styles.width}
				height={styles.height}
				x={x}
				y={y}
				className='flex flex-col p-5 max-sm:static max-sm:h-auto! max-sm:w-[min(360px,calc(100vw-32px))]!'>
				{siteContent.enableChristmas && (
					<>
						<img
							src='/images/christmas/snow-9.webp'
							alt='Christmas decoration'
							className='pointer-events-none absolute'
							style={{ width: 140, left: -12, top: -16, opacity: 0.8 }}
						/>
					</>
				)}

				<div className='flex items-center justify-between'>
					<h2 className='text-secondary text-xs font-medium tracking-wide'>最新文章</h2>
					{blog && <span className='text-secondary/80 text-xs'>{dayjs(blog.date).format('YYYY/M/D')}</span>}
				</div>

				{loading ? (
					<div className='flex flex-1 items-center justify-center'>
						<span className='text-secondary text-xs'>加载中...</span>
					</div>
				) : blog ? (
					<Link href={`/blog/${blog.slug}`} className='group mt-2.5 flex flex-1 items-start gap-3 transition-opacity hover:opacity-85'>
						{blog.cover ? (
							<img src={blog.cover} alt='cover' className='h-12 w-12 shrink-0 rounded-xl border object-cover' />
						) : (
							<div className='from-brand/15 to-brand-secondary/20 text-brand grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-white/80 bg-gradient-to-br'>
								<FileText className='h-5 w-5' />
							</div>
						)}
						<div className='min-w-0 flex-1'>
							<h3 className='group-hover:text-brand line-clamp-1 text-sm font-medium transition-colors'>{blog.title || blog.slug}</h3>
							{blog.summary && <p className='text-secondary mt-1.5 line-clamp-3 text-xs leading-relaxed'>{blog.summary}</p>}
						</div>
					</Link>
				) : (
					<div className='flex flex-1 items-center justify-center'>
						<span className='text-secondary text-xs'>暂无文章</span>
					</div>
				)}
			</Card>
		</HomeDraggableLayer>
	)
}
