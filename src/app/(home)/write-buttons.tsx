import { ANIMATION_DELAY, CARD_SPACING } from '@/consts'
import PenSVG from '@/svgs/pen.svg'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { useConfigStore } from './stores/config-store'
import { useCenterStore } from '@/hooks/use-center'
import { useRouter } from 'next/navigation'
import { useSize } from '@/hooks/use-size'
import DotsSVG from '@/svgs/dots.svg'
import { HomeDraggableLayer } from './home-draggable-layer'

export default function WriteButton() {
	const center = useCenterStore()
	const { cardStyles, setConfigDialogOpen, siteContent } = useConfigStore()
	const { maxSM } = useSize()
	const router = useRouter()
	const styles = cardStyles.writeButtons
	const hiCardStyles = cardStyles.hiCard
	const clockCardStyles = cardStyles.clockCard

	const [show, setShow] = useState(false)

	useEffect(() => {
		setTimeout(() => setShow(true), styles.order * ANIMATION_DELAY * 1000)
	}, [styles.order])

	if (maxSM) return null

	if (!show) return null

	const x = styles.offsetX !== null ? center.x + styles.offsetX : center.x + CARD_SPACING + hiCardStyles.width / 2
	const y =
		styles.offsetY !== null
			? center.y + styles.offsetY
			: center.y - hiCardStyles.height / 2 - CARD_SPACING - clockCardStyles.height - CARD_SPACING - styles.height

	return (
		<HomeDraggableLayer cardKey='writeButtons' x={x} y={y} width={styles.width} height={styles.height}>
			<motion.div
				initial={{ left: x, top: y }}
				animate={{ left: x, top: y }}
				style={{ width: styles.width }}
				className='absolute flex items-center justify-between gap-3'>
				<motion.button
					onClick={() => router.push('/write')}
					initial={{ opacity: 0, scale: 0.6 }}
					animate={{ opacity: 1, scale: 1 }}
					whileHover={{ scale: 1.04 }}
					whileTap={{ scale: 0.96 }}
					style={{ boxShadow: '0 8px 20px -8px color-mix(in srgb, var(--color-brand) 55%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.45)' }}
					className='brand-btn h-[42px] whitespace-nowrap'>
					{siteContent.enableChristmas && (
						<>
							<img
								src='/images/christmas/snow-8.webp'
								alt='Christmas decoration'
								className='pointer-events-none absolute'
								style={{ width: 60, left: -2, top: -4, opacity: 0.95 }}
							/>
						</>
					)}

					<PenSVG />
					<span>写文章</span>
				</motion.button>
				<motion.button
					type='button'
					aria-label='站点设置'
					initial={{ opacity: 0, scale: 0.6 }}
					animate={{ opacity: 1, scale: 1 }}
					whileHover={{ scale: 1.06 }}
					whileTap={{ scale: 0.95 }}
					onClick={() => setConfigDialogOpen(true)}
					className='bg-card/85 text-primary/75 hover:text-primary flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-white shadow-sm backdrop-blur-md transition-colors hover:bg-white/95'>
					<DotsSVG className='h-5 w-5 [&_path]:fill-current [&_path]:fill-opacity-100' />
				</motion.button>
			</motion.div>
		</HomeDraggableLayer>
	)
}
