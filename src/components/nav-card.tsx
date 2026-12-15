'use client'

import Card from '@/components/card'
import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { useCenterStore } from '@/hooks/use-center'
import { CARD_SPACING } from '@/consts'
import ScrollOutlineSVG from '@/svgs/scroll-outline.svg'
import ScrollFilledSVG from '@/svgs/scroll-filled.svg'
import ProjectsFilledSVG from '@/svgs/projects-filled.svg'
import ProjectsOutlineSVG from '@/svgs/projects-outline.svg'
import AboutFilledSVG from '@/svgs/about-filled.svg'
import AboutOutlineSVG from '@/svgs/about-outline.svg'
import ShareFilledSVG from '@/svgs/share-filled.svg'
import ShareOutlineSVG from '@/svgs/share-outline.svg'
import { usePathname } from 'next/navigation'
import clsx from 'clsx'
import { cn } from '@/lib/utils'
import { useSize } from '@/hooks/use-size'
import { useConfigStore } from '@/app/(home)/stores/config-store'
import { HomeDraggableLayer } from '@/app/(home)/home-draggable-layer'

const NAV_ITEMS = [
	{
		icon: ScrollOutlineSVG,
		iconActive: ScrollFilledSVG,
		label: '近期文章',
		shortLabel: '文章',
		href: '/blog'
	},
	{
		icon: ProjectsOutlineSVG,
		iconActive: ProjectsFilledSVG,
		label: '我的项目',
		shortLabel: '项目',
		href: '/projects'
	},
	{
		icon: ShareOutlineSVG,
		iconActive: ShareFilledSVG,
		label: '工程图谱',
		shortLabel: '图谱',
		href: '/share'
	},
	{
		icon: AboutOutlineSVG,
		iconActive: AboutFilledSVG,
		label: '关于我',
		shortLabel: '关于',
		href: '/about'
	}
]

function useActiveNavIndex() {
	const pathname = usePathname()
	return useMemo(() => {
		const index = NAV_ITEMS.findIndex(item => pathname === item.href || (item.href !== '/' && pathname.startsWith(`${item.href}/`)))
		return index >= 0 ? index : null
	}, [pathname])
}

/**
 * Compact pill navigation placed above the article TOC so it scrolls alongside the sidebar.
 */
export function SidebarNavCard() {
	const pathname = usePathname()
	const activeIndex = useActiveNavIndex()
	const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
	const displayIndex = hoveredIndex ?? activeIndex

	useEffect(() => {
		setHoveredIndex(null)
	}, [pathname])

	return (
		<motion.div
			initial={{ opacity: 0, y: 8 }}
			animate={{ opacity: 1, y: 0 }}
			transition={{ duration: 0.25 }}
			className='bg-card squircle flex h-[56px] w-[216px] shrink-0 items-center gap-2 rounded-full! border px-2.5 py-2 shadow-[0_20px_42px_-26px_rgba(91,66,63,0.16),0_4px_12px_-4px_rgba(91,66,63,0.05),inset_0_1px_1px_rgba(255,255,255,0.72)] backdrop-blur-md min-[1600px]:w-[344px] min-[1680px]:w-[384px] min-[1680px]:gap-3 min-[1760px]:w-[408px]'>
			<Link className='flex shrink-0 items-center' href='/' aria-label='返回首页' title='返回首页'>
				<Image
					src='/images/avatar.png'
					alt='avatar'
					width={36}
					height={36}
					style={{ boxShadow: '0 8px 16px -6px rgba(91, 66, 63, 0.22)' }}
					className='rounded-full ring-2 ring-white/80'
				/>
			</Link>

			<nav aria-label='主导航' onMouseLeave={() => setHoveredIndex(null)} className='relative flex flex-1 items-center justify-between gap-1'>
				{NAV_ITEMS.map((item, index) => {
					const isCurrent = displayIndex === index
					return (
						<Link
							key={item.href}
							href={item.href}
							aria-label={item.label}
							title={item.label}
							onMouseEnter={() => setHoveredIndex(index)}
							className={cn(
								'relative z-10 flex items-center justify-center gap-1.5 rounded-full px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-all min-[1680px]:px-3',
								isCurrent ? 'bg-white/95 text-primary border border-white shadow-xs' : 'text-secondary hover:text-primary hover:bg-white/55'
							)}>
							<div className='relative flex h-5 w-5 shrink-0 items-center justify-center'>
								{isCurrent ? <item.iconActive className='text-brand h-5 w-5' /> : <item.icon className='h-5 w-5' />}
							</div>
							<span className='hidden min-[1600px]:inline'>{item.shortLabel}</span>
						</Link>
					)
				})}
			</nav>
		</motion.div>
	)
}

