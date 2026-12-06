'use client'

import Link from 'next/link'
import dayjs from 'dayjs'
import weekOfYear from 'dayjs/plugin/weekOfYear'
import { motion } from 'motion/react'

dayjs.extend(weekOfYear)
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { INIT_DELAY } from '@/consts'
import ShortLineSVG from '@/svgs/short-line.svg'
import { useBlogIndex, type BlogIndexItem } from '@/hooks/use-blog-index'
import { useCategories } from '@/hooks/use-categories'
import { useReadArticles } from '@/hooks/use-read-articles'
import { useAuthStore } from '@/hooks/use-auth'
import { useConfigStore } from '@/app/(home)/stores/config-store'
import { readFileAsText } from '@/lib/file-utils'
import { cn } from '@/lib/utils'
import { saveBlogEdits } from './services/save-blog-edits'
import { ArrowUpRight, Check, Search, Sparkles, X } from 'lucide-react'
import { BlogCoverHoverPreview, useBlogCoverHover } from './components/blog-cover-hover'
import { CategoryModal } from './components/category-modal'
import { ArchiveChapters, isArchiveChapter } from './components/archive-chapters'

type DisplayMode = 'year' | 'category'

const FEATURED_SLUGS = ['orca-parallel-agents-worktree', 'power-agent-tool-approval', 'ai-gateway-01-architecture']

const TOPIC_FILTERS: Array<{ id: string; label: string; keywords: string[] }> = [
	{ id: 'all', label: '全部', keywords: [] },
	{ id: 'agent', label: 'AI Agent', keywords: ['agent', 'deepagents', 'langgraph', 'langchain', 'mcp', 'acp', 'orca', 'openclaw'] },
	{ id: 'arch', label: '架构设计', keywords: ['架构设计', '数据中台', 'shardingsphere', 'rocketmq', '并发', '网关', '设计模式'] },
	{ id: 'dify', label: 'Dify 实践', keywords: ['dify'] },
	{ id: 'backend', label: '全栈 / 分布式', keywords: ['java', 'spring', 'mysql', 'redis', 'docker', 'websocket', '微服务', '消息队列', '分布式', 'react', 'next', 'typescript'] }
]

