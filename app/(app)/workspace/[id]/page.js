'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import AppSidebar from '../../../../components/layout/AppSidebar.js';
import Button from '../../../../components/ui/Button.js';
import Card from '../../../../components/ui/Card.js';
import Input from '../../../../components/ui/Input.js';
import Modal from '../../../../components/ui/Modal.js';
import { ConfirmDialog, EmptyState, Skeleton } from '../../../../components/ui/WebPrimitives.js';
import { DIAGRAM_TYPES } from '../../../../lib/utils/constants.js';
import { documentsApi } from '../../../../lib/api/documents.js';
import { projectsApi } from '../../../../lib/api/projects.js';
import { workspacesApi } from '../../../../lib/api/workspaces.js';
import { formatRelativeTime } from '../../../../lib/web/formatRelativeTime.js';
import { WEB_COPY } from '../../../../lib/web/copy.js';

const copy = WEB_COPY.workspace;
const roleLabels = WEB_COPY.tim.peran;

function Icon({ path, className = 'h-4 w-4' }) {
	return (
		<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
			<path strokeLinecap="round" strokeLinejoin="round" d={path} />
		</svg>
	);
}

function ActionPill({ tone = 'neutral', children, onClick, title, testId }) {
	return (
		<button
			type="button"
			data-testid={testId}
			title={title}
			onClick={onClick}
			className={`app-action-pill ${tone === 'danger' ? 'is-danger' : ''}`}
		>
			{children}
		</button>
	);
}

