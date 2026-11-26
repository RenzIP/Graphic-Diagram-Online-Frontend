'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useStore } from '../../../hooks/useStore.js';
import { currentUserStore } from '../../../lib/stores/auth.js';
import AppSidebar from '../../../components/layout/AppSidebar.js';
import Button from '../../../components/ui/Button.js';
import Modal from '../../../components/ui/Modal.js';
import { adminApi } from '../../../lib/api/admin.js';
import { DIAGRAM_TYPES } from '../../../lib/utils/constants.js';

function formatDate(dateStr) {
	if (!dateStr) return '-';
	const d = new Date(dateStr);
	return d.toLocaleDateString('id-ID', {
		year: 'numeric',
		month: 'short',
		day: 'numeric',
		hour: '2-digit',
		minute: '2-digit'
	});
}

export default function AdminPage() {
	const user = useStore(useMemo(() => currentUserStore(), []));
	const router = useRouter();

	const [activeTab, setActiveTab] = useState('overview'); // overview, users, workspaces, diagrams
	const [loading, setLoading] = useState(true);
	const [searchQuery, setSearchQuery] = useState('');

	// Data states
	const [overview, setOverview] = useState({ users: 0, workspaces: 0, projects: 0, documents: 0 });
	const [usersList, setUsersList] = useState([]);
	const [workspacesList, setWorkspacesList] = useState([]);
	const [documentsList, setDocumentsList] = useState([]);

	// Modal states
	const [confirmDelete, setConfirmDelete] = useState(null); // { type: 'user'|'workspace'|'document', id, name }
	const [isProcessing, setIsProcessing] = useState(false);

	// Protect route - only allow admins
	useEffect(() => {
		if (user && user.role !== 'admin') {
			router.replace('/dashboard');
		}
	}, [user, router]);

	// Fetch data when active tab changes
	useEffect(() => {
		if (!user || user.role !== 'admin') return;

		setLoading(true);
		if (activeTab === 'overview') {
			adminApi.getOverview()
				.then(res => setOverview(res.data ?? res))
				.catch(err => console.error('Failed to load overview:', err))
				.finally(() => setLoading(false));
		} else if (activeTab === 'users') {
			adminApi.listUsers()
				.then(res => setUsersList(res.data ?? res))
				.catch(err => console.error('Failed to load users:', err))
				.finally(() => setLoading(false));
		} else if (activeTab === 'workspaces') {
			adminApi.listWorkspaces()
				.then(res => setWorkspacesList(res.data ?? res))
				.catch(err => console.error('Failed to load workspaces:', err))
				.finally(() => setLoading(false));
		} else if (activeTab === 'diagrams') {
			adminApi.listDocuments()
				.then(res => setDocumentsList(res.data ?? res))
				.catch(err => console.error('Failed to load documents:', err))
				.finally(() => setLoading(false));
		}
	}, [activeTab, user]);

	// Filter data based on search
	const filteredData = useMemo(() => {
		const query = searchQuery.toLowerCase().trim();
		if (!query) {
			if (activeTab === 'users') return usersList;
			if (activeTab === 'workspaces') return workspacesList;
			if (activeTab === 'diagrams') return documentsList;
			return [];
		}

		if (activeTab === 'users') {
			return usersList.filter(u => 
				u.username?.toLowerCase().includes(query) || 
				u.email?.toLowerCase().includes(query) ||
				u.full_name?.toLowerCase().includes(query)
			);
		}
		if (activeTab === 'workspaces') {
			return workspacesList.filter(w => 
				w.name?.toLowerCase().includes(query) || 
				w.description?.toLowerCase().includes(query) ||
				w.owner_name?.toLowerCase().includes(query) ||
				w.owner_email?.toLowerCase().includes(query)
			);
		}
		if (activeTab === 'diagrams') {
			return documentsList.filter(d => 
				d.title?.toLowerCase().includes(query) || 
				d.diagram_type?.toLowerCase().includes(query) ||
				d.workspace_name?.toLowerCase().includes(query) ||
				d.creator_name?.toLowerCase().includes(query)
			);
		}
		return [];
	}, [activeTab, searchQuery, usersList, workspacesList, documentsList]);

	// Handle role update
	async function toggleUserRole(userId, currentRole) {
		const targetRole = currentRole === 'admin' ? 'user' : 'admin';
		if (!confirm(`Ubah role user ini menjadi ${targetRole.toUpperCase()}?`)) return;

		try {
			await adminApi.updateUserRole(userId, targetRole);
			setUsersList(prev => prev.map(u => u.id === userId ? { ...u, role: targetRole } : u));
			if (window.__gradiol_toast) window.__gradiol_toast('Role berhasil diubah!', 'success');
		} catch (err) {
			console.error('Failed to update user role:', err);
			if (window.__gradiol_toast) window.__gradiol_toast('Gagal mengubah role', 'error');
		}
	}

	// Handle deletion execution
	async function executeDeletion() {
		if (!confirmDelete) return;
		setIsProcessing(true);
		try {
			const { type, id } = confirmDelete;
			if (type === 'user') {
				await adminApi.deleteUser(id);
				setUsersList(prev => prev.filter(u => u.id !== id));
			} else if (type === 'workspace') {
				await adminApi.deleteWorkspace(id);
				setWorkspacesList(prev => prev.filter(w => w.id !== id));
			} else if (type === 'document') {
				await adminApi.deleteDocument(id);
				setDocumentsList(prev => prev.filter(d => d.id !== id));
			}
			setConfirmDelete(null);
			if (window.__gradiol_toast) window.__gradiol_toast('Data berhasil dihapus!', 'success');
		} catch (err) {
			console.error('Failed to delete resource:', err);
			if (window.__gradiol_toast) window.__gradiol_toast('Gagal menghapus data', 'error');
		} finally {
			setIsProcessing(false);
		}
	}

	if (!user || user.role !== 'admin') {
		return <div className="app-loading-screen">Memuat...</div>;
	}

	return (
		<div className="page-shell app-v2">
			<AppSidebar />
			<main className="page-main">
				<header className="page-header">
					<div>
						<h1 className="app-page-title">Manajemen Sistem</h1>
						<p className="app-page-description">Kelola pengguna, workspace, dan diagram dalam sistem.</p>
					</div>
					<div className="app-header-actions">
						{activeTab !== 'overview' && (
							<div className="relative min-w-[260px]">
								<svg className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="m21 21-4.35-4.35m1.6-5.15a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z" />
								</svg>
								<input
									type="text"
									placeholder={`Cari ${activeTab === 'users' ? 'pengguna' : activeTab === 'workspaces' ? 'workspace' : 'diagram'}`}
									value={searchQuery}
									onChange={(e) => setSearchQuery(e.target.value)}
									className="field-sm w-full pl-11"
								/>
							</div>
						)}
					</div>
				</header>

				{/* Tabs Navigation */}
				<nav className="app-tabs" aria-label="Admin sections">
					{[
						{ id: 'overview', label: 'Ringkasan' },
						{ id: 'users', label: 'Pengguna' },
						{ id: 'workspaces', label: 'Workspace' },
						{ id: 'diagrams', label: 'Diagram' }
					].map(tab => (
						<button
							key={tab.id}
							onClick={() => { setActiveTab(tab.id); setSearchQuery(''); }}
							className={`app-tab ${activeTab === tab.id ? 'is-active' : ''}`}
						>
							{tab.label}
							{activeTab === tab.id ? <span className="app-tab-underline"></span> : null}
						</button>
					))}
				</nav>

				<div className="page-content">
					{/* OVERVIEW TAB */}
					{activeTab === 'overview' && (
						<section className="stat-strip">
							<div className="metric-card">
								<div className="metric-label">Total pengguna</div>
								<div className="metric-value">{loading ? '...' : overview.users}</div>
								<div className="metric-detail">Terdaftar di platform</div>
							</div>
							<div className="metric-card">
								<div className="metric-label">Total workspace</div>
								<div className="metric-value">{loading ? '...' : overview.workspaces}</div>
								<div className="metric-detail">Ruang kerja kolaboratif</div>
							</div>
							<div className="metric-card">
								<div className="metric-label">Total project</div>
								<div className="metric-value">{loading ? '...' : overview.projects}</div>
								<div className="metric-detail">Direktori dalam workspace</div>
							</div>
							<div className="metric-card">
								<div className="metric-label">Total diagram</div>
								<div className="metric-value">{loading ? '...' : overview.documents}</div>
								<div className="metric-detail">Dokumen dan kanvas dibuat</div>
							</div>
						</section>
					)}

					{/* LIST TABLES TABS */}
					{activeTab !== 'overview' && (
						<section className="data-table">
							<div className="overflow-x-auto">
								<table>
									<thead>
										{activeTab === 'users' && (
											<tr>
												<th>No</th>
												<th>Username</th>
												<th>Nama lengkap</th>
												<th>Email</th>
												<th>Role</th>
												<th>Tanggal daftar</th>
												<th className="text-right">Actions</th>
											</tr>
										)}
										{activeTab === 'workspaces' && (
											<tr>
												<th>No</th>
												<th>Nama workspace</th>
												<th>Description</th>
												<th>Nama pemilik</th>
												<th>Email pemilik</th>
												<th>Dibuat</th>
												<th className="text-right">Actions</th>
											</tr>
										)}
										{activeTab === 'diagrams' && (
											<tr>
												<th>No</th>
												<th>Judul diagram</th>
												<th>Type</th>
												<th>Workspace / Project</th>
												<th>Dibuat oleh</th>
												<th>Diperbarui</th>
												<th className="text-right">Actions</th>
											</tr>
										)}
									</thead>
									<tbody>
										{loading ? (
											Array.from({ length: 5 }).map((_, idx) => (
												<tr key={idx}>
													<td colSpan={activeTab === 'users' ? 7 : activeTab === 'workspaces' ? 7 : 7}>
														<div className="grid gap-3 px-6 py-4">
															<div className="skeleton h-5 w-24 rounded-full"></div>
															<div className="skeleton h-5 w-full rounded-full"></div>
														</div>
													</td>
												</tr>
											))
										) : filteredData.length === 0 ? (
											<tr>
												<td colSpan={7}>
													<div className="empty-state m-8 py-6">
														<svg className="app-empty-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
												<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 6.75A1.75 1.75 0 0 1 5.75 5h3.5A1.75 1.75 0 0 1 11 6.75v3.5A1.75 1.75 0 0 1 9.25 12h-3.5A1.75 1.75 0 0 1 4 10.25zM13 15.75A1.75 1.75 0 0 1 14.75 14h3.5A1.75 1.75 0 0 1 20 15.75v2.5A1.75 1.75 0 0 1 18.25 20h-3.5A1.75 1.75 0 0 1 13 18.25z" />
											</svg>
											<h3 className="app-section-title mt-3">Tidak ada data</h3>
														<p className="app-page-description mt-2">Belum ada data untuk kategori ini atau tidak cocok dengan pencarian.</p>
													</div>
												</td>
											</tr>
										) : (
											filteredData.map((item, idx) => (
												<tr key={item.id}>
													<td className="app-meta">{idx + 1}</td>
													
													{/* Users Row Rendering */}
													{activeTab === 'users' && (
														<>
															<td>
																<div className="app-panel-title">{item.username}</div>
															</td>
															<td className="app-meta">{item.full_name || '-'}</td>
															<td className="app-meta">{item.email || '-'}</td>
															<td>
																<span className="status-pill">
																	{item.role}
																</span>
															</td>
															<td className="app-meta">{formatDate(item.created_at)}</td>
															<td>
																<div className="flex justify-end gap-2">
																	<Button
																		variant="outline"
																		size="sm"
																		className="app-table-action"
																		onClick={() => toggleUserRole(item.id, item.role)}
																	>
																		{item.role === 'admin' ? 'Hapus admin' : 'Jadikan admin'}
																	</Button>
																	{item.id !== user.id && (
																		<Button
																			variant="danger"
																			size="sm"
																			className="app-table-action"
																			onClick={() => setConfirmDelete({ type: 'user', id: item.id, name: item.username })}
																		>
																			Delete
																		</Button>
																	)}
																</div>
															</td>
														</>
													)}

													{/* Workspaces Row Rendering */}
													{activeTab === 'workspaces' && (
														<>
															<td>
																<div className="app-panel-title">{item.name}</div>
															</td>
															<td className="app-meta max-w-[200px] truncate">{item.description || '-'}</td>
															<td className="app-meta">{item.owner_name || '-'}</td>
															<td className="app-meta">{item.owner_email || '-'}</td>
															<td className="app-meta">{formatDate(item.created_at)}</td>
															<td>
																<div className="flex justify-end gap-2">
																	<Button
																		variant="danger"
																		size="sm"
																		className="app-table-action"
																		onClick={() => setConfirmDelete({ type: 'workspace', id: item.id, name: item.name })}
																	>
																		Delete
																	</Button>
																</div>
															</td>
														</>
													)}

													{/* Diagrams Row Rendering */}
													{activeTab === 'diagrams' && (
														<>
															<td>
																<div className="app-panel-title">{item.title}</div>
															</td>
															<td>
																<span className="status-pill">
																	{item.diagram_type}
																</span>
															</td>
															<td className="app-meta">
																{item.workspace_name} {item.project_name ? <span className="opacity-60">/ {item.project_name}</span> : ''}
															</td>
															<td className="app-meta">{item.creator_name || 'System'}</td>
															<td className="app-meta">{formatDate(item.updated_at)}</td>
															<td>
																<div className="flex justify-end gap-2">
																	<Button
																		variant="ghost"
																		size="sm"
																		className="app-table-action"
																		onClick={() => (window.location.href = `/editor/${item.id}`)}
																	>
																		View
																	</Button>
																	<Button
																		variant="danger"
																		size="sm"
																		className="app-table-action"
																		onClick={() => setConfirmDelete({ type: 'document', id: item.id, name: item.title })}
																	>
																		Delete
																	</Button>
																</div>
															</td>
														</>
													)}
												</tr>
											))
										)}
									</tbody>
								</table>
							</div>
						</section>
					)}
				</div>
			</main>

			{/* Delete Confirmation Modal */}
			<Modal open={!!confirmDelete} onClose={() => setConfirmDelete(null)} title="Konfirmasi Hapus Data">
				<div className="p-6">
					<p className="app-page-description mb-6">
						Apakah Anda yakin ingin menghapus {confirmDelete?.type} <span className="app-panel-title">"{confirmDelete?.name}"</span>?
						Tindakan ini permanen dan akan menghapus seluruh data yang terkait di dalam sistem.
					</p>
					<div className="flex justify-end gap-3">
						<Button variant="ghost" onClick={() => setConfirmDelete(null)}>Batal</Button>
						<Button variant="danger" onClick={executeDeletion} disabled={isProcessing}>
							{isProcessing ? 'Menghapus...' : 'Ya, Hapus Data'}
						</Button>
					</div>
				</div>
			</Modal>
		</div>
	);
}
