'use client'

import { useState } from 'react'
import { ProjectCard, type Project } from './components/project-card'
import CreateDialog from './components/create-dialog'
import { pushProjects } from './services/push-projects'
import initialList from './list.json'
import type { ImageItem } from './components/image-upload-dialog'
import { useEditPage } from '@/hooks/use-edit-page'
import { EditToolbar, EditToolbarAddButton } from '@/components/edit-toolbar'

export default function Page() {
	const [projects, setProjects] = useState<Project[]>(initialList as Project[])
	const [originalProjects, setOriginalProjects] = useState<Project[]>(initialList as Project[])
	const [editingProject, setEditingProject] = useState<Project | null>(null)
	const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
	const [imageItems, setImageItems] = useState<Map<string, ImageItem>>(new Map())

	const { isEditMode, setIsEditMode, enterEditMode, isSaving, hideEditButton, keyInputRef, buttonText, handleSaveClick, handlePemChange } =
		useEditPage()

	const handleUpdate = (updatedProject: Project, oldProject: Project, imageItem?: ImageItem) => {
		setProjects(prev => prev.map(p => (p.url === oldProject.url ? updatedProject : p)))
		if (imageItem) {
			setImageItems(prev => {
				const newMap = new Map(prev)
				newMap.set(updatedProject.url, imageItem)
				return newMap
			})
		}
	}

	const handleAdd = () => {
		setEditingProject(null)
		setIsCreateDialogOpen(true)
	}

	const handleSaveProject = (updatedProject: Project) => {
		if (editingProject) {
			setProjects(projects.map(p => (p.url === editingProject.url ? updatedProject : p)))
		} else {
			setProjects([...projects, updatedProject])
		}
	}

	const handleDelete = (project: Project) => {
		if (confirm(`确定要删除 ${project.name} 吗？`)) {
			setProjects(projects.filter(p => p.url !== project.url))
		}
	}

	const persist = async () => {
		await pushProjects({ projects, imageItems })
		setOriginalProjects(projects)
		setImageItems(new Map())
	}

	const handleCancel = () => {
		setProjects(originalProjects)
		setImageItems(new Map())
		setIsEditMode(false)
	}

	return (
		<>
			<input ref={keyInputRef} type='file' accept='.pem' className='hidden' onChange={handlePemChange} />

			<div className='mx-auto flex w-full max-w-[1160px] flex-col items-center px-6 pt-28 pb-16'>
				<header className='mb-10 max-w-2xl text-center'>
					<span className='bg-brand/10 text-brand inline-block rounded-full px-3 py-1 text-xs font-medium tracking-wider uppercase'>
						Selected Projects
					</span>
					<h1 className='text-primary mt-3 text-3xl font-bold tracking-tight sm:text-4xl'>精选工程项目</h1>
					<p className='text-secondary mt-3 text-sm leading-relaxed sm:text-base'>
						围绕全栈与分布式架构及企业级 AI Agent 工程化落地的核心实践，每项均附完整架构拆解与复盘。
					</p>
				</header>

				<div className='grid w-full grid-cols-2 gap-6 max-lg:grid-cols-1'>
					{projects.map(project => (
						<ProjectCard key={project.url} project={project} isEditMode={isEditMode} onUpdate={handleUpdate} onDelete={() => handleDelete(project)} />
					))}
				</div>
			</div>

			<EditToolbar
				isEditMode={isEditMode}
				isSaving={isSaving}
				hideEditButton={hideEditButton}
				buttonText={buttonText}
				onEdit={enterEditMode}
				onCancel={handleCancel}
				onSave={() => handleSaveClick(persist)}
				extraEditActions={<EditToolbarAddButton onClick={handleAdd} />}
			/>

			{isCreateDialogOpen && <CreateDialog project={editingProject} onClose={() => setIsCreateDialogOpen(false)} onSave={handleSaveProject} />}
		</>
	)
}
