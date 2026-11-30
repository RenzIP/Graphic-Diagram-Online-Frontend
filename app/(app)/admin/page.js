'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppSidebar from '../../../components/layout/AppSidebar.js';
import Button from '../../../components/ui/Button.js';
import Modal from '../../../components/ui/Modal.js';
import { EmptyState, Select, Skeleton } from '../../../components/ui/WebPrimitives.js';
import { adminApi } from '../../../lib/api/admin.js';
import { authStore } from '../../../lib/stores/auth.js';
import { useStore } from '../../../hooks/useStore.js';

const TABS = [
	{ id: 'overview', label: 'Ringkasan' },
	{ id: 'users', label: 'Pengguna' },
	{ id: 'workspaces', label: 'Ruang kerja' },
	{ id: 'diagrams', label: 'Diagram' }
];

const DEFAULT_SORT = {
	overview: 'created_at',
	users: 'created_at',
	workspaces: 'created_at',
	diagrams: 'created_at'
};

const SORT_OPTIONS = {
	users: [
		{ value: 'created_at', label: 'Tanggal daftar' },
		{ value: 'username', label: 'Nama pengguna' },
		{ value: 'email', label: 'Email' },
		{ value: 'role', label: 'Peran' }
	],
	workspaces: [
		{ value: 'created_at', label: 'Tanggal dibuat' },
		{ value: 'name', label: 'Nama ruang kerja' },
		{ value: 'slug', label: 'Slug' }
	],
	diagrams: [
		{ value: 'created_at', label: 'Tanggal dibuat' },
		{ value: 'title', label: 'Judul diagram' },
		{ value: 'type', label: 'Jenis' },
		{ value: 'workspace', label: 'Ruang kerja' },
		{ value: 'project', label: 'Proyek' }
	]
};

const TYPE_OPTIONS = [
	{ value: '', label: 'Semua jenis' },
	{ value: 'flowchart', label: 'Diagram alur' },
	{ value: 'erd', label: 'ERD' },
	{ value: 'usecase', label: 'Kasus penggunaan' },
	{ value: 'sequence', label: 'Diagram urutan' },
	{ value: 'mindmap', label: 'Peta pikiran' },
	{ value: 'blank', label: 'Diagram kosong' }
];

const TYPE_LABELS = Object.fromEntries(TYPE_OPTIONS.filter((option) => option.value).map((option) => [option.value, option.label]));
const SEARCH_LABELS = { users: 'pengguna', workspaces: 'ruang kerja', diagrams: 'diagram' };

function formatDate(dateStr) {
	if (!dateStr) return '-';
	const date = new Date(dateStr);
	if (Number.isNaN(date.getTime())) return '-';
	return date.toLocaleDateString('id-ID', {
		year: 'numeric',
		month: 'short',
		day: 'numeric',
		hour: '2-digit',
		minute: '2-digit'
	});
}

function errorMessage(error, fallback) {
	const message = error?.message || error?.data?.message;
	if (!message || message.startsWith('Request failed')) return fallback;
	return message;
}

function displayName(item) {
	return item?.username || item?.email || 'Tanpa nama';
}

function ownerName(item) {
	return item?.owner_name || item?.owner_email || 'Tanpa nama';
}

function notify(message, type) {
	if (typeof window !== 'undefined') window.__gradiol_toast?.(message, type);
}