export default function NavCard() {
	const pathname = usePathname()
	const center = useCenterStore()
	const [show, setShow] = useState(false)
	const { maxSM, maxLG } = useSize()
	const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
	const { siteContent, cardStyles } = useConfigStore()
	const styles = cardStyles.navCard
	const hiCardStyles = cardStyles.hiCard

	const activeIndex = useActiveNavIndex()

	const displayIndex = hoveredIndex ?? activeIndex

	useEffect(() => {
		setShow(true)
	}, [])

	let form = useMemo(() => {
		if (pathname == '/') return 'full'
		else if (pathname == '/write') return 'mini'
		else return 'icons'
	}, [pathname])
	if (maxSM) form = 'icons'

	const isCompactDesktop = form === 'icons' && !maxSM
	const isArticlePage = pathname.startsWith('/blog/')
	const itemHeight = form === 'full' ? 52 : 28

	let position = useMemo(() => {
		if (form === 'full') {
			const x = styles.offsetX !== null ? center.x + styles.offsetX : center.x - hiCardStyles.width / 2 - styles.width - CARD_SPACING
			const y = styles.offsetY !== null ? center.y + styles.offsetY : center.y + hiCardStyles.height / 2 - styles.height
			return { x, y }
		}

		return {
			x: 24,
			y: 16
		}
	}, [form, center, styles, hiCardStyles])

	const size = useMemo(() => {
		if (form === 'mini') return { width: 64, height: 64 }
		else if (isCompactDesktop) return { width: 428, height: 56 }
		else if (form === 'icons') return { width: 296, height: 56 }
		else return { width: styles.width, height: styles.height }
	}, [form, isCompactDesktop, styles])

	useEffect(() => {
		setHoveredIndex(null)
	}, [pathname])

	if (maxSM) position = { x: center.x - size.width / 2, y: 16 }

	if (isArticlePage && !maxLG) return null

	if (show)
		return (
			<HomeDraggableLayer cardKey='navCard' x={position.x} y={position.y} width={styles.width} height={styles.height}>
				<Card
					order={styles.order}
					width={size.width}
					height={size.height}
					x={position.x}
					y={position.y}
					className={clsx(
						form === 'full' && 'flex flex-col',
						form !== 'full' && (isArticlePage ? 'absolute z-30 overflow-hidden rounded-full!' : 'fixed z-30 overflow-hidden rounded-full!'),
						form === 'mini' && 'p-2.5',
						form === 'icons' && (isCompactDesktop ? 'flex items-center gap-3 px-2.5 py-2' : 'flex items-center justify-between px-3 py-2')
					)}>
					{form === 'full' && siteContent.enableChristmas && (
						<>
							<img
								src='/images/christmas/snow-4.webp'
								alt='Christmas decoration'
								className='pointer-events-none absolute'
								style={{ width: 160, left: -18, top: -20, opacity: 0.9 }}
							/>
						</>
					)}

					<Link className='flex shrink-0 items-center gap-3' href='/' aria-label='返回首页' title='返回首页'>
						<Image
							src='/images/avatar.png'
							alt='avatar'
							width={form === 'full' ? 40 : 36}
							height={form === 'full' ? 40 : 36}
							style={{ boxShadow: '0 10px 18px -6px rgba(91, 66, 63, 0.22)' }}
							className='rounded-full ring-2 ring-white/80'
						/>
						{form === 'full' && <span className='font-averia mt-0.5 text-2xl leading-none font-medium'>{siteContent.meta.title}</span>}
					</Link>

					{form === 'full' && (
						<>
							<div className='text-secondary mt-6 text-xs font-medium tracking-wider uppercase'>General</div>

							<div onMouseLeave={() => setHoveredIndex(null)} className='relative mt-2.5 space-y-2'>
								{displayIndex !== null && (
									<motion.div
										className='pointer-events-none absolute max-w-[230px] rounded-full border shadow-xs'
										layoutId='nav-hover'
										initial={{ opacity: 0 }}
										animate={{ opacity: 1, top: displayIndex * (itemHeight + 8), left: 0, width: '100%', height: itemHeight }}
										transition={{
											type: 'spring',
											stiffness: 400,
											damping: 30
										}}
										style={{ backgroundImage: 'linear-gradient(to right bottom, var(--color-border) 60%, var(--color-card) 100%)' }}
									/>
								)}

								{NAV_ITEMS.map((item, index) => (
									<Link
										key={item.href}
										href={item.href}
										aria-label={item.label}
										className='text-secondary text-md relative z-10 flex items-center gap-3 rounded-full px-5 py-3 transition-colors'
										onMouseEnter={() => setHoveredIndex(index)}>
										<div className='flex h-7 w-7 items-center justify-center'>
											{displayIndex === index ? <item.iconActive className='text-brand absolute h-7 w-7' /> : <item.icon className='absolute h-7 w-7' />}
										</div>
										<span className={clsx(index === displayIndex && 'text-primary font-medium')}>{item.label}</span>
									</Link>
								))}
							</div>

							<div className='border-primary/8 text-secondary/85 mt-auto flex items-center gap-2 border-t pt-4 text-xs'>
								<span className='bg-brand inline-block h-2 w-2 rounded-full shadow-[0_0_8px_var(--color-brand)]' />
								<span>持续记录全栈与 AI 工程实践</span>
							</div>
						</>
					)}

					{form === 'icons' && (
						<nav
							aria-label='主导航'
							onMouseLeave={() => setHoveredIndex(null)}
							className={cn('relative flex flex-1 items-center', isCompactDesktop ? 'justify-between gap-1' : 'justify-around')}>
							{NAV_ITEMS.map((item, index) => {
								const isCurrent = displayIndex === index
								return (
									<Link
										key={item.href}
										href={item.href}
										aria-label={item.label}
										title={item.label}
										onMouseEnter={() => setHoveredIndex(index)}
										className={cn(
											'relative z-10 flex items-center justify-center gap-1.5 rounded-full transition-all',
											isCompactDesktop ? 'px-3.5 py-1.5 text-xs font-medium' : 'h-10 w-10',
											isCurrent
												? 'bg-white/95 text-primary border border-white shadow-xs'
												: 'text-secondary hover:text-primary hover:bg-white/55'
										)}>
										<div className='relative flex h-5 w-5 items-center justify-center'>
											{isCurrent ? <item.iconActive className='text-brand h-5 w-5' /> : <item.icon className='h-5 w-5' />}
										</div>
										{isCompactDesktop && <span>{item.shortLabel}</span>}
									</Link>
								)
							})}
						</nav>
					)}
				</Card>
			</HomeDraggableLayer>
		)
}
