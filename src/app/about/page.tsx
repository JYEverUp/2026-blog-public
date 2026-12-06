'use client'

import { useState } from 'react'
import Link from 'next/link'
import { motion } from 'motion/react'
import { ArrowUpRight, Check, Copy, Cpu, Layers, Mail, Server } from 'lucide-react'
import { toast } from 'sonner'
import { useMarkdownRender } from '@/hooks/use-markdown-render'
import { pushAbout, type AboutData } from './services/push-about'
import LikeButton from '@/components/like-button'
import GithubSVG from '@/svgs/github.svg'
import initialData from './list.json'
import { useEditPage } from '@/hooks/use-edit-page'
import { EditToolbar, EditToolbarActionButton } from '@/components/edit-toolbar'

const SKILL_GROUPS = [
	{
		title: '全栈与分布式',
		icon: Layers,
		summary: '覆盖前后端一体化研发、核心业务建模、分库分表、异步解耦与缓存一致性',
		items: ['Java', 'Spring Boot', 'MyBatis', 'SpEL 规则引擎', 'ShardingSphere', 'RocketMQ', 'Canal Binlog', 'MySQL', 'Redis', 'React / Next.js', 'TypeScript']
	},
	{
		title: 'AI Agent 与大模型工程',
		icon: Cpu,
		summary: '面向真实生产场景的 Agent 运行层封装、人工审核与工作流编排',
		items: ['LangGraph', 'DeepAgents', 'Dify', 'MCP', 'ACP', 'RAG', 'LangChain4j', 'Spring AI', 'Python', 'asyncio']
	},
	{
		title: '工程化与内网交付',
		icon: Server,
		summary: '复杂内网环境离线部署、流式链路排障与系统可观测性',
		items: ['Docker', 'Nginx', 'Linux', 'SSE / WebSocket', '离线依赖打包', '性能基准测试', '故障定位与回滚']
	}
]

const FEATURED_WORKS = [
	{
		title: '能源数据中台架构复盘',
		desc: '从耗煤量补录讲透 SpEL 零发版规则引擎、ShardingSphere 两级分片、RocketMQ 复算与 Canal 双级缓存。',
		href: '/blog/energy-data-platform-architecture',
		tag: '架构设计'
	},
	{
		title: '电力行业 AI Agent 运行层封装',
		desc: '涵盖统一模型接入、决策模型筛选、高危工具人工审核（HITL）、存储路由与 ACP 跨 Agent 委派。',
		href: '/blog/power-agent-tool-approval',
		tag: 'AI Agent'
	},
	{
		title: '企业工作群 AI 助手网关（五篇连载）',
		desc: '完整拆解网关职责、asyncio 并发防抢跑调度、流式状态反馈、群聊上下文与多模态文件链路。',
		href: '/blog/ai-gateway-01-architecture',
		tag: '系统设计'
	}
]

const EMAIL = 'guoabc09@gmail.com'

