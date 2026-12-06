'use client'

import { ArrowUpRight, BookOpen } from 'lucide-react'
import { motion } from 'motion/react'
import { useSize } from '@/hooks/use-size'
import { cn } from '@/lib/utils'
import EditableStarRating from '@/components/editable-star-rating'
import { useState } from 'react'
import LogoUploadDialog, { type LogoItem } from './logo-upload-dialog'

export interface Share {
	name: string
	logo: string
	url: string
	description: string
	tags: string[]
	stars: number
}

interface ShareCardProps {
	share: Share
	isEditMode?: boolean
	onUpdate?: (share: Share, oldShare: Share, logoItem?: LogoItem) => void
	onDelete?: () => void
}

function getHostname(url: string) {
	try {
		return new URL(url).hostname.replace(/^www\./, '')
	} catch {
		return url
	}
}

export function ShareCard({ share, isEditMode = false, onUpdate, onDelete }: ShareCardProps) {
	const [expanded, setExpanded] = useState(false)
	const [isEditing, setIsEditing] = useState(false)
	const { maxSM } = useSize()
	const [localShare, setLocalShare] = useState(share)
	const [showLogoDialog, setShowLogoDialog] = useState(false)
	const [logoItem, setLogoItem] = useState<LogoItem | null>(null)

	const handleFieldChange = (field: keyof Share, value: any) => {
		const updated = { ...localShare, [field]: value }
		setLocalShare(updated)
		onUpdate?.(updated, share, logoItem || undefined)
	}

	const handleLogoSubmit = (logo: LogoItem) => {
		setLogoItem(logo)
		const logoUrl = logo.type === 'url' ? logo.url : logo.previewUrl
		const updated = { ...localShare, logo: logoUrl }
		setLocalShare(updated)
		onUpdate?.(updated, share, logo)
	}

	const handleTagsChange = (tagsStr: string) => {
		const tags = tagsStr
			.split(',')
			.map(t => t.trim())
			.filter(t => t)
		handleFieldChange('tags', tags)
	}

	const handleCancel = () => {
		setLocalShare(share)
		setIsEditing(false)
		setLogoItem(null)
	}

	const canEdit = isEditMode && isEditing
	const hostname = getHostname(localShare.url)

	return (
		<motion.div
			initial={{ opacity: 0, y: 12 }}
			{...(maxSM ? { animate: { opacity: 1, y: 0 } } : { whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.1 } })}
			transition={{ duration: 0.25 }}
			className='card group relative flex flex-col overflow-hidden rounded-3xl! p-5'>
			{isEditMode && (
				<div className='absolute top-3 right-3 z-10 flex gap-1.5 rounded-xl bg-white/85 px-2 py-1 backdrop-blur'>
					{isEditing ? (
						<>
							<button onClick={handleCancel} className='rounded-lg px-2 py-1 text-xs text-gray-500 transition-colors hover:text-gray-700'>
								取消
							</button>
							<button onClick={() => setIsEditing(false)} className='rounded-lg px-2 py-1 text-xs font-medium text-blue-500 transition-colors hover:text-blue-700'>
								完成
							</button>
						</>
					) : (
						<>
							<button onClick={() => setIsEditing(true)} className='rounded-lg px-2 py-1 text-xs text-blue-500 transition-colors hover:text-blue-700'>
								编辑
							</button>
							<button onClick={onDelete} className='rounded-lg px-2 py-1 text-xs text-red-500 transition-colors hover:text-red-700'>
								删除
							</button>
						</>
					)}
				</div>
			)}

			<div className='flex items-start gap-3.5'>
				<div className={cn('relative shrink-0', canEdit && 'cursor-pointer')} onClick={() => canEdit && setShowLogoDialog(true)}>
					{localShare.logo ? (
						<div className='h-12 w-12 overflow-hidden rounded-xl border border-white/90 bg-white/90 p-1.5 shadow-xs'>
							<img src={localShare.logo} alt={localShare.name} className='h-full w-full object-contain' />
						</div>
					) : (
						<div className='bg-brand/12 text-brand grid h-12 w-12 place-items-center rounded-xl border border-white/90' aria-hidden='true'>
							<BookOpen className='h-5 w-5' />
						</div>
					)}
					{canEdit && (
						<div className='pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-black/40 opacity-0 transition-opacity group-hover:opacity-100'>
							<span className='text-[11px] text-white'>更换</span>
						</div>
					)}
				</div>

				<div className='min-w-0 flex-1'>
					{canEdit ? (
						<>
							<h3
								contentEditable
								suppressContentEditableWarning
								onBlur={e => handleFieldChange('name', e.currentTarget.textContent || '')}
								className='cursor-text text-base font-semibold focus:outline-none'>
								{localShare.name}
							</h3>
							<div
								contentEditable
								suppressContentEditableWarning
								onBlur={e => handleFieldChange('url', e.currentTarget.textContent || '')}
								className='text-secondary mt-1 block cursor-text truncate text-xs focus:outline-none'>
								{localShare.url}
							</div>
						</>
					) : (
						<>
							<a
								href={localShare.url}
								target='_blank'
								rel='noopener noreferrer'
								className='text-primary group-hover:text-brand inline-flex max-w-full items-center gap-1 text-base font-semibold transition-colors'>
								<span className='truncate'>{localShare.name}</span>
								<ArrowUpRight className='h-3.5 w-3.5 shrink-0 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100' />
							</a>
							<div className='mt-1 flex flex-wrap items-center gap-2'>
								<a
									href={localShare.url}
									target='_blank'
									rel='noopener noreferrer'
									className='text-secondary/85 hover:text-brand truncate text-xs transition-colors'>
									{hostname}
								</a>
								{localShare.tags.map(tag => (
									<span key={tag} className='bg-brand/10 text-brand rounded-full px-2 py-0.5 text-[11px] font-medium'>
										{tag}
									</span>
								))}
							</div>
						</>
					)}
				</div>
			</div>

			{canEdit && (
				<div className='mt-3 space-y-2'>
					<EditableStarRating stars={localShare.stars} editable={true} onChange={stars => handleFieldChange('stars', stars)} />
					<input
						type='text'
						value={localShare.tags.join(', ')}
						onChange={e => handleTagsChange(e.target.value)}
						placeholder='标签，用逗号分隔'
						className='w-full rounded-md border border-gray-300 bg-gray-50 px-2 py-1 text-xs focus:outline-none'
					/>
				</div>
			)}

			<p
				contentEditable={canEdit}
				suppressContentEditableWarning
				onBlur={e => handleFieldChange('description', e.currentTarget.textContent || '')}
				onClick={e => {
					if (!canEdit) {
						e.preventDefault()
						setExpanded(!expanded)
					}
				}}
				className={cn(
					'text-secondary mt-3.5 text-sm leading-relaxed transition-all duration-300 focus:outline-none',
					canEdit ? 'cursor-text' : 'cursor-pointer',
					!canEdit && (expanded ? 'line-clamp-none' : 'line-clamp-3')
				)}>
				{localShare.description}
			</p>

			{canEdit && showLogoDialog && <LogoUploadDialog currentLogo={localShare.logo} onClose={() => setShowLogoDialog(false)} onSubmit={handleLogoSubmit} />}
		</motion.div>
	)
}
