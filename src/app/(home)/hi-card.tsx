import { useCenterStore } from '@/hooks/use-center'
import Card from '@/components/card'
import { useConfigStore } from './stores/config-store'
import { HomeDraggableLayer } from './home-draggable-layer'
import Link from 'next/link'

function getGreeting() {
	const hour = new Date().getHours()

	if (hour >= 6 && hour < 12) {
		return 'Good Morning'
	} else if (hour >= 12 && hour < 18) {
		return 'Good Afternoon'
	} else if (hour >= 18 && hour < 22) {
		return 'Good Evening'
	} else {
		return 'Good Night'
	}
}

export default function HiCard() {
	const center = useCenterStore()
	const { cardStyles, siteContent } = useConfigStore()
	const greeting = getGreeting()
	const styles = cardStyles.hiCard
	const username = siteContent.meta.username || 'Suni'

	const x = styles.offsetX !== null ? center.x + styles.offsetX : center.x - styles.width / 2
	const y = styles.offsetY !== null ? center.y + styles.offsetY : center.y - styles.height / 2

	return (
		<HomeDraggableLayer cardKey='hiCard' x={x} y={y} width={styles.width} height={styles.height}>
			<Card
				order={styles.order}
				width={styles.width}
				height={styles.height}
				x={x}
				y={y}
				className='relative flex flex-col items-center justify-center text-center max-sm:static max-sm:h-auto! max-sm:w-[min(360px,calc(100vw-32px))]! max-sm:py-7 max-sm:translate-0'>
				{siteContent.enableChristmas && (
					<>
						<img
							src='/images/christmas/snow-1.webp'
							alt='Christmas decoration'
							className='pointer-events-none absolute'
							style={{ width: 180, left: -20, top: -25, opacity: 0.9 }}
						/>
						<img
							src='/images/christmas/snow-2.webp'
							alt='Christmas decoration'
							className='pointer-events-none absolute'
							style={{ width: 160, bottom: -12, right: -8, opacity: 0.9 }}
						/>
					</>
				)}
				<Link href='/live2d' className='group'>
					<img
						src='/images/avatar.png'
						alt={username}
						className='mx-auto rounded-full ring-4 ring-white/80 transition-transform duration-300 group-hover:scale-[1.04]'
						style={{ width: 104, height: 104, boxShadow: '0 14px 28px -8px rgba(91, 66, 63, 0.2)' }}
					/>
				</Link>
				<h1 className='font-averia mt-3 text-2xl leading-snug'>
					{greeting} <br /> I'm <span className='text-linear text-[32px]'>{username}</span>, Nice to <br /> meet you!
				</h1>
				<p className='text-secondary/90 mt-2 text-xs tracking-wide'>全栈与分布式 · AI Agent 实践</p>
			</Card>
		</HomeDraggableLayer>
	)
}
