'use client'

import { useState } from 'react'
import { Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { type LogoItem } from './components/logo-upload-dialog'
import { ShareCard, type Share } from './components/share-card'

interface GridViewProps {
	shares: Share[]
	isEditMode?: boolean
	onUpdate?: (share: Share, oldShare: Share, logoItem?: LogoItem) => void
	onDelete?: (share: Share) => void
}

export default function GridView({ shares, isEditMode = false, onUpdate, onDelete }: GridViewProps) {
	const [searchTerm, setSearchTerm] = useState('')
	const [selectedTag, setSelectedTag] = useState<string>('all')

	const allTags = Array.from(new Set(shares.flatMap(share => share.tags)))

	const filteredShares = shares.filter(share => {
		const q = searchTerm.trim().toLowerCase()
		const matchesSearch =
			!q ||
			share.name.toLowerCase().includes(q) ||
			share.description.toLowerCase().includes(q) ||
			share.tags.some(t => t.toLowerCase().includes(q))
		const matchesTag = selectedTag === 'all' || share.tags.includes(selectedTag)
		return matchesSearch && matchesTag
	})

	return (
		<div className='mx-auto w-full max-w-[1160px] px-6 pt-28 pb-16 max-sm:px-4'>
			<header className='mb-8 text-center'>
				<span className='bg-brand/10 text-brand inline-block rounded-full px-3 py-1 text-xs font-medium tracking-wider uppercase'>
					Engineering Atlas
				</span>
				<h1 className='text-primary mt-3 text-3xl font-bold tracking-tight sm:text-4xl'>工程图谱</h1>
				<p className='text-secondary mt-3 text-sm sm:text-base'>
					收录值得精读的文档、值得拆解的源码，以及能用在真实项目里的工程实践 · 共 {shares.length} 项
				</p>
			</header>

			<div className='mb-8 space-y-4'>
				<div className='relative mx-auto w-full max-w-md'>
					<Search className='text-secondary pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2' />
					<input
						type='text'
						placeholder='搜索框架、文档或技术关键词...'
						value={searchTerm}
						onChange={e => setSearchTerm(e.target.value)}
						className='bg-card focus:border-brand/60 text-primary placeholder:text-secondary/70 w-full rounded-full border border-white/90 py-2.5 pr-10 pl-10 text-sm shadow-xs backdrop-blur-md transition-colors focus:bg-white/95'
					/>
					{searchTerm && (
						<button
							type='button'
							aria-label='清空搜索'
							onClick={() => setSearchTerm('')}
							className='text-secondary hover:text-primary absolute top-1/2 right-3.5 -translate-y-1/2'>
							<X className='h-4 w-4' />
						</button>
					)}
				</div>

				<div className='flex flex-wrap justify-center gap-2'>
					<button
						type='button'
						onClick={() => setSelectedTag('all')}
						className={cn(
							'rounded-full border px-3.5 py-1 text-xs font-medium transition-all',
							selectedTag === 'all'
								? 'border-brand bg-brand text-white shadow-xs'
								: 'text-secondary hover:text-primary border-white/90 bg-white/70 hover:bg-white/95'
						)}>
						全部
					</button>
					{allTags.map(tag => (
						<button
							key={tag}
							type='button'
							onClick={() => setSelectedTag(tag)}
							className={cn(
								'rounded-full border px-3.5 py-1 text-xs font-medium transition-all',
								selectedTag === tag
									? 'border-brand bg-brand text-white shadow-xs'
									: 'text-secondary hover:text-primary border-white/90 bg-white/70 hover:bg-white/95'
							)}>
							{tag}
						</button>
					))}
				</div>
			</div>

			<div className='grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3'>
				{filteredShares.map(share => (
					<ShareCard key={share.url} share={share} isEditMode={isEditMode} onUpdate={onUpdate} onDelete={() => onDelete?.(share)} />
				))}
			</div>

			{filteredShares.length === 0 && (
				<div className='card relative mt-8 rounded-3xl! py-12 text-center'>
					<p className='text-secondary text-sm'>没有找到相关资源</p>
				</div>
			)}
		</div>
	)
}
