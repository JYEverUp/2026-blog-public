'use client'

import { useState } from 'react'
import { motion } from 'motion/react'
import Link from 'next/link'
import { ArrowUpRight, BookOpen } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSize } from '@/hooks/use-size'
import ImageUploadDialog, { type ImageItem } from './image-upload-dialog'

export interface Project {
	name: string
	year: number
	role?: string
	description: string
	highlights?: string[]
	image: string
	imageLayout?: 'preview'
	url: string
	tags: string[]
	github?: string
	npm?: string
}

interface ProjectCardProps {
	project: Project
	isEditMode?: boolean
	onUpdate?: (project: Project, oldProject: Project, imageItem?: ImageItem) => void
	onDelete?: () => void
}

export function ProjectCard({ project, isEditMode = false, onUpdate, onDelete }: ProjectCardProps) {
	const [isEditing, setIsEditing] = useState(false)
	const { maxSM } = useSize()
	const [localProject, setLocalProject] = useState(project)
	const [showImageDialog, setShowImageDialog] = useState(false)
	const [imageItem, setImageItem] = useState<ImageItem | null>(null)

	const handleFieldChange = (field: keyof Project, value: any) => {
		const updated = { ...localProject, [field]: value }
		setLocalProject(updated)
		onUpdate?.(updated, project, imageItem || undefined)
	}

	const handleImageSubmit = (image: ImageItem) => {
		setImageItem(image)
		const imageUrl = image.type === 'url' ? image.url : image.previewUrl
		const updated = { ...localProject, image: imageUrl }
		setLocalProject(updated)
		onUpdate?.(updated, project, image)
	}

	const handleTagsChange = (tagsStr: string) => {
		const tags = tagsStr
			.split(',')
			.map(t => t.trim())
			.filter(t => t)
		handleFieldChange('tags', tags)
	}

	const handleCancel = () => {
		setLocalProject(project)
		setIsEditing(false)
		setImageItem(null)
	}

	const canEdit = isEditMode && isEditing
	const isBlogArticle = localProject.url.startsWith('/blog/')

	return (
		<motion.article
			initial={{ opacity: 0, y: 16 }}
			{...(maxSM ? { animate: { opacity: 1, y: 0 } } : { whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.15 } })}
			transition={{ duration: 0.35 }}
			className='card group relative flex h-full flex-col overflow-hidden rounded-3xl! p-5'>
			{isEditMode && (
				<div className='absolute top-3 right-3 z-20 flex gap-1.5 rounded-xl bg-white/85 px-2 py-1 backdrop-blur'>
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

			{/* Uniform 16:9 architecture preview frame */}
			<div
				className={cn(
					'relative mb-5 aspect-[16/9] w-full overflow-hidden rounded-2xl border border-white/90 bg-white/85 p-3 shadow-[inset_0_1px_6px_rgba(91,66,63,0.05)]',
					canEdit && 'cursor-pointer'
				)}
				onClick={() => canEdit && setShowImageDialog(true)}>
				<img
					src={localProject.image}
					alt={localProject.name}
					className='h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.02]'
				/>
				{canEdit && (
					<div className='pointer-events-none absolute inset-0 flex items-center justify-center rounded-2xl bg-black/40 opacity-0 transition-opacity group-hover:opacity-100'>
						<span className='text-xs text-white'>更换封面图</span>
					</div>
				)}
			</div>

			{/* Header row */}
			<div className='flex flex-wrap items-center justify-between gap-2'>
				<div className='flex items-center gap-2.5'>
					<h3
						contentEditable={canEdit}
						suppressContentEditableWarning
						onBlur={e => handleFieldChange('name', e.currentTarget.textContent || '')}
						className={cn('text-primary group-hover:text-brand text-xl font-semibold tracking-tight transition-colors', canEdit && 'cursor-text focus:outline-none')}>
						{localProject.name}
					</h3>
				</div>

				<div className='flex items-center gap-2'>
					{localProject.role && (
						<span className='bg-brand/10 text-brand rounded-full px-2.5 py-0.5 text-xs font-medium'>{localProject.role}</span>
					)}
					{canEdit ? (
						<input
							type='number'
							value={localProject.year}
							onChange={e => handleFieldChange('year', parseInt(e.target.value) || 0)}
							className='text-secondary border-secondary/20 w-18 rounded border px-2 py-0.5 text-xs focus:outline-none'
						/>
					) : (
						<span className='text-secondary/80 text-xs font-medium tabular-nums'>{localProject.year}</span>
					)}
				</div>
			</div>

			{/* Summary */}
			<p
				contentEditable={canEdit}
				suppressContentEditableWarning
				onBlur={e => handleFieldChange('description', e.currentTarget.textContent || '')}
				className={cn('text-secondary mt-3 text-sm leading-relaxed', canEdit && 'cursor-text focus:outline-none')}>
				{localProject.description}
			</p>

			{/* Engineering Highlights */}
			{localProject.highlights && localProject.highlights.length > 0 && (
				<ul className='mt-4 space-y-2 rounded-2xl border border-white/80 bg-white/55 px-4 py-3 text-xs leading-relaxed text-primary/90'>
					{localProject.highlights.map((item, idx) => (
						<li key={idx} className='flex items-start gap-2'>
							<span className='bg-brand mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full' />
							<span>{item}</span>
						</li>
					))}
				</ul>
			)}

			{/* Tech stack tags */}
			<div className='mt-4 mb-5 flex flex-wrap gap-1.5'>
				{canEdit ? (
					<input
						type='text'
						value={localProject.tags.join(', ')}
						onChange={e => handleTagsChange(e.target.value)}
						placeholder='标签，用逗号分隔'
						className='bg-secondary/10 border-secondary/20 w-full rounded-lg border px-2 py-1 text-xs focus:outline-none'
					/>
				) : (
					localProject.tags.map(tag => (
						<span key={tag} className='text-secondary rounded-full border border-white/80 bg-white/70 px-2.5 py-0.5 text-xs font-medium'>
							{tag}
						</span>
					))
				)}
			</div>

			{/* Action bar pinned to bottom */}
			<div className='border-primary/8 mt-auto flex flex-wrap items-center gap-2.5 border-t pt-4'>
				{canEdit ? (
					<>
						<input
							type='url'
							value={localProject.url}
							onChange={e => handleFieldChange('url', e.target.value)}
							placeholder='网站或文章 URL'
							className='bg-secondary/10 border-secondary/20 flex-1 rounded-lg border px-3 py-1.5 text-sm focus:outline-none'
						/>
						<input
							type='url'
							value={localProject.github || ''}
							onChange={e => handleFieldChange('github', e.target.value || undefined)}
							placeholder='GitHub URL（可选）'
							className='bg-secondary/10 border-secondary/20 flex-1 rounded-lg border px-3 py-1.5 text-sm focus:outline-none'
						/>
						<input
							type='url'
							value={localProject.npm || ''}
							onChange={e => handleFieldChange('npm', e.target.value || undefined)}
							placeholder='NPM URL（可选）'
							className='bg-secondary/10 border-secondary/20 flex-1 rounded-lg border px-3 py-1.5 text-sm focus:outline-none'
						/>
					</>
				) : (
					<>
						<Link
							href={localProject.url}
							target={isBlogArticle ? undefined : '_blank'}
							rel={isBlogArticle ? undefined : 'noopener noreferrer'}
							className='bg-primary hover:bg-brand inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium text-white shadow-xs transition-colors'>
							<BookOpen className='h-3.5 w-3.5' />
							<span>{isBlogArticle ? '阅读架构复盘' : '访问项目'}</span>
							<ArrowUpRight className='h-3.5 w-3.5' />
						</Link>
						{localProject.github && (
							<Link
								href={localProject.github}
								target='_blank'
								rel='noopener noreferrer'
								className='text-primary hover:border-brand/40 hover:text-brand inline-flex items-center gap-1 rounded-xl border border-white/90 bg-white/75 px-3.5 py-2 text-xs font-medium transition-colors'>
								<span>GitHub</span>
								<ArrowUpRight className='h-3.5 w-3.5' />
							</Link>
						)}
						{localProject.npm && (
							<Link
								href={localProject.npm}
								target='_blank'
								rel='noopener noreferrer'
								className='text-primary hover:border-brand/40 hover:text-brand inline-flex items-center gap-1 rounded-xl border border-white/90 bg-white/75 px-3.5 py-2 text-xs font-medium transition-colors'>
								<span>NPM</span>
								<ArrowUpRight className='h-3.5 w-3.5' />
							</Link>
						)}
					</>
				)}
			</div>

			{canEdit && showImageDialog && (
				<ImageUploadDialog currentImage={localProject.image} onClose={() => setShowImageDialog(false)} onSubmit={handleImageSubmit} />
			)}
		</motion.article>
	)
}
