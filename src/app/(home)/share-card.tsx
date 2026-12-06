'use client'

import { useEffect, useState } from 'react'
import Card from '@/components/card'
import { useCenterStore } from '@/hooks/use-center'
import { useConfigStore } from './stores/config-store'
import { CARD_SPACING } from '@/consts'
import shareList from '@/app/share/list.json'
import Link from 'next/link'
import { HomeDraggableLayer } from './home-draggable-layer'

type ShareItem = {
	name: string
	url: string
	logo: string
	description: string
	tags: string[]
	stars: number
}

export default function ShareCard() {
	const center = useCenterStore()
	const { cardStyles, siteContent } = useConfigStore()
	const [randomItem, setRandomItem] = useState<ShareItem | null>(null)
	const styles = cardStyles.shareCard
	const hiCardStyles = cardStyles.hiCard

	useEffect(() => {
		const randomIndex = Math.floor(Math.random() * shareList.length)
		setRandomItem(shareList[randomIndex])
	}, [])

	if (!randomItem) {
		return null
	}

	const x = styles.offsetX !== null ? center.x + styles.offsetX : center.x - styles.width / 2
	const y = styles.offsetY !== null ? center.y + styles.offsetY : center.y + hiCardStyles.height / 2 + CARD_SPACING
	const primaryTag = randomItem.tags?.[0]

	return (
		<HomeDraggableLayer cardKey='shareCard' x={x} y={y} width={styles.width} height={styles.height}>
			<Card order={styles.order} width={styles.width} height={styles.height} x={x} y={y} className='flex flex-col p-5'>
				{siteContent.enableChristmas && (
					<>
						<img
							src='/images/christmas/snow-12.webp'
							alt='Christmas decoration'
							className='pointer-events-none absolute'
							style={{ width: 120, left: -12, top: -12, opacity: 0.8 }}
						/>
					</>
				)}

				<div className='flex items-center justify-between'>
					<h2 className='text-secondary text-xs font-medium tracking-wide'>随机推荐</h2>
					{primaryTag && <span className='bg-brand/10 text-brand rounded-full px-2 py-0.5 text-[11px] font-medium'>{primaryTag}</span>}
				</div>

				<Link href='/share' className='group mt-2.5 flex flex-1 flex-col justify-between transition-opacity hover:opacity-85'>
					<div className='flex items-center gap-3'>
						<div className='relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-white/80 bg-white/85 p-1.5 shadow-xs'>
							<img src={randomItem.logo} alt={randomItem.name} className='h-full w-full object-contain' />
						</div>
						<h3 className='group-hover:text-brand line-clamp-1 text-sm font-medium transition-colors'>{randomItem.name}</h3>
					</div>

					<p className='text-secondary mt-2 line-clamp-2 text-xs leading-relaxed'>{randomItem.description}</p>
				</Link>
			</Card>
		</HomeDraggableLayer>
	)
}