export default function Page() {
	const [data, setData] = useState<AboutData>(initialData as AboutData)
	const [originalData, setOriginalData] = useState<AboutData>(initialData as AboutData)
	const [isPreviewMode, setIsPreviewMode] = useState(false)
	const [copiedEmail, setCopiedEmail] = useState(false)

	const { content, loading } = useMarkdownRender(data.content)

	const { isEditMode, setIsEditMode, enterEditMode, isSaving, hideEditButton, keyInputRef, buttonText, handleSaveClick, handlePemChange } =
		useEditPage({
			onEnterEdit: () => setIsPreviewMode(false)
		})

	const persist = async () => {
		await pushAbout(data)
		setOriginalData(data)
		setIsPreviewMode(false)
	}

	const handleCancel = () => {
		setData(originalData)
		setIsEditMode(false)
		setIsPreviewMode(false)
	}

	const handleCopyEmail = () => {
		navigator.clipboard.writeText(EMAIL).then(() => {
			setCopiedEmail(true)
			toast.success('邮箱已复制到剪贴板')
			setTimeout(() => setCopiedEmail(false), 2000)
		})
	}

	return (
		<>
			<input ref={keyInputRef} type='file' accept='.pem' className='hidden' onChange={handlePemChange} />

			<div className='mx-auto flex w-full max-w-[960px] flex-col px-6 pt-28 pb-16 max-sm:px-4'>
				{isEditMode ? (
					isPreviewMode ? (
						<div className='space-y-6'>
							<div className='text-center'>
								<h1 className='mb-3 text-3xl font-bold'>{data.title || '标题预览'}</h1>
								<p className='text-secondary text-base'>{data.description || '描述预览'}</p>
							</div>

							{loading ? (
								<div className='text-secondary text-center'>预览渲染中...</div>
							) : (
								<div className='card relative rounded-3xl! p-6'>
									<div className='prose prose-sm max-w-none'>{content}</div>
								</div>
							)}
						</div>
					) : (
						<div className='space-y-6'>
							<div className='space-y-4'>
								<input
									type='text'
									placeholder='标题'
									className='bg-card w-full rounded-2xl border px-4 py-3 text-center text-2xl font-bold'
									value={data.title}
									onChange={e => setData({ ...data, title: e.target.value })}
								/>
								<input
									type='text'
									placeholder='描述'
									className='bg-card w-full rounded-2xl border px-4 py-3 text-center text-base'
									value={data.description}
									onChange={e => setData({ ...data, description: e.target.value })}
								/>
							</div>

							<div className='card relative rounded-3xl!'>
								<textarea
									placeholder='Markdown 内容'
									className='min-h-[360px] w-full resize-none bg-transparent text-sm leading-relaxed'
									value={data.content}
									onChange={e => setData({ ...data, content: e.target.value })}
								/>
							</div>
						</div>
					)
				) : (
					<div className='space-y-6'>
						{/* Hero Profile Card */}
						<motion.section
							initial={{ opacity: 0, y: 16 }}
							animate={{ opacity: 1, y: 0 }}
							className='card relative flex flex-col gap-6 rounded-3xl! p-7 sm:flex-row sm:items-center sm:p-8'>
							<img
								src='/images/avatar.png'
								alt='JYEverUp'
								className='h-24 w-24 shrink-0 rounded-full ring-4 ring-white/90 shadow-md max-sm:mx-auto'
							/>
							<div className='flex-1 max-sm:text-center'>
								<div className='flex flex-wrap items-center gap-2.5 max-sm:justify-center'>
									<h1 className='font-averia text-primary text-3xl font-bold'>JYEverUp</h1>
									<span className='bg-brand/12 text-brand rounded-full px-3 py-1 text-xs font-medium'>
										全栈与分布式 · AI Agent 工程实践
									</span>
								</div>
								<p className='text-secondary mt-3 text-sm leading-relaxed sm:text-[15px]'>
									专注复杂业务系统的全栈与分布式架构演进及企业级 AI Agent 落地。习惯从真实生产问题出发，把规则引擎、分库分表、异步复算、两级缓存，以及
									Agent 运行层封装与内网离线部署沉淀为可验证的架构方案与源码级复盘。
								</p>

								<div className='mt-5 flex flex-wrap items-center gap-2.5 max-sm:justify-center'>
									<Link
										href='/projects'
										className='bg-primary hover:bg-brand inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium text-white shadow-xs transition-colors'>
										<span>查看精选项目</span>
										<ArrowUpRight className='h-3.5 w-3.5' />
									</Link>
									<a
										href='https://github.com/JYEverUp'
										target='_blank'
										rel='noreferrer'
										className='text-primary hover:border-brand/40 hover:text-brand inline-flex items-center gap-1.5 rounded-xl border border-white/90 bg-white/80 px-3.5 py-2 text-xs font-medium transition-colors'>
										<GithubSVG className='h-4 w-4 [&_path]:fill-current' />
										<span>GitHub</span>
									</a>
									<button
										type='button'
										onClick={handleCopyEmail}
										className='text-primary hover:border-brand/40 hover:text-brand inline-flex items-center gap-1.5 rounded-xl border border-white/90 bg-white/80 px-3.5 py-2 text-xs font-medium transition-colors'>
										{copiedEmail ? <Check className='text-brand h-3.5 w-3.5' /> : <Mail className='h-3.5 w-3.5' />}
										<span>{copiedEmail ? '已复制邮箱' : EMAIL}</span>
										{!copiedEmail && <Copy className='text-secondary h-3 w-3' />}
									</button>
								</div>
							</div>
						</motion.section>

						{/* Core Tech Stack Matrix */}
						<section aria-label='核心技术栈' className='grid grid-cols-1 gap-4 md:grid-cols-3'>
							{SKILL_GROUPS.map((group, idx) => {
								const Icon = group.icon
								return (
									<motion.div
										key={group.title}
										initial={{ opacity: 0, y: 16 }}
										animate={{ opacity: 1, y: 0 }}
										transition={{ delay: 0.06 * (idx + 1) }}
										className='card relative flex flex-col rounded-3xl! p-5'>
										<div className='flex items-center gap-2.5'>
											<div className='bg-brand/12 text-brand flex h-9 w-9 items-center justify-center rounded-xl'>
												<Icon className='h-4 w-4' />
											</div>
											<h2 className='text-primary text-base font-semibold'>{group.title}</h2>
										</div>
										<p className='text-secondary mt-2.5 text-xs leading-relaxed'>{group.summary}</p>
										<div className='mt-4 flex flex-wrap gap-1.5'>
											{group.items.map(skill => (
												<span
													key={skill}
													className='text-primary/85 rounded-full border border-white/85 bg-white/75 px-2.5 py-0.5 text-xs font-medium'>
													{skill}
												</span>
											))}
										</div>
									</motion.div>
								)
							})}
						</section>

						{/* Featured Deep Dives */}
						<motion.section
							initial={{ opacity: 0, y: 16 }}
							animate={{ opacity: 1, y: 0 }}
							transition={{ delay: 0.24 }}
							className='card relative rounded-3xl! p-6'>
							<div className='mb-4 flex items-center justify-between'>
								<h2 className='text-primary text-base font-semibold'>代表文章与工程沉淀</h2>
								<Link href='/blog' className='text-brand hover:underline inline-flex items-center gap-1 text-xs font-medium'>
									<span>全部文章</span>
									<ArrowUpRight className='h-3.5 w-3.5' />
								</Link>
							</div>
							<div className='grid grid-cols-1 gap-3 md:grid-cols-3'>
								{FEATURED_WORKS.map(work => (
									<Link
										key={work.href}
										href={work.href}
										className='group flex flex-col rounded-2xl border border-white/85 bg-white/60 p-4 transition-all hover:-translate-y-0.5 hover:bg-white/90 hover:shadow-xs'>
										<span className='bg-brand/10 text-brand w-fit rounded-full px-2 py-0.5 text-[11px] font-medium'>{work.tag}</span>
										<h3 className='text-primary group-hover:text-brand mt-2.5 text-sm font-semibold transition-colors'>{work.title}</h3>
										<p className='text-secondary mt-1.5 text-xs leading-relaxed'>{work.desc}</p>
									</Link>
								))}
							</div>
						</motion.section>

						{/* Subtle Colophon */}
						<div className='flex flex-wrap items-center justify-between gap-4 px-2 pt-2'>
							<p className='text-secondary text-xs'>
								本站基于 Next.js & Tailwind CSS 构建，文章与变更记录托管于{' '}
								<a
									href='https://github.com/JYEverUp/2026-blog-public'
									target='_blank'
									rel='noreferrer'
									className='text-primary hover:text-brand underline underline-offset-2'>
									JYEverUp/2026-blog-public
								</a>
								。
							</p>
							<LikeButton slug='open-source' delay={0} />
						</div>
					</div>
				)}
			</div>

			<EditToolbar
				isEditMode={isEditMode}
				isSaving={isSaving}
				hideEditButton={hideEditButton}
				buttonText={buttonText}
				onEdit={enterEditMode}
				onCancel={handleCancel}
				onSave={() => handleSaveClick(persist)}
				className='fixed top-4 right-6 z-10'
				editButtonClassName='bg-white/60'
				extraEditActions={
					<EditToolbarActionButton
						onClick={() => setIsPreviewMode(prev => !prev)}
						label={isPreviewMode ? '继续编辑' : '预览'}
						disabled={isSaving}
					/>
				}
			/>
		</>
	)
}