export default function WorkspacePage() {
	const params = useParams();
	const workspaceId = params.id;
	const [workspace, setWorkspace] = useState(null);
	const [loading, setLoading] = useState(true);
	const [projects, setProjects] = useState([]);
	const [showNewProjectModal, setShowNewProjectModal] = useState(false);
	const [newProjectName, setNewProjectName] = useState('');
	const [newProjectDescription, setNewProjectDescription] = useState('');
	const [creatingProject, setCreatingProject] = useState(false);
	const [showNewDocModal, setShowNewDocModal] = useState(false);
	const [newDocProjectId, setNewDocProjectId] = useState('');
	const [newDocTitle, setNewDocTitle] = useState('');
	const [creatingDoc, setCreatingDoc] = useState(false);
	const [expandedProjects, setExpandedProjects] = useState({});
	const [projectDocsMap, setProjectDocsMap] = useState({});
	const [loadingDocsMap, setLoadingDocsMap] = useState({});

	const [showEditWorkspaceModal, setShowEditWorkspaceModal] = useState(false);
	const [editWsName, setEditWsName] = useState('');
	const [editWsDescription, setEditWsDescription] = useState('');
	const [isUpdatingWs, setIsUpdatingWs] = useState(false);

	const [showDeleteWorkspaceModal, setShowDeleteWorkspaceModal] = useState(false);
	const [isDeletingWs, setIsDeletingWs] = useState(false);
	const [projectToDelete, setProjectToDelete] = useState(null);
	const [documentToDelete, setDocumentToDelete] = useState(null);

	function toggleProject(projectId) {
		const isExpanded = !expandedProjects[projectId];
		setExpandedProjects((prev) => ({ ...prev, [projectId]: isExpanded }));

		if (isExpanded && !projectDocsMap[projectId]) {
			setLoadingDocsMap((prev) => ({ ...prev, [projectId]: true }));
			documentsApi
				.listByProject(projectId)
				.then((res) => {
					setProjectDocsMap((prev) => ({ ...prev, [projectId]: res.data ?? [] }));
				})
				.catch((e) => {
					console.error('Failed to load documents:', e);
				})
				.finally(() => {
					setLoadingDocsMap((prev) => ({ ...prev, [projectId]: false }));
				});
		}
	}

	useEffect(() => {
		Promise.all([workspacesApi.list({ per_page: 100 }), projectsApi.listByWorkspace(workspaceId, { per_page: 50 })])
			.then(([wsRes, projRes]) => {
				setWorkspace(wsRes.data.find((w) => w.id === workspaceId) ?? null);
				setProjects(projRes.data ?? []);
			})
			.catch((e) => {
				console.error('Failed to load workspace:', e);
				setProjects([]);
			})
			.finally(() => setLoading(false));
	}, [workspaceId]);

	async function createProject() {
		if (!newProjectName.trim()) return;
		setCreatingProject(true);
		try {
			const project = await projectsApi.create({
				workspace_id: workspaceId,
				name: newProjectName.trim(),
				description: newProjectDescription.trim() || undefined
			});
			setProjects((items) => [...items, project]);
			setShowNewProjectModal(false);
			setNewProjectName('');
			setNewProjectDescription('');
		} catch (e) {
			console.error('Failed to create project:', e);
		} finally {
			setCreatingProject(false);
		}
	}

	async function deleteProject(id) {
		if (!id) return;
		try {
			await projectsApi.delete(id);
			setProjects((items) => items.filter((p) => p.id !== id));
		} catch (e) {
			console.error('Failed to delete project:', e);
		} finally {
			setProjectToDelete(null);
		}
	}

	async function deleteDocument(projectId, docId) {
		if (!projectId || !docId) return;
		try {
			await documentsApi.delete(docId);
			setProjectDocsMap((prev) => ({
				...prev,
				[projectId]: (prev[projectId] ?? []).filter((d) => d.id !== docId)
			}));
			setProjects((items) => items.map((item) => (
				item.id === projectId
					? { ...item, document_count: Math.max(0, (item.document_count ?? 1) - 1) }
					: item
			)));
		} catch (err) {
			console.error('Failed to delete document:', err);
		} finally {
			setDocumentToDelete(null);
		}
	}

	async function createDocument(typeId) {
		if (!newDocProjectId) return;
		setCreatingDoc(true);
		try {
			const doc = await documentsApi.create({
				workspace_id: workspaceId,
				project_id: newDocProjectId,
				title: newDocTitle.trim() || copy.dialogDokumen.contoh,
				diagram_type: typeId
			});
			setShowNewDocModal(false);
			setNewDocTitle('');
			window.location.href = `/editor/${doc.id}`;
		} catch (e) {
			console.error('Failed to create document:', e);
		} finally {
			setCreatingDoc(false);
		}
	}

	function openEditWorkspace() {
		setEditWsName(workspace.name);
		setEditWsDescription(workspace.description || '');
		setShowEditWorkspaceModal(true);
	}

	async function updateWorkspace() {
		if (!editWsName.trim()) return;
		setIsUpdatingWs(true);
		try {
			const updated = await workspacesApi.update(workspaceId, {
				name: editWsName.trim(),
				description: editWsDescription.trim() || undefined
			});
			setWorkspace(updated);
			setShowEditWorkspaceModal(false);
			window.__gradiol_toast?.(copy.pesan.diperbarui, 'success');
		} catch (e) {
			console.error('Failed to update workspace:', e);
			window.__gradiol_toast?.(copy.pesan.gagalUbah, 'error');
		} finally {
			setIsUpdatingWs(false);
		}
	}

	async function deleteWorkspace() {
		if (isDeletingWs) return;
		setIsDeletingWs(true);
		try {
			await workspacesApi.delete(workspaceId);
			setShowDeleteWorkspaceModal(false);
			window.__gradiol_toast?.(copy.pesan.dihapus, 'success');
			window.location.href = '/dashboard';
		} catch (e) {
			console.error('Failed to delete workspace:', e);
			window.__gradiol_toast?.(copy.pesan.gagalHapus, 'error');
		} finally {
			setIsDeletingWs(false);
		}
	}

	return (
		<div className="page-shell app-v2">
			<AppSidebar />
			<main className="page-main">
				<header className="page-header" data-testid="workspace-header">
					<div>
						<nav className="app-breadcrumb" aria-label="Breadcrumb">
							<a href="/dashboard">{WEB_COPY.dashboard.judul}</a>
							<span>/</span>
							<span>{workspace?.name ?? copy.default}</span>
						</nav>
						<h1 className="app-page-title" data-testid="workspace-title">{workspace?.name ?? copy.default}</h1>
						<p className="app-page-description">{workspace?.description || copy.deskripsi}</p>
					</div>
					<div className="app-header-actions">
						{workspace?.role === 'owner' || workspace?.role === 'editor' ? (
							<div className="app-action-group">
								<Button data-testid="workspace-edit" variant="outline" size="sm" onClick={openEditWorkspace}>
									<Icon path="M16.862 4.487a2.25 2.25 0 1 1 3.182 3.182L8.25 19.463l-4.5 1.318 1.318-4.5z" />
									{copy.ubah}
								</Button>
								{workspace?.role === 'owner' ? (
									<Button data-testid="workspace-delete" variant="danger" size="sm" onClick={() => setShowDeleteWorkspaceModal(true)}>
										<Icon path="M19 7l-.867 12.142A2 2 0 0 1 16.138 21H7.862a2 2 0 0 1-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v3M4 7h16" />
										{copy.hapus}
									</Button>
								) : null}
							</div>
						) : null}
						{workspace?.role === 'owner' || workspace?.role === 'editor' ? (
							<Button data-testid="workspace-new-project" variant="primary" size="sm" onClick={() => setShowNewProjectModal(true)}>
								<Icon path="M12 4.5v15m7.5-7.5h-15" />
								{copy.proyekBaru}
							</Button>
						) : null}
					</div>
				</header>

				<div className="page-content">
					<div className="stat-strip mb-8" data-testid="workspace-metrics">
						<div className="metric-card">
							<div className="metric-label">{copy.metrik.proyek}</div>
							<div className="metric-value tabular-nums">{projects.length}</div>
							<div className="metric-detail">{copy.metrik.disimpan}</div>
						</div>
						<div className="metric-card">
							<div className="metric-label">{copy.metrik.peran}</div>
							<div className="metric-value">{roleLabels[workspace?.role] ?? roleLabels.viewer}</div>
							<div className="metric-detail">{copy.metrik.tingkat}</div>
						</div>
						<div className="metric-card">
							<div className="metric-label">{copy.metrik.status}</div>
							<div className="metric-value">{loading ? '...' : copy.metrik.aktif}</div>
							<div className="metric-detail">{copy.metrik.siap}</div>
						</div>
					</div>

					<section className="mb-6 flex flex-wrap items-end justify-between gap-4" data-testid="workspace-projects-heading">
						<div>
							<h2 className="app-section-title">{copy.proyek.judul}</h2>
							<p className="app-page-description">{copy.proyek.deskripsi}</p>
						</div>
						<span className="app-count-chip tabular-nums">{copy.proyek.banyak.replace('{n}', String(projects.length))}</span>
					</section>

					{loading ? (
						<div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3" data-testid="workspace-loading">
							{Array.from({ length: 3 }).map((_, idx) => (
								<Card key={idx} className="app-panel p-6">
									<Skeleton count={3} />
								</Card>
							))}
						</div>
					) : (
						<div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3" data-testid="workspace-projects">
							{projects.map((project) => (
								<Card
									key={project.id}
									onClick={() => toggleProject(project.id)}
									data-testid={`workspace-project-${project.id}`}
									className={`app-project-card group relative cursor-pointer p-0 ${expandedProjects[project.id] ? 'is-expanded' : ''}`}
								>
									<div className="p-6">
										<div className="mb-5 flex items-start justify-between gap-3">
											<div className="flex items-center gap-4">
												<div className="app-project-icon">
													<svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
														<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
													</svg>
												</div>
												<div>
													<div className="app-project-eyebrow">{copy.kartu.ruang}</div>
													<div className="app-count-chip mt-1 tabular-nums">{copy.kartu.dokumen.replace('{n}', String(project.document_count ?? 0))}</div>
												</div>
											</div>
											<div className="flex gap-2">
												<ActionPill
													tone="brand"
													title={copy.kartu.dokumenBaru}
													testId={`workspace-project-new-doc-${project.id}`}
													onClick={(e) => { e.stopPropagation(); setNewDocProjectId(project.id); setShowNewDocModal(true); }}
												>
													<Icon path="M12 4.5v15m7.5-7.5h-15" className="h-3.5 w-3.5" />
													{copy.kartu.dokumenBaru}
												</ActionPill>
												<ActionPill
													tone="danger"
													title={copy.kartu.hapus}
													testId={`workspace-project-delete-${project.id}`}
													onClick={(e) => { e.stopPropagation(); setProjectToDelete(project); }}
												>
													<Icon path="M19 7l-.867 12.142A2 2 0 0 1 16.138 21H7.862a2 2 0 0 1-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v3M4 7h16" className="h-3.5 w-3.5" />
													{copy.kartu.hapus}
												</ActionPill>
											</div>
										</div>
										<h3 className="app-project-name">{project.name}</h3>
										{project.description ? (
											<p className="app-project-description mt-3 line-clamp-2">{project.description}</p>
										) : (
											<p className="app-project-description mt-3">{copy.kartu.tanpaDeskripsi}</p>
										)}
										<div className="app-project-toggle mt-6 flex items-center justify-between">
											<span className="flex items-center gap-1.5">
												<svg className={`h-4 w-4 transition-transform duration-200 ${expandedProjects[project.id] ? 'rotate-90' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
													<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 5l7 7-7 7" />
												</svg>
												{copy.kartu.lihat}
											</span>
											<span className="tabular-nums">{copy.kartu.diperbarui.replace('{waktu}', formatRelativeTime(project.updated_at))}</span>
										</div>
									</div>

									{expandedProjects[project.id] ? (
										<div className="app-doc-panel px-6 py-5" onClick={(e) => e.stopPropagation()}>
											<div className="mb-3 flex items-center justify-between gap-3">
												<div className="app-panel-title">{copy.dokumen.judul}</div>
												<div className="app-meta">{copy.dokumen.deskripsi}</div>
											</div>
											{loadingDocsMap[project.id] ? (
												<Skeleton count={2} />
											) : !projectDocsMap[project.id] || projectDocsMap[project.id].length === 0 ? (
												<EmptyState title={copy.dokumen.kosong} />
											) : (
												<div className="custom-scrollbar max-h-[240px] space-y-2 overflow-y-auto pr-1">
													{projectDocsMap[project.id].map((doc) => {
														const icon = DIAGRAM_TYPES.find((dt) => dt.id === doc.diagram_type)?.icon || 'D';
														return (
															<div key={doc.id} className="app-doc-row flex cursor-pointer items-center justify-between" onClick={() => { window.location.href = `/editor/${doc.id}`; }}>
																<div className="flex items-center gap-3">
																	<span className="text-xl" aria-hidden="true">{icon}</span>
																	<div>
																		<div className="app-panel-title line-clamp-1">{doc.title}</div>
																		<div className="app-meta tabular-nums">{formatRelativeTime(doc.updated_at)}</div>
																	</div>
																</div>
																<button
																	type="button"
																	data-testid={`workspace-doc-delete-${doc.id}`}
																	className="app-icon-danger p-1.5"
																	title={copy.dokumen.hapus}
																	onClick={(e) => {
																		e.stopPropagation();
																		setDocumentToDelete({ projectId: project.id, doc });
																	}}
																>
																	<svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
																		<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M19 7l-.867 12.142A2 2 0 0 1 16.138 21H7.862a2 2 0 0 1-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v3M4 7h16" />
																	</svg>
																</button>
															</div>
														);
													})}
												</div>
											)}
										</div>
									) : null}
								</Card>
							))}

							<button
								type="button"
								data-testid="workspace-empty-projects"
								className="surface-panel app-create-tile group relative flex flex-col items-center justify-center p-6 text-center"
								onClick={() => setShowNewProjectModal(true)}
							>
								<div className="app-create-mark mb-5" aria-hidden="true">+</div>
								<div className="app-create-title">{copy.belumProyek.tombol}</div>
								<div className="app-page-description mt-3 max-w-xs">{copy.belumProyek.deskripsi}</div>
							</button>
						</div>
					)}
				</div>
			</main>

			<Modal open={showNewProjectModal} onClose={() => setShowNewProjectModal(false)} title={copy.dialogProyek.judul} data-testid="workspace-new-project-dialog">
				<div className="p-6">
					<form className="space-y-4" onSubmit={(e) => { e.preventDefault(); createProject(); }}>
						<Input
							id="workspace-project-name"
							data-testid="workspace-project-name"
							label={copy.dialogProyek.nama}
							placeholder={copy.dialogProyek.contoh}
							value={newProjectName}
							onChange={setNewProjectName}
						/>
						<div>
							<label htmlFor="workspace-project-description" className="field-label">{copy.dialogProyek.deskripsi}</label>
							<textarea
								id="workspace-project-description"
								data-testid="workspace-project-description"
								value={newProjectDescription}
								onChange={(e) => setNewProjectDescription(e.target.value)}
								rows={4}
								placeholder={copy.dialogProyek.placeholder}
								className="field"
							/>
						</div>
						<div className="flex justify-end gap-2 pt-2">
							<Button data-testid="workspace-project-cancel" variant="ghost" size="sm" onClick={() => setShowNewProjectModal(false)}>{copy.dialogProyek.batal}</Button>
							<Button data-testid="workspace-project-submit" variant="primary" size="sm" type="submit" disabled={creatingProject || !newProjectName.trim()}>
								{creatingProject ? copy.dialogProyek.membuat : copy.dialogProyek.buat}
							</Button>
						</div>
					</form>
				</div>
			</Modal>

			<Modal open={showNewDocModal} onClose={() => setShowNewDocModal(false)} title={copy.dialogDokumen.judul} size="lg" data-testid="workspace-new-doc-dialog">
				<div className="p-6">
					<div className="mb-5">
						<Input
							id="workspace-doc-title"
							data-testid="workspace-doc-title"
							label={copy.dialogDokumen.judulInput}
							placeholder={copy.dialogDokumen.contoh}
							value={newDocTitle}
							onChange={setNewDocTitle}
						/>
					</div>
					<p className="field-label">{copy.dialogDokumen.tipe}</p>
					<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
						{DIAGRAM_TYPES.map((dt) => (
							<button
								key={dt.id}
								type="button"
								data-testid={`workspace-doc-type-${dt.id}`}
								className="app-type-option"
								onClick={() => createDocument(dt.id)}
								disabled={creatingDoc}
							>
								<div className="mb-4 text-2xl" aria-hidden="true">{dt.icon}</div>
								<div className="app-type-name">{dt.name}</div>
							</button>
						))}
					</div>
				</div>
			</Modal>

			<Modal open={showEditWorkspaceModal} onClose={() => setShowEditWorkspaceModal(false)} title={copy.dialogUbah.judul} data-testid="workspace-edit-dialog">
				<div className="p-6">
					<form className="space-y-4" onSubmit={(e) => { e.preventDefault(); updateWorkspace(); }}>
						<Input
							id="workspace-edit-name"
							data-testid="workspace-edit-name"
							label={copy.dialogUbah.nama}
							placeholder={copy.dialogUbah.contoh}
							value={editWsName}
							onChange={setEditWsName}
						/>
						<div>
							<label htmlFor="workspace-edit-description" className="field-label">{copy.dialogUbah.deskripsi}</label>
							<textarea
								id="workspace-edit-description"
								data-testid="workspace-edit-description"
								value={editWsDescription}
								onChange={(e) => setEditWsDescription(e.target.value)}
								rows={4}
								placeholder={copy.dialogUbah.placeholder}
								className="field"
							/>
						</div>
						<div className="flex justify-end gap-2 pt-2">
							<Button data-testid="workspace-edit-cancel" variant="ghost" size="sm" type="button" onClick={() => setShowEditWorkspaceModal(false)}>{copy.dialogUbah.batal}</Button>
							<Button data-testid="workspace-edit-submit" variant="primary" size="sm" type="submit" disabled={isUpdatingWs || !editWsName.trim()}>
								{isUpdatingWs ? copy.dialogUbah.menyimpan : copy.dialogUbah.simpan}
							</Button>
						</div>
					</form>
				</div>
			</Modal>

			<ConfirmDialog
				open={showDeleteWorkspaceModal}
				data-testid="workspace-delete-dialog"
				title={copy.dialogHapus.judul}
				message={copy.dialogHapus.pesan.replace('{nama}', workspace?.name ?? copy.default)}
				confirmLabel={isDeletingWs ? copy.dialogHapus.menghapus : copy.dialogHapus.ya}
				cancelLabel={copy.dialogHapus.batal}
				onConfirm={deleteWorkspace}
				onCancel={() => setShowDeleteWorkspaceModal(false)}
			/>

			<ConfirmDialog
				open={!!projectToDelete}
				data-testid="workspace-project-delete-dialog"
				title={copy.konfirmasiProyek.judul}
				message={copy.konfirmasiProyek.pesan.replace('{nama}', projectToDelete?.name ?? '')}
				confirmLabel={copy.konfirmasiProyek.tombol}
				cancelLabel={copy.dialogHapus.batal}
				onConfirm={() => deleteProject(projectToDelete?.id)}
				onCancel={() => setProjectToDelete(null)}
			/>

			<ConfirmDialog
				open={!!documentToDelete}
				data-testid="workspace-document-delete-dialog"
				title={copy.konfirmasiDokumen.judul}
				message={copy.konfirmasiDokumen.pesan.replace('{nama}', documentToDelete?.doc?.title ?? '')}
				confirmLabel={copy.konfirmasiDokumen.tombol}
				cancelLabel={copy.dialogHapus.batal}
				onConfirm={() => deleteDocument(documentToDelete?.projectId, documentToDelete?.doc?.id)}
				onCancel={() => setDocumentToDelete(null)}
			/>
		</div>
	);
}
