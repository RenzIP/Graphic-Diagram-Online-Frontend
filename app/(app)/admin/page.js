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
const RECENT_LIMIT = 5;

const STATUS_LABELS = {
	active: 'Aktif',
	suspended: 'Ditangguhkan',
	inactive: 'Nonaktif',
	pending: 'Menunggu'
};

const DELETE_IMPACT = {
	user: 'Akun, keanggotaan ruang kerja, dan penautan pembuat konten akan dibersihkan. Ruang kerja milik pengguna ikut dihapus bila tidak memiliki anggota lain.',
	workspace: 'Seluruh proyek, diagram, riwayat versi, dan keanggotaan di dalam ruang kerja ini ikut terhapus.',
	document: 'Diagram beserta seluruh riwayat versinya akan terhapus.'
};

const BULK_LABELS = {
	user: 'pengguna',
	workspace: 'ruang kerja',
	document: 'diagram'
};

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

function formatClock(date) {
	if (!date) return null;
	return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

function formatLastLogin(dateStr) {
	if (!dateStr) return 'Belum pernah';
	return formatDate(dateStr);
}

function statusLabel(status) {
	if (!status) return '-';
	return STATUS_LABELS[String(status).toLowerCase()] || status;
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

const CSV_PAGE_SIZE = 100;
const CSV_MAX_ROWS = 10000;
const PAGE_LIMITS = [10, 20, 50, 100];

function listRequest(tab, params) {
	if (tab === 'users') return adminApi.listUsers(params);
	if (tab === 'workspaces') return adminApi.listWorkspaces(params);
	return adminApi.listDocuments(params);
}

function normalizeList(response) {
	const rows = Array.isArray(response) ? response : (response?.data ?? []);
	const total = Array.isArray(response) ? rows.length : Number(response?.total ?? rows.length);
	return { rows, total: Number.isFinite(total) ? total : rows.length };
}

function csvDate(dateStr) {
	if (!dateStr) return '';
	const date = new Date(dateStr);
	if (Number.isNaN(date.getTime())) return '';
	return date.toISOString();
}

function csvCell(value) {
	let text = value === null || value === undefined ? '' : String(value);
	// Cegah formula injection saat berkas dibuka di Excel/Sheets.
	if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
	return `"${text.replace(/"/g, '""')}"`;
}

function buildCsvRows(tab, rows) {
	if (tab === 'users') {
		return [
			['No', 'ID', 'Username', 'Nama lengkap', 'Email', 'Peran', 'Status', 'Terakhir masuk', 'Tanggal daftar'],
			...rows.map((item, index) => [
				index + 1,
				item.id,
				item.username,
				item.full_name,
				item.email,
				item.role === 'admin' ? 'Admin' : 'Pengguna',
				statusLabel(item.status),
				csvDate(item.last_login),
				csvDate(item.created_at)
			])
		];
	}
	if (tab === 'workspaces') {
		return [
			['No', 'ID', 'Nama', 'Slug', 'Deskripsi', 'Pemilik', 'Email pemilik', 'Dibuat'],
			...rows.map((item, index) => [
				index + 1,
				item.id,
				item.name,
				item.slug,
				item.description,
				ownerName(item),
				item.owner_email,
				csvDate(item.created_at)
			])
		];
	}
	return [
		['No', 'ID', 'Judul', 'Jenis', 'Ruang kerja', 'Proyek', 'Pembuat', 'Dibuat', 'Diperbarui'],
		...rows.map((item, index) => [
			index + 1,
			item.id,
			item.title,
			TYPE_LABELS[item.diagram_type] || item.diagram_type,
			item.workspace_name,
			item.project_name,
			item.creator_name,
			csvDate(item.created_at),
			csvDate(item.updated_at)
		])
	];
}

function dateStamp() {
	const now = new Date();
	const pad = (value) => String(value).padStart(2, '0');
	return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function downloadCsvFile(filename, rows) {
	const content = `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
	const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
	const url = URL.createObjectURL(blob);
	const anchor = document.createElement('a');
	anchor.href = url;
	anchor.download = filename;
	document.body.appendChild(anchor);
	anchor.click();
	anchor.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copyText(text) {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		return false;
	}
}

export default function AdminPage() {
	const auth = useStore(useMemo(() => authStore, []));
	const user = auth?.user;
	const authLoading = auth?.isLoading !== false;
	const router = useRouter();
	const tabRefs = useRef({});
	const searchRef = useRef(null);

	const [activeTab, setActiveTab] = useState('overview');
	const [loading, setLoading] = useState(true);
	const [reloadToken, setReloadToken] = useState(0);
	const [loadError, setLoadError] = useState(null);
	const [loadErrorStatus, setLoadErrorStatus] = useState(null);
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
	const [confirmBulk, setConfirmBulk] = useState(null);
	const [relatedUser, setRelatedUser] = useState(null);
	const [selected, setSelected] = useState(() => new Set());
	const [isProcessing, setIsProcessing] = useState(false);
	const [isExporting, setIsExporting] = useState(false);
	const [recent, setRecent] = useState({ users: [], documents: [], loading: false, error: null });
	const [lastUpdated, setLastUpdated] = useState(null);
	const [urlReady, setUrlReady] = useState(false);

	useEffect(() => {
		if (!authLoading && !user) {
			router.replace('/login?redirect=%2Fadmin');
			return;
		}
		if (user && user.role !== 'admin') router.replace('/dashboard');
	}, [authLoading, user, router]);

	// Pulihkan tampilan dari URL agar tautan admin bisa di-bookmark dan dibagikan.
	useEffect(() => {
		if (typeof window === 'undefined') return;
		const params = new URLSearchParams(window.location.search);
		const requested = params.get('tab');
		const tab = requested && TABS.some((item) => item.id === requested) ? requested : 'overview';
		if (tab !== 'overview') setActiveTab(tab);

		const query = (params.get('q') || '').trim();
		if (query) {
			setSearchInput(query);
			setSearchQuery(query);
		}

		const role = params.get('role');
		if (role === 'admin' || role === 'user') setRoleFilter(role);

		const type = params.get('type');
		if (TYPE_OPTIONS.some((option) => option.value && option.value === type)) setTypeFilter(type);

		const sortParam = params.get('sort');
		if (sortParam && SORT_OPTIONS[tab]?.some((option) => option.value === sortParam)) setSort(sortParam);
		else if (tab !== 'overview') setSort(DEFAULT_SORT[tab]);

		const orderParam = params.get('order');
		if (orderParam === 'asc' || orderParam === 'desc') setOrder(orderParam);

		const pageParam = Number.parseInt(params.get('page') || '', 10);
		if (Number.isInteger(pageParam) && pageParam >= 0) setPage(pageParam);

		const limitParam = Number.parseInt(params.get('limit') || '', 10);
		if (PAGE_LIMITS.includes(limitParam)) setLimit(limitParam);

		setUrlReady(true);
	}, []);

	// Tulis state aktif ke URL supaya refresh, bookmark, dan tombol back tetap konsisten.
	useEffect(() => {
		if (!urlReady || typeof window === 'undefined') return;
		const url = new URL(window.location.pathname + window.location.search, window.location.origin);
		if (activeTab === 'overview') {
			['tab', 'q', 'role', 'type', 'sort', 'order', 'page', 'limit'].forEach((key) => url.searchParams.delete(key));
		} else {
			url.searchParams.set('tab', activeTab);
			if (searchQuery) url.searchParams.set('q', searchQuery);
			else url.searchParams.delete('q');
			if (activeTab === 'users' && roleFilter) url.searchParams.set('role', roleFilter);
			else url.searchParams.delete('role');
			if (activeTab === 'diagrams' && typeFilter) url.searchParams.set('type', typeFilter);
			else url.searchParams.delete('type');
			if (sort && sort !== DEFAULT_SORT[activeTab]) url.searchParams.set('sort', sort);
			else url.searchParams.delete('sort');
			if (order !== 'desc') url.searchParams.set('order', order);
			else url.searchParams.delete('order');
			if (page > 0) url.searchParams.set('page', String(page));
			else url.searchParams.delete('page');
			if (limit !== 20) url.searchParams.set('limit', String(limit));
			else url.searchParams.delete('limit');
		}
		const next = `${url.pathname}${url.search}`;
		const current = `${window.location.pathname}${window.location.search}`;
		if (next !== current) window.history.replaceState(window.history.state, '', next);
	}, [urlReady, activeTab, searchQuery, roleFilter, typeFilter, sort, order, page, limit]);

	useEffect(() => {
		const timer = setTimeout(() => setSearchQuery(searchInput.trim()), 300);
		return () => clearTimeout(timer);
	}, [searchInput]);

	// Pintasan "/" untuk fokus ke pencarian dan Esc untuk mengosongkannya.
	useEffect(() => {
		function onKeyDown(event) {
			const target = event.target;
			const tagName = target?.tagName;
			const isTyping = tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT' || target?.isContentEditable;
			if (event.key === '/' && !isTyping) {
				event.preventDefault();
				searchRef.current?.focus();
				searchRef.current?.select();
				return;
			}
			if (event.key === 'Escape' && target === searchRef.current && searchInput) {
				setSearchInput('');
				setSearchQuery('');
				setPage(0);
			}
		}
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	}, [searchInput]);

	// Pilihan baris hanya berlaku untuk tampilan yang sedang terlihat.
	useEffect(() => {
		setSelected(new Set());
	}, [activeTab, page, limit, searchQuery, roleFilter, typeFilter, sort, order]);

	function selectTab(id) {
		setActiveTab(id);
		setSearchInput('');
		setSearchQuery('');
		setRoleFilter('');
		setTypeFilter('');
		setSort(DEFAULT_SORT[id]);
		setOrder('desc');
		setPage(0);
		setTotal(0);
		setLoadError(null);
		setLoadErrorStatus(null);
		setActionError(null);
		if (typeof window !== 'undefined') {
			const url = new URL(window.location.pathname + window.location.search, window.location.origin);
			if (id === 'overview') url.searchParams.delete('tab');
			else url.searchParams.set('tab', id);
			window.history.replaceState(window.history.state, '', url);
			window.dispatchEvent(new Event('gradiol:admin-tab'));
		}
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
		setLoadErrorStatus(null);

		const params = buildParams();
		let request;
		if (activeTab === 'overview') request = adminApi.getOverview();
		else if (activeTab === 'users') request = adminApi.listUsers(params);
		else if (activeTab === 'workspaces') request = adminApi.listWorkspaces(params);
		else request = adminApi.listDocuments(params);

		request
			.then((response) => {
				if (cancelled) return;
				setLastUpdated(new Date());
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
				if (!cancelled) {
					setLoadError(errorMessage(error, 'Data tidak dapat dimuat.'));
					setLoadErrorStatus(error?.status ?? null);
				}
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});

		return () => { cancelled = true; };
	}, [activeTab, buildParams, reloadToken, user]);

	useEffect(() => {
		if (!user || user.role !== 'admin' || activeTab !== 'overview') return undefined;
		let cancelled = false;
		setRecent((current) => ({ ...current, loading: true, error: null }));

		const recentParams = { limit: String(RECENT_LIMIT), offset: '0', sort: 'created_at', order: 'desc' };
		Promise.all([
			adminApi.listUsers(recentParams),
			adminApi.listDocuments(recentParams)
		])
			.then(([usersResponse, documentsResponse]) => {
				if (cancelled) return;
				const users = Array.isArray(usersResponse) ? usersResponse : (usersResponse?.data ?? []);
				const documents = Array.isArray(documentsResponse) ? documentsResponse : (documentsResponse?.data ?? []);
				setRecent({ users, documents, loading: false, error: null });
			})
			.catch((error) => {
				if (cancelled) return;
				setRecent({ users: [], documents: [], loading: false, error: errorMessage(error, 'Aktivitas terbaru tidak dapat dimuat.') });
			});

		return () => { cancelled = true; };
	}, [activeTab, reloadToken, user]);

	function clearFilters() {
		setSearchInput('');
		setSearchQuery('');
		setRoleFilter('');
		setTypeFilter('');
		setPage(0);
	}

	function retryLoad() {
		setLoadError(null);
		setLoadErrorStatus(null);
		setReloadToken((value) => value + 1);
	}

	async function exportCsv() {
		if (activeTab === 'overview' || isExporting) return;
		setIsExporting(true);
		setActionError(null);
		try {
			const filters = { sort, order };
			if (searchQuery) filters.q = searchQuery;
			if (activeTab === 'users' && roleFilter) filters.role = roleFilter;
			if (activeTab === 'diagrams' && typeFilter) filters.type = typeFilter;

			let offset = 0;
			let rows = [];
			let totalCount = 0;
			const maxBatches = Math.ceil(CSV_MAX_ROWS / CSV_PAGE_SIZE);
			for (let batch = 0; batch < maxBatches; batch += 1) {
				const response = await listRequest(activeTab, {
					...filters,
					limit: String(CSV_PAGE_SIZE),
					offset: String(offset)
				});
				const normalized = normalizeList(response);
				totalCount = normalized.total;
				rows = rows.concat(normalized.rows);
				if (normalized.rows.length < CSV_PAGE_SIZE || rows.length >= totalCount || rows.length >= CSV_MAX_ROWS) break;
				offset += CSV_PAGE_SIZE;
			}

			if (rows.length === 0) {
				notify('Tidak ada data untuk diekspor.', 'error');
				return;
			}

			const exported = rows.slice(0, CSV_MAX_ROWS);
			downloadCsvFile(`gradiol-${activeTab}-${dateStamp()}.csv`, buildCsvRows(activeTab, exported));
			notify(
				exported.length < totalCount
					? `${exported.length} dari ${totalCount} data diekspor (batas ${CSV_MAX_ROWS}).`
					: `${exported.length} data diekspor ke CSV.`,
				'success'
			);
		} catch (error) {
			const message = errorMessage(error, 'Data gagal diekspor.');
			setActionError(message);
			notify(message, 'error');
		} finally {
			setIsExporting(false);
		}
	}

	function openRelated(tab, query) {
		const term = (query || '').trim();
		setRelatedUser(null);
		selectTab(tab);
		setSearchInput(term);
		setSearchQuery(term);
		setPage(0);
	}

	async function copyRelatedId() {
		if (!relatedUser?.id) return;
		const copied = await copyText(relatedUser.id);
		notify(copied ? 'ID pengguna disalin.' : 'ID tidak dapat disalin.', copied ? 'success' : 'error');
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
			setSelected((current) => {
				if (!current.has(id)) return current;
				const next = new Set(current);
				next.delete(id);
				return next;
			});
			// Jika baris terakhir di halaman ini dihapus, mundur satu halaman
			// agar pengguna tidak melihat tabel kosong padahal data lain ada.
			if (list.length - 1 <= 0 && page > 0) setPage((value) => Math.max(0, value - 1));
			else setReloadToken((value) => value + 1);
		} catch (error) {
			const message = errorMessage(error, 'Data gagal dihapus.');
			setActionError(message);
			notify(message, 'error');
		} finally {
			setIsProcessing(false);
		}
	}

	function toggleRowSelection(id) {
		setSelected((current) => {
			const next = new Set(current);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	}

	function toggleSelectAll() {
		setSelected((current) => {
			const next = new Set(current);
			if (allSelected) selectableRows.forEach((item) => next.delete(item.id));
			else selectableRows.forEach((item) => next.add(item.id));
			return next;
		});
	}

	function askBulkDelete() {
		if (selectedItems.length === 0) return;
		setActionError(null);
		setConfirmBulk({
			type: bulkType,
			items: selectedItems.map((item) => ({
				id: item.id,
				name: bulkType === 'user' ? displayName(item) : bulkType === 'workspace' ? (item.name || 'Tanpa nama') : (item.title || 'Tanpa nama')
			}))
		});
	}

	async function executeBulkDelete() {
		if (!confirmBulk || isProcessing) return;
		const { type, items } = confirmBulk;
		const deletedIds = new Set();
		const failures = [];
		setIsProcessing(true);
		setActionError(null);

		for (const item of items) {
			try {
				if (type === 'user') await adminApi.deleteUser(item.id);
				else if (type === 'workspace') await adminApi.deleteWorkspace(item.id);
				else await adminApi.deleteDocument(item.id);
				deletedIds.add(item.id);
			} catch (error) {
				failures.push(`${item.name}: ${errorMessage(error, 'gagal dihapus')}`);
			}
		}

		if (deletedIds.size > 0) {
			if (type === 'user') setUsersList((rows) => rows.filter((row) => !deletedIds.has(row.id)));
			if (type === 'workspace') setWorkspacesList((rows) => rows.filter((row) => !deletedIds.has(row.id)));
			if (type === 'document') setDocumentsList((rows) => rows.filter((row) => !deletedIds.has(row.id)));
			setTotal((value) => Math.max(0, value - deletedIds.size));
			notify(`${deletedIds.size} ${BULK_LABELS[type]} berhasil dihapus.`, 'success');
		}

		setConfirmBulk(null);
		// Sisakan hanya baris yang gagal agar admin bisa mencoba lagi.
		setSelected(new Set(items.filter((item) => !deletedIds.has(item.id)).map((item) => item.id)));

		if (failures.length > 0) {
			const preview = failures.slice(0, 3).join(' · ');
			setActionError(`${failures.length} ${BULK_LABELS[type]} gagal dihapus. ${preview}${failures.length > 3 ? ' …' : ''}`);
			notify(`${failures.length} ${BULK_LABELS[type]} gagal dihapus.`, 'error');
		}

		if (deletedIds.size > 0) {
			if (list.length - deletedIds.size <= 0 && page > 0) setPage((value) => Math.max(0, value - 1));
			else setReloadToken((value) => value + 1);
		}
		setIsProcessing(false);
	}

	const list = activeTab === 'users' ? usersList : activeTab === 'workspaces' ? workspacesList : documentsList;
	const totalPages = Math.max(1, Math.ceil(total / limit));
	const isListTab = activeTab !== 'overview';
	const hasActiveFilters = Boolean(searchQuery || roleFilter || typeFilter);
	const selfId = user?.id;
	const bulkType = activeTab === 'users' ? 'user' : activeTab === 'workspaces' ? 'workspace' : 'document';
	const bulkLabel = BULK_LABELS[bulkType];
	const selectableRows = activeTab === 'users' ? list.filter((item) => item.id !== selfId) : list;
	const selectedItems = list.filter((item) => selected.has(item.id));
	const allSelected = selectableRows.length > 0 && selectableRows.every((item) => selected.has(item.id));
	const someSelected = selectableRows.some((item) => selected.has(item.id));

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
									ref={searchRef}
									placeholder={`Cari ${SEARCH_LABELS[activeTab]}`}
									value={searchInput}
									onChange={(event) => { setSearchInput(event.target.value); setPage(0); }}
									aria-label={`Cari ${SEARCH_LABELS[activeTab]}`}
									title="Tekan / untuk fokus ke pencarian"
									className="field-sm w-full pl-11"
									data-testid="admin-search"
								/>
							</div>
						)}
						{lastUpdated ? (
							<span className="app-meta" data-testid="admin-last-updated">Diperbarui {formatClock(lastUpdated)}</span>
						) : null}
						{isListTab && (
							<Button
								variant="secondary"
								size="sm"
								onClick={exportCsv}
								disabled={loading || isExporting}
								aria-label="Ekspor daftar yang sedang tampil ke CSV"
								data-testid="admin-export-csv"
							>
								{isExporting ? 'Menyiapkan...' : 'Ekspor CSV'}
							</Button>
						)}
						<Button
							variant="ghost"
							size="sm"
							onClick={retryLoad}
							disabled={loading}
							aria-label="Muat ulang data admin"
							data-testid="admin-refresh"
						>
							{loading ? 'Memuat...' : 'Muat ulang'}
						</Button>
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
							<span>{actionError}</span>
							<Button variant="ghost" size="sm" onClick={() => setActionError(null)} aria-label="Tutup pesan galat">Tutup</Button>
						</div>
					)}

					{loadError && (
						<div className="web-empty-state" role="alert" data-testid="admin-load-error">
							<h3 className="web-empty-title">Gagal memuat data</h3>
							<p className="web-card-description">{loadError}</p>
							<div className="web-empty-actions">
								{loadErrorStatus === 403 ? (
									<Button variant="accent" href="/dashboard" data-testid="admin-back-dashboard">Kembali ke dashboard</Button>
								) : (
									<Button variant="accent" onClick={retryLoad} data-testid="admin-retry">Coba lagi</Button>
								)}
							</div>
						</div>
					)}

					{!loadError && activeTab === 'overview' && (
						<>
							<section className="stat-strip" data-testid="admin-overview" aria-busy={loading}>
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
										<button type="button" className="metric-card is-action" onClick={() => selectTab('users')} data-testid="admin-metric-users-card">
											<span className="metric-label">Total pengguna</span>
											<span className="metric-value" data-testid="admin-metric-users">{overview.users ?? 0}</span>
											<span className="metric-detail">Buka daftar pengguna</span>
										</button>
										<button type="button" className="metric-card is-action" onClick={() => selectTab('workspaces')} data-testid="admin-metric-workspaces-card">
											<span className="metric-label">Total ruang kerja</span>
											<span className="metric-value" data-testid="admin-metric-workspaces">{overview.workspaces ?? 0}</span>
											<span className="metric-detail">Buka daftar ruang kerja</span>
										</button>
										<div className="metric-card">
											<div className="metric-label">Total proyek</div>
											<div className="metric-value" data-testid="admin-metric-projects">{overview.projects ?? 0}</div>
											<div className="metric-detail">Direktori dalam ruang kerja</div>
										</div>
										<button type="button" className="metric-card is-action" onClick={() => selectTab('diagrams')} data-testid="admin-metric-documents-card">
											<span className="metric-label">Total diagram</span>
											<span className="metric-value" data-testid="admin-metric-documents">{overview.documents ?? 0}</span>
											<span className="metric-detail">Buka daftar diagram</span>
										</button>
									</>
								)}
							</section>

							<section className="app-admin-recent" data-testid="admin-recent" aria-busy={recent.loading}>
								<article className="app-admin-recent-card">
									<header className="app-admin-recent-head">
										<div>
											<h2 className="app-panel-title">Pendaftar terbaru</h2>
											<p className="app-meta">{RECENT_LIMIT} akun yang paling baru bergabung.</p>
										</div>
										<Button variant="ghost" size="sm" onClick={() => selectTab('users')} data-testid="admin-recent-users-all">Lihat semua</Button>
									</header>
									{recent.loading ? (
										<div className="app-admin-recent-list">
											{Array.from({ length: 3 }).map((_, index) => (
												<div className="app-admin-recent-item" key={index} data-testid="admin-recent-skeleton">
													<Skeleton width="45%" height={12} />
													<Skeleton width="25%" height={10} />
												</div>
											))}
										</div>
									) : recent.users.length === 0 ? (
										<p className="app-meta">Belum ada pengguna terdaftar.</p>
									) : (
										<ul className="app-admin-recent-list">
											{recent.users.map((item) => (
												<li className="app-admin-recent-item" key={item.id}>
													<span className="app-admin-recent-main">
														<span className="app-panel-title">{displayName(item)}</span>
														<span className="app-meta">{item.email || 'Tanpa email'}</span>
													</span>
													<span className="app-meta">{formatDate(item.created_at)}</span>
												</li>
											))}
										</ul>
									)}
								</article>

								<article className="app-admin-recent-card">
									<header className="app-admin-recent-head">
										<div>
											<h2 className="app-panel-title">Diagram terbaru</h2>
											<p className="app-meta">{RECENT_LIMIT} diagram yang terakhir dibuat.</p>
										</div>
										<Button variant="ghost" size="sm" onClick={() => selectTab('diagrams')} data-testid="admin-recent-diagrams-all">Lihat semua</Button>
									</header>
									{recent.loading ? (
										<div className="app-admin-recent-list">
											{Array.from({ length: 3 }).map((_, index) => (
												<div className="app-admin-recent-item" key={index} data-testid="admin-recent-skeleton">
													<Skeleton width="50%" height={12} />
													<Skeleton width="30%" height={10} />
												</div>
											))}
										</div>
									) : recent.documents.length === 0 ? (
										<p className="app-meta">Belum ada diagram dibuat.</p>
									) : (
										<ul className="app-admin-recent-list">
											{recent.documents.map((item) => (
												<li className="app-admin-recent-item" key={item.id}>
													<span className="app-admin-recent-main">
														<span className="app-panel-title">{item.title || 'Tanpa judul'}</span>
														<span className="app-meta">
															{item.workspace_name || 'Tanpa ruang kerja'} · {TYPE_LABELS[item.diagram_type] || item.diagram_type || '-'}
														</span>
													</span>
													<span className="app-meta">{formatDate(item.created_at)}</span>
												</li>
											))}
										</ul>
									)}
								</article>
								{recent.error ? <p className="app-meta" role="status">{recent.error}</p> : null}
							</section>
						</>
					)}

					{!loadError && isListTab && (
						<section className="data-table" aria-busy={loading}>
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

							{selectedItems.length > 0 && (
								<div className="app-admin-bulk" role="region" aria-label="Aksi massal" aria-live="polite" data-testid="admin-bulk-bar">
									<span className="app-meta"><strong>{selectedItems.length}</strong> {bulkLabel} dipilih</span>
									<div className="app-admin-actions">
										<Button variant="danger" size="sm" onClick={askBulkDelete} disabled={isProcessing} data-testid="admin-bulk-delete">
											Hapus terpilih
										</Button>
										<Button variant="ghost" size="sm" onClick={() => setSelected(new Set())} disabled={isProcessing} data-testid="admin-bulk-clear">
											Batal pilih
										</Button>
									</div>
								</div>
							)}

							<div className="overflow-x-auto">
								<table>
									<caption className="sr-only">
										{activeTab === 'users' ? 'Daftar pengguna' : activeTab === 'workspaces' ? 'Daftar ruang kerja' : 'Daftar diagram'}
									</caption>
									<thead>
										{activeTab === 'users' && (
											<tr>
												<th className="app-admin-select-cell">
													<input
														type="checkbox"
														checked={allSelected}
														ref={(element) => { if (element) element.indeterminate = someSelected && !allSelected; }}
														onChange={toggleSelectAll}
														disabled={selectableRows.length === 0}
														aria-label="Pilih semua baris di halaman ini"
														data-testid="admin-select-all"
													/>
												</th>
												<th>No</th>
												<th>Nama pengguna</th>
												<th>Nama lengkap</th>
												<th>Email</th>
												<th>Peran</th>
												<th>Status</th>
												<th>Terakhir masuk</th>
												<th>Tanggal daftar</th>
												<th className="text-right">Aksi</th>
											</tr>
										)}
										{activeTab === 'workspaces' && (
											<tr>
												<th className="app-admin-select-cell">
													<input
														type="checkbox"
														checked={allSelected}
														ref={(element) => { if (element) element.indeterminate = someSelected && !allSelected; }}
														onChange={toggleSelectAll}
														disabled={selectableRows.length === 0}
														aria-label="Pilih semua baris di halaman ini"
														data-testid="admin-select-all"
													/>
												</th>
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
												<th className="app-admin-select-cell">
													<input
														type="checkbox"
														checked={allSelected}
														ref={(element) => { if (element) element.indeterminate = someSelected && !allSelected; }}
														onChange={toggleSelectAll}
														disabled={selectableRows.length === 0}
														aria-label="Pilih semua baris di halaman ini"
														data-testid="admin-select-all"
													/>
												</th>
												<th>No</th>
												<th>Judul diagram</th>
												<th>Jenis</th>
												<th>Ruang kerja / Proyek</th>
												<th>Pembuat</th>
												<th>Dibuat</th>
												<th>Diperbarui</th>
												<th className="text-right">Aksi</th>
											</tr>
										)}
									</thead>
									<tbody>
										{loading ? (
											Array.from({ length: 5 }).map((_, index) => (
												<tr key={index} data-testid="admin-list-skeleton">
													<td colSpan={activeTab === 'users' ? 10 : activeTab === 'diagrams' ? 9 : 8}>
														<div className="grid gap-3 px-6 py-4">
															<Skeleton width="30%" height={12} />
															<Skeleton width="90%" height={12} />
														</div>
													</td>
												</tr>
											))
										) : list.length === 0 ? (
											<tr>
												<td colSpan={activeTab === 'users' ? 9 : activeTab === 'diagrams' ? 8 : 7}>
													<EmptyState
														title={hasActiveFilters ? 'Tidak ada hasil' : 'Tidak ada data'}
														description={hasActiveFilters
															? 'Tidak ada data yang cocok dengan pencarian atau filter yang aktif.'
															: 'Belum ada data untuk bagian ini.'}
														actions={hasActiveFilters ? (
															<Button variant="secondary" size="sm" onClick={clearFilters} data-testid="admin-clear-filters">
																Hapus pencarian &amp; filter
															</Button>
														) : undefined}
														data-testid="admin-empty-state"
													/>
												</td>
											</tr>
										) : (
											list.map((item, index) => (
												<tr key={item.id} data-testid={`admin-row-${activeTab}-${item.id}`}>
													<td className="app-admin-select-cell">
														<input
															type="checkbox"
															checked={selected.has(item.id)}
															onChange={() => toggleRowSelection(item.id)}
															disabled={activeTab === 'users' && item.id === selfId}
															aria-label={activeTab === 'users' && item.id === selfId
																? 'Akun sendiri tidak dapat dipilih untuk dihapus'
																: `Pilih ${activeTab === 'users' ? displayName(item) : activeTab === 'workspaces' ? (item.name || 'ruang kerja') : (item.title || 'diagram')}`}
															data-testid={`admin-select-${item.id}`}
														/>
													</td>
													<td className="app-meta">{page * limit + index + 1}</td>

													{activeTab === 'users' && (
														<>
															<td className="app-admin-cell-wrap">
																<button
																	type="button"
																	className="app-panel-title app-admin-link"
																	onClick={() => setRelatedUser(item)}
																	title="Lihat data terkait pengguna ini"
																	aria-label={`Lihat data terkait ${displayName(item)}`}
																	data-testid={`admin-related-button-${item.id}`}
																>
																	{displayName(item)}
																</button>
															</td>
															<td className="app-meta app-admin-cell-wrap">{item.full_name || '-'}</td>
															<td className="app-meta app-admin-cell-wrap">{item.email || '-'}</td>
															<td><span className="status-pill">{item.role === 'admin' ? 'Admin' : 'Pengguna'}</span></td>
															<td><span className="status-pill">{statusLabel(item.status)}</span></td>
															<td className="app-meta">{formatLastLogin(item.last_login)}</td>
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
															<td className="app-admin-cell-wrap">
																<div className="app-panel-title">{item.name || '-'}</div>
																{item.slug ? <div className="app-meta opacity-60">{item.slug}</div> : null}
															</td>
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
															<td className="app-meta">{formatDate(item.created_at)}</td>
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

			<Modal open={!!confirmBulk} onClose={() => setConfirmBulk(null)} title="Konfirmasi hapus data terpilih" data-testid="admin-bulk-dialog">
				<div className="p-6">
					<p className="app-page-description mb-4">
						Hapus <span className="app-panel-title">{confirmBulk?.items.length ?? 0}</span>{' '}
						{BULK_LABELS[confirmBulk?.type] || 'data'} terpilih? Tindakan ini permanen.
					</p>
					{confirmBulk?.items?.length ? (
						<ul className="app-admin-bulk-list">
							{confirmBulk.items.slice(0, 5).map((item) => (
								<li key={item.id}>{item.name}</li>
							))}
							{confirmBulk.items.length > 5 ? <li>… dan {confirmBulk.items.length - 5} lainnya</li> : null}
						</ul>
					) : null}
					<p className="app-meta mb-6" data-testid="admin-bulk-impact">{DELETE_IMPACT[confirmBulk?.type]}</p>
					<div className="flex justify-end gap-3">
						<Button variant="ghost" onClick={() => setConfirmBulk(null)} disabled={isProcessing} data-testid="admin-bulk-cancel">Batal</Button>
						<Button variant="danger" onClick={executeBulkDelete} disabled={isProcessing} data-testid="admin-bulk-confirm">
							{isProcessing ? 'Menghapus...' : `Ya, hapus ${confirmBulk?.items.length ?? 0} data`}
						</Button>
					</div>
				</div>
			</Modal>

			<Modal open={!!relatedUser} onClose={() => setRelatedUser(null)} title="Data terkait pengguna" data-testid="admin-related-dialog">
				<div className="p-6">
					<p className="app-page-description mb-4">
						<span className="app-panel-title">{displayName(relatedUser)}</span>
						{' · '}
						{relatedUser?.email || 'Tanpa email'}
					</p>
					<dl className="app-admin-detail-grid">
						<div>
							<dt>Username</dt>
							<dd>{relatedUser?.username || '-'}</dd>
						</div>
						<div>
							<dt>Email</dt>
							<dd>{relatedUser?.email || '-'}</dd>
						</div>
						<div>
							<dt>Peran</dt>
							<dd>{relatedUser?.role === 'admin' ? 'Admin' : 'Pengguna'}</dd>
						</div>
						<div>
							<dt>Status</dt>
							<dd>{statusLabel(relatedUser?.status)}</dd>
						</div>
						<div>
							<dt>Terakhir masuk</dt>
							<dd>{formatLastLogin(relatedUser?.last_login)}</dd>
						</div>
						<div>
							<dt>Tanggal daftar</dt>
							<dd>{formatDate(relatedUser?.created_at)}</dd>
						</div>
						<div className="app-admin-detail-wide">
							<dt>ID pengguna</dt>
							<dd>{relatedUser?.id || '-'}</dd>
						</div>
					</dl>
					<div className="app-admin-related-actions">
						<Button
							variant="secondary"
							size="sm"
							onClick={() => openRelated('workspaces', relatedUser?.email || relatedUser?.username)}
							disabled={!relatedUser?.email && !relatedUser?.username}
							data-testid="admin-related-workspaces"
						>
							Ruang kerja miliknya
						</Button>
						<Button
							variant="secondary"
							size="sm"
							onClick={() => openRelated('diagrams', relatedUser?.username || relatedUser?.email)}
							disabled={!relatedUser?.email && !relatedUser?.username}
							data-testid="admin-related-diagrams"
						>
							Diagram buatannya
						</Button>
						<Button variant="ghost" size="sm" onClick={copyRelatedId} data-testid="admin-related-copy-id">
							Salin ID
						</Button>
					</div>
					<p className="app-meta mt-4">Daftar tujuan memakai pencarian server yang sudah ada. Tidak ada data yang diubah dari dialog ini.</p>
					<div className="mt-6 flex justify-end">
						<Button variant="ghost" onClick={() => setRelatedUser(null)} data-testid="admin-related-close">Tutup</Button>
					</div>
				</div>
			</Modal>

			<Modal open={!!confirmRole} onClose={() => setConfirmRole(null)} title="Konfirmasi perubahan peran" data-testid="admin-role-dialog">
				<div className="p-6">
					<p className="app-page-description mb-6">
						Ubah peran <span className="app-panel-title">{confirmRole?.name}</span> menjadi{' '}
						<span className="app-panel-title">{confirmRole?.targetRole === 'admin' ? 'Admin' : 'Pengguna'}</span>?
					</p>
					<p className="app-meta mb-6">
						Admin dapat mengelola seluruh pengguna, ruang kerja, dan diagram. Pastikan perubahan ini disengaja.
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
					<p className="app-meta mb-6" data-testid="admin-delete-impact">{DELETE_IMPACT[confirmDelete?.type]}</p>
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