export default function AdminPage() {
	const auth = useStore(useMemo(() => authStore, []));
	const user = auth?.user;
	const authLoading = auth?.isLoading !== false;
	const router = useRouter();
	const tabRefs = useRef({});

	const [activeTab, setActiveTab] = useState('overview');
	const [loading, setLoading] = useState(true);
	const [reloadToken, setReloadToken] = useState(0);
	const [loadError, setLoadError] = useState(null);
	const [actionError, setActionError] = useState(null);

	const [searchInput, setSearchInput] = useState('');
	const [searchQuery, setSearchQuery] = useState('');
	const [roleFilter, setRoleFilter] = useState('');
	const [typeFilter, setTypeFilter] = useState('');
	const [sort, setSort] = useState(DEFAULT_SORT.overview);
	const [order, setOrder] = useState('desc');
	const [page, setPage] = useState(0);
	const [limit, setLimit] = useState(20);
	const [total, setTotal] = useState(0);

	const [overview, setOverview] = useState({ users: 0, workspaces: 0, projects: 0, documents: 0 });
	const [usersList, setUsersList] = useState([]);
	const [workspacesList, setWorkspacesList] = useState([]);
	const [documentsList, setDocumentsList] = useState([]);

	const [confirmDelete, setConfirmDelete] = useState(null);
	const [confirmRole, setConfirmRole] = useState(null);
	const [isProcessing, setIsProcessing] = useState(false);

	useEffect(() => {
		if (!authLoading && !user) {
			router.replace('/login?redirect=%2Fadmin');
			return;
		}
		if (user && user.role !== 'admin') router.replace('/dashboard');
	}, [authLoading, user, router]);

	useEffect(() => {
		const timer = setTimeout(() => setSearchQuery(searchInput.trim()), 300);
		return () => clearTimeout(timer);
	}, [searchInput]);

	function selectTab(id) {
		setActiveTab(id);
		setSearchInput('');
		setRoleFilter('');
		setTypeFilter('');
		setSort(DEFAULT_SORT[id]);
		setOrder('desc');
		setPage(0);
		setLoadError(null);
		setActionError(null);
	}

	function onTabKeyDown(event, index) {
		let nextIndex = null;
		if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % TABS.length;
		if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + TABS.length) % TABS.length;
		if (event.key === 'Home') nextIndex = 0;
		if (event.key === 'End') nextIndex = TABS.length - 1;
		if (nextIndex === null) return;
		event.preventDefault();
		const next = TABS[nextIndex];
		selectTab(next.id);
		requestAnimationFrame(() => tabRefs.current[next.id]?.focus());
	}

	const buildParams = useCallback(() => {
		const params = {
			limit: String(limit),
			offset: String(page * limit),
			sort,
			order
		};
		if (searchQuery) params.q = searchQuery;
		if (activeTab === 'users' && roleFilter) params.role = roleFilter;
		if (activeTab === 'diagrams' && typeFilter) params.type = typeFilter;
		return params;
	}, [activeTab, limit, order, page, roleFilter, searchQuery, sort, typeFilter]);

	useEffect(() => {
		if (!user || user.role !== 'admin') return undefined;
		let cancelled = false;
		setLoading(true);
		setLoadError(null);

		const params = buildParams();
		let request;
		if (activeTab === 'overview') request = adminApi.getOverview();
		else if (activeTab === 'users') request = adminApi.listUsers(params);
		else if (activeTab === 'workspaces') request = adminApi.listWorkspaces(params);
		else request = adminApi.listDocuments(params);

		request
			.then((response) => {
				if (cancelled) return;
				if (activeTab === 'overview') {
					setOverview(response?.data ?? response ?? {});
					return;
				}
				const rows = Array.isArray(response) ? response : (response?.data ?? []);
				const count = Array.isArray(response) ? rows.length : Number(response?.total ?? rows.length);
				setTotal(Number.isFinite(count) ? count : rows.length);
				if (activeTab === 'users') setUsersList(rows);
				if (activeTab === 'workspaces') setWorkspacesList(rows);
				if (activeTab === 'diagrams') setDocumentsList(rows);
			})
			.catch((error) => {
				if (!cancelled) setLoadError(errorMessage(error, 'Data tidak dapat dimuat.'));
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});

		return () => { cancelled = true; };
	}, [activeTab, buildParams, reloadToken, user]);

	function retryLoad() {
		setLoadError(null);
		setReloadToken((value) => value + 1);
	}

	function askRoleChange(item) {
		setActionError(null);
		setConfirmRole({
			id: item.id,
			name: displayName(item),
			currentRole: item.role,
			targetRole: item.role === 'admin' ? 'user' : 'admin'
		});
	}

	async function executeRoleChange() {
		if (!confirmRole || isProcessing) return;
		const { id, name, targetRole } = confirmRole;
		setIsProcessing(true);
		setActionError(null);
		try {
			await adminApi.updateUserRole(id, targetRole);
			setUsersList((items) => items.map((item) => item.id === id ? { ...item, role: targetRole } : item));
			const label = targetRole === 'admin' ? 'Admin' : 'Pengguna';
			notify(`Peran ${name} berhasil diubah menjadi ${label}.`, 'success');
			setConfirmRole(null);
			setReloadToken((value) => value + 1);
		} catch (error) {
			const message = errorMessage(error, 'Peran pengguna gagal diubah.');
			setActionError(message);
			notify(message, 'error');
		} finally {
			setIsProcessing(false);
		}
	}

	async function executeDeletion() {
		if (!confirmDelete || isProcessing) return;
		const { type, id, name } = confirmDelete;
		setIsProcessing(true);
		setActionError(null);
		try {
			if (type === 'user') await adminApi.deleteUser(id);
			if (type === 'workspace') await adminApi.deleteWorkspace(id);
			if (type === 'document') await adminApi.deleteDocument(id);
			if (type === 'user') setUsersList((items) => items.filter((item) => item.id !== id));
			if (type === 'workspace') setWorkspacesList((items) => items.filter((item) => item.id !== id));
			if (type === 'document') setDocumentsList((items) => items.filter((item) => item.id !== id));
			notify(`${name} berhasil dihapus.`, 'success');
			setConfirmDelete(null);
			setReloadToken((value) => value + 1);
		} catch (error) {
			const message = errorMessage(error, 'Data gagal dihapus.');
			setActionError(message);
			notify(message, 'error');
		} finally {
			setIsProcessing(false);
		}
	}

	const list = activeTab === 'users' ? usersList : activeTab === 'workspaces' ? workspacesList : documentsList;
	const totalPages = Math.max(1, Math.ceil(total / limit));
	const isListTab = activeTab !== 'overview';
	const selfId = user?.id;

	if (!user || user.role !== 'admin') {
		return <div className="app-loading-screen" data-testid="admin-guard-loading">Memuat...</div>;
	}

	return (
		<div className="page-shell app-v2">
			<AppSidebar />
			<main className="page-main">
				<header className="page-header">
					<div>
						<h1 className="app-page-title">Manajemen Sistem</h1>
						<p className="app-page-description">Kelola pengguna, ruang kerja, dan diagram dalam sistem.</p>
					</div>
					<div className="app-header-actions">
						{isListTab && (
							<div className="relative min-w-[260px]">
								<svg className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="m21 21-4.35-4.35m1.6-5.15a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z" />
								</svg>
								<input
									type="search"
									placeholder={`Cari ${SEARCH_LABELS[activeTab]}`}
									value={searchInput}
									onChange={(event) => { setSearchInput(event.target.value); setPage(0); }}
									aria-label={`Cari ${SEARCH_LABELS[activeTab]}`}
									className="field-sm w-full pl-11"
									data-testid="admin-search"
								/>
							</div>
						)}
					</div>
				</header>

				<nav aria-label="Bagian admin">
					<div className="app-tabs" role="tablist" aria-label="Bagian admin">
						{TABS.map((tab, index) => (
							<button
								key={tab.id}
								ref={(element) => { tabRefs.current[tab.id] = element; }}
								type="button"
								id={`admin-tab-${tab.id}`}
								role="tab"
								aria-selected={activeTab === tab.id}
								aria-controls={`admin-panel-${tab.id}`}
								tabIndex={activeTab === tab.id ? 0 : -1}
								onClick={() => selectTab(tab.id)}
								onKeyDown={(event) => onTabKeyDown(event, index)}
								className={`app-tab ${activeTab === tab.id ? 'is-active' : ''}`}
								data-testid={`admin-tab-${tab.id}`}
							>
								{tab.label}
								{activeTab === tab.id ? <span className="app-tab-underline"></span> : null}
							</button>
						))}
					</div>
				</nav>

				<div
					id={`admin-panel-${activeTab}`}
					role="tabpanel"
					aria-labelledby={`admin-tab-${activeTab}`}
					tabIndex={0}
					className="page-content"
					data-testid={`admin-panel-${activeTab}`}
				>
					{actionError && (
						<div className="app-admin-action-error" role="alert" data-testid="admin-action-error">
							{actionError}
						</div>
					)}

					{loadError && (
						<div className="web-empty-state" role="alert" data-testid="admin-load-error">
							<h3 className="web-empty-title">Gagal memuat data</h3>
							<p className="web-card-description">{loadError}</p>
							<div className="web-empty-actions">
								<Button variant="accent" onClick={retryLoad} data-testid="admin-retry">Coba lagi</Button>
							</div>
						</div>
					)}

					{!loadError && activeTab === 'overview' && (
						<section className="stat-strip" data-testid="admin-overview">
							{loading ? (
								Array.from({ length: 4 }).map((_, index) => (
									<div className="metric-card" key={index} data-testid="admin-overview-skeleton">
										<Skeleton width="60%" height={12} />
										<Skeleton width="40%" height={28} />
										<Skeleton width="80%" height={10} />
									</div>
								))
							) : (
								<>
									<div className="metric-card">
										<div className="metric-label">Total pengguna</div>
										<div className="metric-value" data-testid="admin-metric-users">{overview.users ?? 0}</div>
										<div className="metric-detail">Terdaftar di platform</div>
									</div>
									<div className="metric-card">
										<div className="metric-label">Total ruang kerja</div>
										<div className="metric-value" data-testid="admin-metric-workspaces">{overview.workspaces ?? 0}</div>
										<div className="metric-detail">Ruang kerja kolaboratif</div>
									</div>
									<div className="metric-card">
										<div className="metric-label">Total proyek</div>
										<div className="metric-value" data-testid="admin-metric-projects">{overview.projects ?? 0}</div>
										<div className="metric-detail">Direktori dalam ruang kerja</div>
									</div>
									<div className="metric-card">
										<div className="metric-label">Total diagram</div>
										<div className="metric-value" data-testid="admin-metric-documents">{overview.documents ?? 0}</div>
										<div className="metric-detail">Dokumen dan kanvas dibuat</div>
									</div>
								</>
							)}
						</section>
					)}

					{!loadError && isListTab && (
						<section className="data-table">
							<div className="app-admin-filters">
								{activeTab === 'users' && (
									<Select
										label="Filter peran"
										value={roleFilter}
										onChange={(value) => { setRoleFilter(value); setPage(0); }}
										options={[
											{ value: '', label: 'Semua peran' },
											{ value: 'admin', label: 'Admin' },
											{ value: 'user', label: 'Pengguna' }
										]}
										testId="admin-filter-role"
									/>
								)}
								{activeTab === 'diagrams' && (
									<Select
										label="Filter jenis diagram"
										value={typeFilter}
										onChange={(value) => { setTypeFilter(value); setPage(0); }}
										options={TYPE_OPTIONS}
										testId="admin-filter-type"
									/>
								)}
								<Select
									label="Urutkan berdasarkan"
									value={sort}
									onChange={(value) => { setSort(value); setPage(0); }}
									options={SORT_OPTIONS[activeTab]}
									testId="admin-sort"
								/>
								<Select
									label="Arah urutan"
									value={order}
									onChange={(value) => { setOrder(value); setPage(0); }}
									options={[
										{ value: 'desc', label: 'Terbaru dahulu' },
										{ value: 'asc', label: 'Terlama dahulu' }
									]}
									testId="admin-order"
								/>
							</div>

							<div className="overflow-x-auto">
								<table>
									<thead>
										{activeTab === 'users' && (
											<tr>
												<th>No</th>
												<th>Nama pengguna</th>
												<th>Nama lengkap</th>
												<th>Email</th>
												<th>Peran</th>
												<th>Tanggal daftar</th>
												<th className="text-right">Aksi</th>
											</tr>
										)}
										{activeTab === 'workspaces' && (
											<tr>
												<th>No</th>
												<th>Nama ruang kerja</th>
												<th>Deskripsi</th>
												<th>Pemilik</th>
												<th>Email pemilik</th>
												<th>Dibuat</th>
												<th className="text-right">Aksi</th>
											</tr>
										)}
										{activeTab === 'diagrams' && (
											<tr>
												<th>No</th>
												<th>Judul diagram</th>
												<th>Jenis</th>
												<th>Ruang kerja / Proyek</th>
												<th>Pembuat</th>
												<th>Diperbarui</th>
												<th className="text-right">Aksi</th>
											</tr>
										)}
									</thead>
									<tbody>
										{loading ? (
											Array.from({ length: 5 }).map((_, index) => (
												<tr key={index} data-testid="admin-list-skeleton">
													<td colSpan={7}>
														<div className="grid gap-3 px-6 py-4">
															<Skeleton width="30%" height={12} />
															<Skeleton width="90%" height={12} />
														</div>
													</td>
												</tr>
											))
										) : list.length === 0 ? (
											<tr>
												<td colSpan={7}>
													<EmptyState
														title="Tidak ada data"
														description="Belum ada data untuk bagian ini atau tidak cocok dengan pencarian dan filter."
														data-testid="admin-empty-state"
													/>
												</td>
											</tr>
										) : (
											list.map((item, index) => (
												<tr key={item.id} data-testid={`admin-row-${activeTab}-${item.id}`}>
													<td className="app-meta">{page * limit + index + 1}</td>

													{activeTab === 'users' && (
														<>
															<td className="app-admin-cell-wrap"><div className="app-panel-title">{displayName(item)}</div></td>
															<td className="app-meta app-admin-cell-wrap">{item.full_name || '-'}</td>
															<td className="app-meta app-admin-cell-wrap">{item.email || '-'}</td>
															<td><span className="status-pill">{item.role === 'admin' ? 'Admin' : 'Pengguna'}</span></td>
															<td className="app-meta">{formatDate(item.created_at)}</td>
															<td>
																<div className="app-admin-actions">
																	<Button
																		variant="outline"
																		size="sm"
																		className="app-table-action"
																		disabled={item.id === selfId}
																		title={item.id === selfId ? 'Tidak dapat mengubah peran akun sendiri.' : undefined}
																		aria-label={item.id === selfId ? 'Tidak dapat mengubah peran akun sendiri.' : `Ubah peran ${displayName(item)}`}
																		onClick={() => askRoleChange(item)}
																		data-testid={`admin-role-button-${item.id}`}
																	>
																		{item.role === 'admin' ? 'Hapus admin' : 'Jadikan admin'}
																	</Button>
																	<Button
																		variant="danger"
																		size="sm"
																		className="app-table-action"
																		disabled={item.id === selfId}
																		title={item.id === selfId ? 'Tidak dapat menghapus akun sendiri.' : undefined}
																		aria-label={item.id === selfId ? 'Tidak dapat menghapus akun sendiri.' : `Hapus ${displayName(item)}`}
																		onClick={() => setConfirmDelete({ type: 'user', id: item.id, name: displayName(item) })}
																		data-testid={`admin-delete-button-${item.id}`}
																	>
																		Hapus
																	</Button>
																</div>
															</td>
														</>
													)}

													{activeTab === 'workspaces' && (
														<>
															<td className="app-admin-cell-wrap"><div className="app-panel-title">{item.name || '-'}</div></td>
															<td className="app-meta app-admin-cell-wrap">{item.description || '-'}</td>
															<td className="app-meta app-admin-cell-wrap">{ownerName(item)}</td>
															<td className="app-meta app-admin-cell-wrap">{item.owner_email || '-'}</td>
															<td className="app-meta">{formatDate(item.created_at)}</td>
															<td>
																<div className="app-admin-actions">
																	<Button
																		variant="danger"
																		size="sm"
																		className="app-table-action"
																		onClick={() => setConfirmDelete({ type: 'workspace', id: item.id, name: item.name || 'Tanpa nama' })}
																		data-testid={`admin-delete-button-${item.id}`}
																	>
																		Hapus
																	</Button>
																</div>
															</td>
														</>
													)}

													{activeTab === 'diagrams' && (
														<>
															<td className="app-admin-cell-wrap"><div className="app-panel-title">{item.title || '-'}</div></td>
															<td><span className="status-pill">{TYPE_LABELS[item.diagram_type] || item.diagram_type || '-'}</span></td>
															<td className="app-meta app-admin-cell-wrap">
																<span className="app-admin-split">
																	<span>{item.workspace_name || 'Tanpa ruang kerja'}</span>
																	{item.project_name ? <span className="opacity-60">{item.project_name}</span> : null}
																</span>
															</td>
															<td className="app-meta app-admin-cell-wrap">{item.creator_name || 'Tanpa nama'}</td>
															<td className="app-meta">{formatDate(item.updated_at)}</td>
															<td>
																<div className="app-admin-actions">
																	<Button
																		variant="ghost"
																		size="sm"
																		className="app-table-action"
																		href={`/editor/${item.id}`}
																		data-testid={`admin-view-button-${item.id}`}
																	>
																		Lihat
																	</Button>
																	<Button
																		variant="danger"
																		size="sm"
																		className="app-table-action"
																		onClick={() => setConfirmDelete({ type: 'document', id: item.id, name: item.title || 'Tanpa nama' })}
																		data-testid={`admin-delete-button-${item.id}`}
																	>
																		Hapus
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

							<div className="app-admin-pagination" data-testid="admin-pagination">
								<Select
									label="Jumlah data per halaman"
									value={String(limit)}
									onChange={(value) => { setLimit(Number(value)); setPage(0); }}
									options={[
										{ value: '10', label: '10 per halaman' },
										{ value: '20', label: '20 per halaman' },
										{ value: '50', label: '50 per halaman' }
									]}
									testId="admin-limit"
								/>
								<span className="app-meta" data-testid="admin-pagination-info">
									Halaman {page + 1} dari {totalPages} · {total} data
								</span>
								<Button variant="secondary" size="sm" disabled={page === 0} onClick={() => setPage((value) => value - 1)} data-testid="admin-prev-page">Sebelumnya</Button>
								<Button variant="secondary" size="sm" disabled={page + 1 >= totalPages} onClick={() => setPage((value) => value + 1)} data-testid="admin-next-page">Berikutnya</Button>
							</div>
						</section>
					)}
				</div>
			</main>

			<Modal open={!!confirmRole} onClose={() => setConfirmRole(null)} title="Konfirmasi perubahan peran" data-testid="admin-role-dialog">
				<div className="p-6">
					<p className="app-page-description mb-6">
						Ubah peran <span className="app-panel-title">{confirmRole?.name}</span> menjadi{' '}
						<span className="app-panel-title">{confirmRole?.targetRole === 'admin' ? 'Admin' : 'Pengguna'}</span>?
					</p>
					<div className="flex justify-end gap-3">
						<Button variant="ghost" onClick={() => setConfirmRole(null)} disabled={isProcessing} data-testid="admin-role-cancel">Batal</Button>
						<Button variant="accent" onClick={executeRoleChange} disabled={isProcessing} data-testid="admin-role-confirm">
							{isProcessing ? 'Memproses...' : 'Ya, ubah peran'}
						</Button>
					</div>
				</div>
			</Modal>

			<Modal open={!!confirmDelete} onClose={() => setConfirmDelete(null)} title="Konfirmasi hapus data" data-testid="admin-delete-dialog">
				<div className="p-6">
					<p className="app-page-description mb-6">
						Apakah Anda yakin ingin menghapus {confirmDelete?.type === 'user' ? 'pengguna' : confirmDelete?.type === 'workspace' ? 'ruang kerja' : 'diagram'}{' '}
						<span className="app-panel-title">{confirmDelete?.name}</span>? Tindakan ini permanen dan menghapus data terkait.
					</p>
					<div className="flex justify-end gap-3">
						<Button variant="ghost" onClick={() => setConfirmDelete(null)} disabled={isProcessing} data-testid="admin-delete-cancel">Batal</Button>
						<Button variant="danger" onClick={executeDeletion} disabled={isProcessing} data-testid="admin-delete-confirm">
							{isProcessing ? 'Menghapus...' : 'Ya, hapus data'}
						</Button>
					</div>
				</div>
			</Modal>
		</div>
	);
}