export default function BlogPage() {
	const { items, loading } = useBlogIndex()
	const { categories: categoriesFromServer } = useCategories()
	const { isRead } = useReadArticles()
	const { isAuth, setPrivateKey } = useAuthStore()
	const { siteContent } = useConfigStore()
	const hideEditButton = siteContent.hideEditButton ?? false
	const enableCategories = siteContent.enableCategories ?? false

	const keyInputRef = useRef<HTMLInputElement>(null)
	const [editMode, setEditMode] = useState(false)
	const [editableItems, setEditableItems] = useState<BlogIndexItem[]>([])
	const [selectedSlugs, setSelectedSlugs] = useState<Set<string>>(new Set())
	const [saving, setSaving] = useState(false)
	const [displayMode, setDisplayMode] = useState<DisplayMode>('year')
	const [searchQuery, setSearchQuery] = useState('')
	const [selectedTopic, setSelectedTopic] = useState('all')
	const [categoryModalOpen, setCategoryModalOpen] = useState(false)
	const [categoryList, setCategoryList] = useState<string[]>([])
	const [newCategory, setNewCategory] = useState('')

	const { cancelCoverPreview, onCoverLinkMouseEnter, hoverCoverPreview, mousePosition } = useBlogCoverHover(editMode)

	useEffect(() => {
		if (!editMode) {
			setEditableItems(items)
		}
	}, [items, editMode])

	useEffect(() => {
		setCategoryList(categoriesFromServer || [])
	}, [categoriesFromServer])

	const featuredItems = useMemo(() => {
		const bySlug = new Map(items.map(item => [item.slug, item]))
		return FEATURED_SLUGS.map(slug => bySlug.get(slug)).filter((item): item is BlogIndexItem => Boolean(item))
	}, [items])

	const displayItems = useMemo(() => {
		const base = editMode ? editableItems : items
		if (editMode) return base

		const q = searchQuery.trim().toLowerCase()
		const topic = TOPIC_FILTERS.find(t => t.id === selectedTopic)

		return base.filter(item => {
			const haystack = [item.title || '', item.summary || '', item.category || '', ...(item.tags || [])].join(' ').toLowerCase()
			const matchesSearch = !q || haystack.includes(q)
			const matchesTopic = !topic || topic.keywords.length === 0 || topic.keywords.some(kw => haystack.includes(kw))
			return matchesSearch && matchesTopic
		})
	}, [editMode, editableItems, items, searchQuery, selectedTopic])

	const { groupedItems, groupKeys, getGroupLabel } = useMemo(() => {
		const sorted = [...displayItems].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

		const grouped = sorted.reduce(
			(acc, item) => {
				let key: string
				let label: string
				const date = dayjs(item.date)

				switch (displayMode) {
					case 'category':
						key = item.category || '未分类'
						label = key
						break
					case 'year':
					default:
						key = date.format('YYYY')
						label = date.format('YYYY年')
						break
				}

				if (!acc[key]) {
					acc[key] = { items: [], label }
				}
				acc[key].items.push(item)
				return acc
			},
			{} as Record<string, { items: BlogIndexItem[]; label: string }>
		)

		const keys = Object.keys(grouped).sort((a, b) => {
			if (displayMode === 'category') {
				const categoryOrder = new Map(categoryList.map((c, index) => [c, index]))
				const aOrder = categoryOrder.has(a) ? categoryOrder.get(a)! : Number.MAX_SAFE_INTEGER
				const bOrder = categoryOrder.has(b) ? categoryOrder.get(b)! : Number.MAX_SAFE_INTEGER
				if (aOrder !== bOrder) return aOrder - bOrder
				return a.localeCompare(b)
			}
			return b.localeCompare(a)
		})

		return {
			groupedItems: grouped,
			groupKeys: keys,
			getGroupLabel: (key: string) => grouped[key]?.label || key
		}
	}, [displayItems, displayMode, categoryList])

	const selectedCount = selectedSlugs.size
	const buttonText = isAuth ? '保存' : '导入密钥'

	const toggleEditMode = useCallback(() => {
		if (editMode) {
			setEditMode(false)
			setEditableItems(items)
			setSelectedSlugs(new Set())
		} else {
			setEditableItems(items)
			setEditMode(true)
		}
	}, [editMode, items])

	const toggleSelect = useCallback((slug: string) => {
		setSelectedSlugs(prev => {
			const next = new Set(prev)
			if (next.has(slug)) {
				next.delete(slug)
			} else {
				next.add(slug)
			}
			return next
		})
	}, [])

	// 全选所有文章
	const handleSelectAll = useCallback(() => {
		setSelectedSlugs(new Set(editableItems.map(item => item.slug)))
	}, [editableItems])

	// 全选/取消全选某个时间维度分组
	const handleSelectGroup = useCallback(
		(groupKey: string) => {
			const group = groupedItems[groupKey]
			if (!group) return

			// 检查该分组是否所有文章都已选中
			const allSelected = group.items.every(item => selectedSlugs.has(item.slug))

			setSelectedSlugs(prev => {
				const next = new Set(prev)
				if (allSelected) {
					// 如果已全选，则取消该分组的选择
					group.items.forEach(item => {
						next.delete(item.slug)
					})
				} else {
					// 如果未全选，则全选该分组
					group.items.forEach(item => {
						next.add(item.slug)
					})
				}
				return next
			})
		},
		[groupedItems, selectedSlugs]
	)

	// 取消全选
	const handleDeselectAll = useCallback(() => {
		setSelectedSlugs(new Set())
	}, [])

	const handleItemClick = useCallback(
		(event: React.MouseEvent, slug: string) => {
			if (!editMode) return
			event.preventDefault()
			event.stopPropagation()
			toggleSelect(slug)
		},
		[editMode, toggleSelect]
	)

	const handleDeleteSelected = useCallback(() => {
		if (selectedCount === 0) {
			toast.info('请选择要删除的文章')
			return
		}
		setEditableItems(prev => prev.filter(item => !selectedSlugs.has(item.slug)))
		setSelectedSlugs(new Set())
	}, [selectedCount, selectedSlugs])

	const handleAssignCategory = useCallback((slug: string, category?: string) => {
		setEditableItems(prev =>
			prev.map(item => {
				if (item.slug !== slug) return item
				const nextCategory = category?.trim()
				if (!nextCategory) return { ...item, category: undefined }
				return { ...item, category: nextCategory }
			})
		)
	}, [])

	const handleAddCategory = useCallback(() => {
		const value = newCategory.trim()
		if (!value) {
			toast.info('请输入分类名称')
			return
		}
		setCategoryList(prev => (prev.includes(value) ? prev : [...prev, value]))
		setNewCategory('')
	}, [newCategory])

	const handleRemoveCategory = useCallback((category: string) => {
		setCategoryList(prev => prev.filter(item => item !== category))
		setEditableItems(prev => prev.map(item => (item.category === category ? { ...item, category: undefined } : item)))
	}, [])

	const handleReorderCategories = useCallback((nextList: string[]) => {
		setCategoryList(nextList)
	}, [])

	const handleCancel = useCallback(() => {
		setEditableItems(items)
		setSelectedSlugs(new Set())
		setEditMode(false)
	}, [items])

	const handleSave = useCallback(async () => {
		const removedSlugs = items.filter(item => !editableItems.some(editItem => editItem.slug === item.slug)).map(item => item.slug)
		const normalizedCategoryList = categoryList.map(c => c.trim()).filter(Boolean)
		const categoryListChanged = JSON.stringify(normalizedCategoryList) !== JSON.stringify((categoriesFromServer || []).map(c => c.trim()).filter(Boolean))
		const categoryAssignmentChanged = items.some(origin => {
			const next = editableItems.find(editItem => editItem.slug === origin.slug)
			const originCategory = origin.category || ''
			const nextCategory = next?.category || ''
			return originCategory !== nextCategory
		})
		const hasChanges = removedSlugs.length > 0 || categoryListChanged || categoryAssignmentChanged

		if (!hasChanges) {
			toast.info('没有需要保存的改动')
			return
		}

		try {
			setSaving(true)
			await saveBlogEdits(items, editableItems, normalizedCategoryList)
			setEditMode(false)
			setSelectedSlugs(new Set())
			setCategoryModalOpen(false)
		} catch (error: any) {
			console.error(error)
			toast.error(error?.message || '保存失败')
		} finally {
			setSaving(false)
		}
	}, [items, editableItems, categoryList, categoriesFromServer])

	const handleSaveClick = useCallback(() => {
		if (!isAuth) {
			keyInputRef.current?.click()
			return
		}
		void handleSave()
	}, [handleSave, isAuth])

	const handlePrivateKeySelection = useCallback(
		async (file: File) => {
			try {
				const pem = await readFileAsText(file)
				setPrivateKey(pem)
				toast.success('密钥导入成功，请再次点击保存')
			} catch (error) {
				console.error(error)
				toast.error('读取密钥失败')
			}
		},
		[setPrivateKey]
	)

	useEffect(() => {
		const handleKeyDown = (e: KeyboardEvent) => {
			if (!editMode && (e.ctrlKey || e.metaKey) && e.key === ',') {
				e.preventDefault()
				toggleEditMode()
			}
		}

		window.addEventListener('keydown', handleKeyDown)
		return () => {
			window.removeEventListener('keydown', handleKeyDown)
		}
	}, [editMode, toggleEditMode])

	return (
		<>
			<input
				ref={keyInputRef}
				type='file'
				accept='.pem'
				className='hidden'
				onChange={async e => {
					const f = e.target.files?.[0]
					if (f) await handlePrivateKeySelection(f)
					if (e.currentTarget) e.currentTarget.value = ''
				}}
			/>

			<div className='mx-auto flex w-full max-w-[920px] flex-col items-center gap-6 px-6 pt-28 pb-16 max-sm:px-4 max-sm:pt-24'>
				<header className='w-full text-center'>
					<span className='bg-brand/10 text-brand inline-block rounded-full px-3 py-1 text-xs font-medium tracking-wider uppercase'>
						Engineering Notes
					</span>
					<h1 className='text-primary mt-3 text-3xl font-bold tracking-tight sm:text-4xl'>技术文章</h1>
					<p className='text-secondary mt-2.5 text-sm'>
						记录全栈与分布式架构及 AI Agent 工程落地 · 共 {items.length} 篇
					</p>
				</header>

				{/* Featured Picks for quick interviewer scanning */}
				{!editMode && !searchQuery.trim() && selectedTopic === 'all' && featuredItems.length > 0 && (
					<section aria-label='精选代表作' className='w-full'>
						<div className='text-secondary mb-3 flex items-center gap-1.5 px-1 text-xs font-semibold tracking-wider uppercase'>
							<Sparkles className='text-brand h-3.5 w-3.5' />
							<span>精选代表作</span>
						</div>
						<div className='grid grid-cols-1 gap-4 md:grid-cols-3'>
							{featuredItems.map(item => (
								<Link
									key={item.slug}
									href={`/blog/${item.slug}`}
									className='card group relative flex flex-col rounded-2xl! p-4 transition-all hover:-translate-y-0.5'>
									<div className='flex items-center justify-between gap-2 text-[11px]'>
										<span className='bg-brand/10 text-brand rounded-full px-2 py-0.5 font-medium'>
											{item.tags?.[0] || item.category || '精选'}
										</span>
										<span className='text-secondary/80 tabular-nums'>{dayjs(item.date).format('YYYY/MM/DD')}</span>
									</div>
									<h2 className='text-primary group-hover:text-brand mt-2.5 line-clamp-2 text-sm leading-snug font-semibold transition-colors'>
										{item.title}
									</h2>
									{item.summary && (
										<p className='text-secondary mt-2 line-clamp-2 text-xs leading-relaxed'>{item.summary}</p>
									)}
									<div className='text-brand mt-auto inline-flex items-center gap-1 pt-3 text-xs font-medium opacity-80 transition-opacity group-hover:opacity-100'>
										<span>阅读全文</span>
										<ArrowUpRight className='h-3.5 w-3.5' />
									</div>
								</Link>
							))}
						</div>
					</section>
				)}

				{/* Search + Topic Filter + Grouping Bar */}
				{items.length > 0 && (
					<div className='w-full space-y-3'>
						<div className='flex flex-wrap items-center justify-between gap-3'>
							<div className='relative min-w-[220px] flex-1'>
								<Search className='text-secondary pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2' />
								<input
									type='text'
									value={searchQuery}
									onChange={e => setSearchQuery(e.target.value)}
									placeholder='搜索文章标题、标签或关键字...'
									className='bg-card focus:border-brand/60 text-primary placeholder:text-secondary/70 w-full rounded-full border border-white/90 py-2 pr-9 pl-10 text-sm shadow-xs backdrop-blur-md transition-colors focus:bg-white/95'
								/>
								{searchQuery && (
									<button
										type='button'
										aria-label='清空搜索'
										onClick={() => setSearchQuery('')}
										className='text-secondary hover:text-primary absolute top-1/2 right-3 -translate-y-1/2'>
										<X className='h-3.5 w-3.5' />
									</button>
								)}
							</div>

							<div className='bg-card flex shrink-0 items-center gap-1 rounded-full border border-white/90 p-1 shadow-xs backdrop-blur-md'>
								{[
									{ value: 'year', label: '按年份' },
									...(enableCategories ? ([{ value: 'category', label: '按分类' }] as const) : [])
								].map(option => (
									<button
										key={option.value}
										type='button'
										aria-pressed={displayMode === option.value}
										onClick={() => setDisplayMode(option.value as DisplayMode)}
										className={cn(
											'rounded-full px-3 py-1 text-xs font-medium transition-all',
											displayMode === option.value ? 'bg-primary text-white shadow-xs' : 'text-secondary hover:text-primary'
										)}>
										{option.label}
									</button>
								))}
							</div>
						</div>

						{!editMode && (
							<div className='flex flex-wrap items-center gap-2'>
								{TOPIC_FILTERS.map(topic => {
									const active = selectedTopic === topic.id
									return (
										<button
											key={topic.id}
											type='button'
											onClick={() => setSelectedTopic(topic.id)}
											className={cn(
												'rounded-full border px-3.5 py-1 text-xs font-medium transition-all',
												active
													? 'border-brand bg-brand text-white shadow-xs'
													: 'text-secondary hover:text-primary border-white/90 bg-white/70 hover:bg-white/95'
											)}>
											{topic.label}
										</button>
									)
								})}
							</div>
						)}
					</div>
				)}

				{groupKeys.map(groupKey => {
					const group = groupedItems[groupKey]
					if (!group) return null
					const isFiltered = Boolean(searchQuery.trim()) || selectedTopic !== 'all'
					const chapters = displayMode === 'year' && !editMode && !isFiltered ? group.items.filter(isArchiveChapter) : []
					const timelineItems = chapters.length ? group.items.filter(item => !isArchiveChapter(item)) : group.items

					return (
						<motion.div
							onMouseLeave={cancelCoverPreview}
							key={groupKey}
							initial={{ opacity: 0, y: 12 }}
							whileInView={{ opacity: 1, y: 0 }}
							viewport={{ once: true, amount: 0.05 }}
							transition={{ delay: INIT_DELAY / 3 }}
							className='card relative w-full space-y-5 rounded-3xl! p-6 sm:p-7'>
							<div className='border-primary/8 flex items-center justify-between gap-3 border-b pb-3 text-base'>
								<div className='flex items-center gap-3'>
									<div className='text-primary font-semibold'>{getGroupLabel(groupKey)}</div>
									<span className='bg-brand/10 text-brand rounded-full px-2.5 py-0.5 text-xs font-medium'>{group.items.length} 篇</span>
								</div>
								{editMode &&
									(() => {
										const groupAllSelected = group.items.every(item => selectedSlugs.has(item.slug))
										return (
											<motion.button
												whileHover={{ scale: 1.05 }}
												whileTap={{ scale: 0.95 }}
												onClick={() => handleSelectGroup(groupKey)}
												className={cn(
													'rounded-lg border px-3 py-1 text-xs transition-colors',
													groupAllSelected
														? 'border-brand/40 bg-brand/10 text-brand hover:bg-brand/20'
														: 'text-secondary hover:border-brand/40 hover:text-brand border-transparent bg-white/60 hover:bg-white/80'
												)}>
												{groupAllSelected ? '取消全选' : '全选该分组'}
											</motion.button>
										)
									})()}
							</div>
							{chapters.length > 0 && <ArchiveChapters items={chapters} isRead={isRead} />}
							<div className='divide-primary/5 divide-y'>
								{timelineItems.map(it => {
									const hasRead = isRead(it.slug)
									const isSelected = selectedSlugs.has(it.slug)
									const visibleTags = (it.tags || []).slice(0, 2)
									return (
										<Link
											onMouseEnter={() => onCoverLinkMouseEnter(it.cover)}
											onMouseLeave={cancelCoverPreview}
											href={`/blog/${it.slug}`}
											key={it.slug}
											onClick={event => handleItemClick(event, it.slug)}
											className={cn(
												'group flex min-h-11 items-center gap-3 py-3 transition-all',
												editMode
													? cn(
															'rounded-lg border px-3',
															isSelected ? 'border-brand/60 bg-brand/5' : 'hover:border-brand/40 border-transparent hover:bg-white/60'
														)
													: 'cursor-pointer rounded-xl px-2 -mx-2 hover:bg-white/55'
											)}>
											{editMode && (
												<span
													className={cn(
														'flex h-4 w-4 items-center justify-center rounded-full border text-[10px] font-semibold',
														isSelected ? 'border-brand bg-brand text-white' : 'border-[#D9D9D9] text-transparent'
													)}>
													<Check />
												</span>
											)}
											<span className='text-secondary/80 w-[44px] shrink-0 text-xs font-medium tabular-nums'>
												{dayjs(it.date).format('MM-DD')}
											</span>

											<div className='relative flex h-2 w-2 shrink-0 items-center justify-center'>
												<div className='bg-secondary/60 group-hover:bg-brand h-[5px] w-[5px] rounded-full transition-all group-hover:h-3.5'></div>
												<ShortLineSVG className='absolute bottom-4 opacity-50' />
											</div>
											<div
												className={cn(
													'text-primary min-w-0 flex-1 text-sm leading-snug font-medium transition-all',
													editMode ? null : 'group-hover:text-brand group-hover:translate-x-1'
												)}>
												<span className='break-words'>{it.title || it.slug}</span>
												{hasRead && <span className='text-secondary/70 ml-2 text-xs font-normal'>已读</span>}
											</div>
											{visibleTags.length > 0 && (
												<div className='flex shrink-0 items-center gap-1.5 max-sm:hidden'>
													{visibleTags.map(t => (
														<span
															key={t}
															className='text-secondary rounded-full border border-white/80 bg-white/70 px-2 py-0.5 text-[11px]'>
															{t}
														</span>
													))}
												</div>
											)}
										</Link>
									)
								})}
							</div>
						</motion.div>
					)
				})}

				{!loading && items.length > 0 && groupKeys.length === 0 && (
					<div className='card relative w-full rounded-3xl! py-12 text-center'>
						<p className='text-secondary text-sm'>没有找到匹配的文章，试试更换关键词或切换主题。</p>
						<button
							type='button'
							onClick={() => {
								setSearchQuery('')
								setSelectedTopic('all')
							}}
							className='text-brand mt-3 text-xs font-medium hover:underline'>
							重置筛选
						</button>
					</div>
				)}
			</div>

			<div className='pt-12'>
				{!loading && items.length === 0 && <div className='text-secondary py-6 text-center text-sm'>暂无文章</div>}
				{loading && <div className='text-secondary py-6 text-center text-sm'>加载中...</div>}
			</div>

			<motion.div
				initial={{ opacity: 0, scale: 0.6 }}
				animate={{ opacity: 1, scale: 1 }}
				className='absolute top-4 right-6 flex items-center gap-3 max-sm:hidden'>
				{editMode ? (
					<>
						{enableCategories && (
							<motion.button
								whileHover={{ scale: 1.05 }}
								whileTap={{ scale: 0.95 }}
								onClick={() => setCategoryModalOpen(true)}
								disabled={saving}
								className='rounded-xl border bg-white/60 px-4 py-2 text-sm transition-colors hover:bg-white/80'>
								分类
							</motion.button>
						)}
						<motion.button
							whileHover={{ scale: 1.05 }}
							whileTap={{ scale: 0.95 }}
							onClick={handleCancel}
							disabled={saving}
							className='rounded-xl border bg-white/60 px-6 py-2 text-sm'>
							取消
						</motion.button>
						<motion.button
							whileHover={{ scale: 1.05 }}
							whileTap={{ scale: 0.95 }}
							onClick={selectedCount === editableItems.length ? handleDeselectAll : handleSelectAll}
							className='rounded-xl border bg-white/60 px-4 py-2 text-sm transition-colors hover:bg-white/80'>
							{selectedCount === editableItems.length ? '取消全选' : '全选'}
						</motion.button>
						<motion.button
							whileHover={{ scale: 1.05 }}
							whileTap={{ scale: 0.95 }}
							onClick={handleDeleteSelected}
							disabled={selectedCount === 0}
							className='rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-600 transition-colors disabled:opacity-60'>
							删除(已选:{selectedCount}篇)
						</motion.button>
						<motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={handleSaveClick} disabled={saving} className='brand-btn px-6'>
							{saving ? '保存中...' : buttonText}
						</motion.button>
					</>
				) : (
					!hideEditButton && (
						<motion.button
							whileHover={{ scale: 1.05 }}
							whileTap={{ scale: 0.95 }}
							onClick={toggleEditMode}
							className='bg-card rounded-xl border px-6 py-2 text-sm backdrop-blur-sm transition-colors hover:bg-white/80'>
							编辑
						</motion.button>
					)
				)}
			</motion.div>

			<BlogCoverHoverPreview preview={hoverCoverPreview} position={mousePosition} />

			<CategoryModal
				open={categoryModalOpen}
				onClose={() => setCategoryModalOpen(false)}
				categoryList={categoryList}
				newCategory={newCategory}
				onNewCategoryChange={setNewCategory}
				onAddCategory={handleAddCategory}
				onRemoveCategory={handleRemoveCategory}
				onReorderCategories={handleReorderCategories}
				editableItems={editableItems}
				onAssignCategory={handleAssignCategory}
			/>
		</>
	)
}
