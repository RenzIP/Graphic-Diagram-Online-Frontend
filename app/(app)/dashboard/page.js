'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
	ArrowDownUp,
	Check,
	ChevronDown,
	FolderInput,
	Grid2X2,
	ImageOff,
	List,
	MoreHorizontal,
	Pin,
	Plus,
	Search,
	Star,
	Upload,
	X
} from 'lucide-react';
import { authStore } from '../../../lib/stores/auth.js';
import { preferencesStore } from '../../../lib/stores/preferences.js';
import { useStore } from '../../../hooks/useStore.js';
import AppSidebar from '../../../components/layout/AppSidebar.js';
import Button from '../../../components/ui/Button.js';
import Input from '../../../components/ui/Input.js';
import Modal from '../../../components/ui/Modal.js';
import { ConfirmDialog, Select, Skeleton, TemplateCard } from '../../../components/ui/WebPrimitives.js';
import CountUp from '../../../components/ui/CountUp.js';
import Greeting from '../../../components/ui/Greeting.js';
import Sparkline from '../../../components/ui/Sparkline.js';
import { DIAGRAM_TYPES } from '../../../lib/utils/constants.js';
import { DIAGRAM_TEMPLATES, getDocumentTemplate } from '../../../lib/utils/templates.js';
import { parseDSL } from '../../../lib/dsl/parser.js';
import { transformAST } from '../../../lib/dsl/transformer.js';
import { documentsApi } from '../../../lib/api/documents.js';
import { projectsApi } from '../../../lib/api/projects.js';
import { workspacesApi } from '../../../lib/api/workspaces.js';
import { renderDiagramThumbnail } from '../../../lib/web/diagramThumbnail.js';
import { formatRelativeTime } from '../../../lib/web/formatRelativeTime.js';
import { LANDING_TEMPLATES } from '../../../lib/web/landingData.js';
import { TEMPLATE_ICONS } from '../../../lib/web/templateIcons.js';
import {
	filterTemplateGallery,
	projectsForWorkspace,
	templateDiagramType,
	templateTypeOptions
} from '../../../lib/web/dashboardTemplates.js';
import {
	SORT_OPTIONS,
	deriveMetrics,
	filterDocuments,
	onboardingSteps,
	partitionFavorites,
	sortDocuments,
	typeLabel
} from '../../../lib/web/dashboard.js';
import { metricSparklines } from '../../../lib/web/microPolish.js';
import { cachedThumbnail, clearThumbnailCache, requestThumbnail } from '../../../lib/web/thumbnailQueue.js';
import { WEB_COPY } from '../../../lib/web/copy.js';

const copy = WEB_COPY.dashboard;
const TEMPLATE_KEYS = Object.keys(DIAGRAM_TEMPLATES).slice(0, 8);
const TEMPLATE_TYPE_OPTIONS = templateTypeOptions(LANDING_TEMPLATES);
const PAGE_SIZE = 12;

function localId() {
	return `local-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
}

function writeLocalDocument(id, state, title, type) {
	localStorage.setItem(`diagram-${id}`, JSON.stringify(state));
	localStorage.setItem(`diagram-${id}-title`, title);
	if (type) localStorage.setItem(`diagram-${id}-type`, type);
}

function parseImportedFile(text, filename) {
	if (filename.toLowerCase().endsWith('.json')) {
		const json = JSON.parse(text);
		const content = json.content ?? json;
		if (!Array.isArray(content.nodes) || !Array.isArray(content.edges)) throw new Error('Berkas tidak memuat node dan sambungan.');
		return { nodes: content.nodes, edges: content.edges, view: json.view ?? {} };
	}
	if (/\.(dsl|txt)$/i.test(filename)) {
		return { ...transformAST(parseDSL(text)), view: {} };
	}
	throw new Error('Format berkas tidak didukung. Pilih .json, .dsl, atau .txt.');
}

export default function DashboardPage() {
	const auth = useStore(authStore);
	const user = auth.user;
	const settings = useStore(preferencesStore);
	const searchRef = useRef(null);
	const importRef = useRef(null);

	const [searchQuery, setSearchQuery] = useState('');
	const [filterType, setFilterType] = useState('');
	const [filterWorkspace, setFilterWorkspace] = useState('');
	const [sortBy, setSortBy] = useState('updated');
	const [sortDirection, setSortDirection] = useState('desc');
	const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
	const [bannerDismissed, setBannerDismissed] = useState(false);
	const [selected, setSelected] = useState([]);
	const [thumbnails, setThumbnails] = useState({});
	const [thumbnailErrors, setThumbnailErrors] = useState({});
	const thumbnailObserverRef = useRef(null);

	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(false);
	const [documents, setDocuments] = useState([]);
	const [workspaces, setWorkspaces] = useState([]);
	const [projects, setProjects] = useState([]);

	const [showNewDiagram, setShowNewDiagram] = useState(false);
	const [showNewWorkspace, setShowNewWorkspace] = useState(false);
	const [showImport, setShowImport] = useState(false);
	const [showPalette, setShowPalette] = useState(false);
	const [paletteQuery, setPaletteQuery] = useState('');
	const [showMove, setShowMove] = useState(false);
	const [documentToDelete, setDocumentToDelete] = useState(null);
	const [documentToEdit, setDocumentToEdit] = useState(null);
	const [editTitle, setEditTitle] = useState('');
	const [busy, setBusy] = useState(false);

	const [newTitle, setNewTitle] = useState('');
	const [selectedType, setSelectedType] = useState(settings.defaultDiagramType || 'flowchart');
	const [selectedTemplate, setSelectedTemplate] = useState('');
	const [templateQuery, setTemplateQuery] = useState('');
	const [templateTypeFilter, setTemplateTypeFilter] = useState('');
	const [targetWorkspace, setTargetWorkspace] = useState('');
	const [targetProject, setTargetProject] = useState('');
	const [moveTarget, setMoveTarget] = useState('');
	const [newWorkspaceName, setNewWorkspaceName] = useState('');
	const [importError, setImportError] = useState('');

	const fetchData = useCallback(() => {
		const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
		if (auth.isLoading || !token || !user) {
			setLoading(false);
			setDocuments([]);
			setWorkspaces([]);
			setProjects([]);
			return;
		}
		setLoading(true);
		setError(false);
		Promise.all([documentsApi.recent(50), workspacesApi.list({ per_page: 50 })])
			.then(async ([recentRes, wsRes]) => {
				const docs = recentRes?.data ?? recentRes ?? [];
				const spaces = wsRes?.data ?? [];
				setDocuments(docs);
				setWorkspaces(spaces);
				setTargetWorkspace((current) => current || spaces[0]?.id || '');
				const projectLists = await Promise.all(spaces.map((ws) => projectsApi.listByWorkspace(ws.id, { per_page: 50 }).catch(() => ({ data: [] }))));
				setProjects(projectLists.flatMap((result) => result?.data ?? []));
			})
			.catch(() => {
				setError(true);
				setDocuments([]);
				setWorkspaces([]);
			})
			.finally(() => setLoading(false));
	}, [auth.isLoading, user]);

	useEffect(() => { fetchData(); }, [fetchData]);

	useEffect(() => {
		const params = new URLSearchParams(window.location.search);
		const template = params.get('template');
		if (template && DIAGRAM_TEMPLATES[template]) {
			const detail = LANDING_TEMPLATES.find((item) => item.key === template);
			setSelectedTemplate(template);
			setSelectedType(detail?.tipe ?? (DIAGRAM_TEMPLATES[template].nodes.some((node) => node.type === 'decision') ? 'flowchart' : settings.defaultDiagramType || 'flowchart'));
			setTemplateQuery('');
			setTemplateTypeFilter('');
			setShowNewDiagram(true);
		}
		if (params.get('workspace') === 'new' && localStorage.getItem('auth_token')) setShowNewWorkspace(true);
	}, [settings.defaultDiagramType]);

	useEffect(() => {
		const onKeyDown = (event) => {
			if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
				event.preventDefault();
				setShowPalette((value) => !value);
			}
			if (event.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
				event.preventDefault();
				searchRef.current?.focus();
			}
		};
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	}, []);

	const filtered = useMemo(() => filterDocuments(documents, { query: searchQuery, type: filterType, workspace: filterWorkspace }), [documents, searchQuery, filterType, filterWorkspace]);
	const sorted = useMemo(() => sortDocuments(filtered, sortBy, sortDirection), [filtered, sortBy, sortDirection]);
	const { pinned, rest } = useMemo(() => partitionFavorites(sorted, settings.dashboardFavorites), [sorted, settings.dashboardFavorites]);
	const metrics = useMemo(() => deriveMetrics(documents, workspaces), [documents, workspaces]);
	// Tren 7 hari dari created_at dokumen nyata; metrik tanpa data cukup tidak
	// mendapat sparkline (tidak ada data palsu).
	const sparklines = useMemo(() => metricSparklines(documents), [documents]);
	const steps = useMemo(() => onboardingSteps(documents), [documents]);
	const favorites = settings.dashboardFavorites ?? [];

	const dialogTemplates = useMemo(
		() => filterTemplateGallery(LANDING_TEMPLATES, { query: templateQuery, type: templateTypeFilter }),
		[templateQuery, templateTypeFilter]
	);
	const templateRowOpen = settings.dashboardTemplatesOpen !== false;

	const loadThumbnail = useCallback((id) => {
		if (!id || cachedThumbnail(id) !== null || thumbnails[id]) return;
		requestThumbnail(id, async () => {
			const response = await documentsApi.get(id);
			const svg = renderDiagramThumbnail(response?.content ?? {});
			if (!svg) throw new Error('Pratinjau kosong');
			return svg;
		}).then((svg) => {
			if (svg) setThumbnails((current) => ({ ...current, [id]: svg }));
			else setThumbnailErrors((current) => ({ ...current, [id]: true }));
		}).catch(() => setThumbnailErrors((current) => ({ ...current, [id]: true })));
	}, [thumbnails]);

	// Thumbnail dokumen nyata dimuat hanya saat kartu mendekati layar. Antrean
	// tetap membatasi paralelisme; observer hanya menentukan kapan dimulai.
	useEffect(() => {
		if (typeof IntersectionObserver === 'undefined') return undefined;
		const observer = new IntersectionObserver((entries) => {
			entries.forEach((entry) => {
				if (!entry.isIntersecting) return;
				const id = entry.target.getAttribute('data-thumbnail-id');
				observer.unobserve(entry.target);
				loadThumbnail(id);
			});
		}, { rootMargin: '1200px 0px' });
		thumbnailObserverRef.current = observer;
		return () => {
			observer.disconnect();
			thumbnailObserverRef.current = null;
		};
	}, [loadThumbnail]);

	useEffect(() => {
		// Kartu baru saja berpindah dari kondisi memuat ke daftar dokumen.
		// Jadwalkan sesudah commit agar observer melihat DOM yang sudah terpasang.
		const frame = requestAnimationFrame(() => {
			const cards = Array.from(document.querySelectorAll('[data-thumbnail-id]'));
			[...pinned, ...rest.slice(0, visibleCount)].forEach((doc) => {
				if (!doc.id || cachedThumbnail(doc.id) !== null || thumbnails[doc.id]) return;
				const card = cards.find((node) => node.getAttribute('data-thumbnail-id') === doc.id);
				if (!card) return;
				const dekat = card.getBoundingClientRect().top < window.innerHeight + 1200;
				if (dekat || !thumbnailObserverRef.current) {
					thumbnailObserverRef.current?.unobserve(card);
					loadThumbnail(doc.id);
				} else {
					thumbnailObserverRef.current.observe(card);
				}
			});
		});
		return () => cancelAnimationFrame(frame);
	}, [pinned, rest, visibleCount, thumbnails, loadThumbnail, loading]);

	function toast(message, kind = 'success') {
		window.__gradiol_toast?.(message, kind);
	}

	function toggleFavorite(id) {
		const next = favorites.includes(id) ? favorites.filter((item) => item !== id) : [...favorites, id];
		preferencesStore.save({ dashboardFavorites: next });
		toast(copy.kartu.sematkan);
	}

	function toggleSelected(id) {
		setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
	}

	function setView(view) {
		preferencesStore.save({ dashboardView: view });
	}

	async function createDiagram(type, templateKey = '', projectId = '') {
		setBusy(true);
		try {
			const templateState = templateKey ? getDocumentTemplate(templateKey) : null;
			const title = newTitle.trim() || (templateKey ? LANDING_TEMPLATES.find((item) => item.key === templateKey)?.label : `${typeLabel(type)} baru`) || copy.kosong.kanvasKosong;
			if (!user) {
				const id = localId();
				writeLocalDocument(id, templateState ?? { nodes: [], edges: [] }, title, type);
				window.location.href = `/editor/${id}?type=${type}`;
				return;
			}
			if (!targetWorkspace) {
				setShowNewDiagram(false);
				setShowNewWorkspace(true);
				return;
			}
			const created = await documentsApi.create({ workspace_id: targetWorkspace, project_id: projectId || undefined, title, diagram_type: type });
			if (templateState) {
				await documentsApi.update(created.id, { content: { nodes: templateState.nodes, edges: templateState.edges }, view: {} });
			}
			setShowNewDiagram(false);
			setNewTitle('');
			toast(copy.pesan.berhasilBuat);
			window.location.href = `/editor/${created.id}`;
		} catch {
			toast(copy.pesan.gagalBuat, 'error');
		} finally {
			setBusy(false);
		}
	}

	async function createWorkspace(event) {
		event?.preventDefault();
		if (!newWorkspaceName.trim()) return;
		setBusy(true);
		try {
			const ws = await workspacesApi.create({ name: newWorkspaceName.trim() });
			setWorkspaces((items) => [...items, ws]);
			setTargetWorkspace(ws.id);
			setShowNewWorkspace(false);
			setNewWorkspaceName('');
			toast('Workspace berhasil dibuat.');
		} catch {
			toast('Gagal membuat workspace.', 'error');
		} finally {
			setBusy(false);
		}
	}

	async function renameDocument(event) {
		event?.preventDefault();
		if (!documentToEdit || !editTitle.trim()) return;
		setBusy(true);
		try {
			await documentsApi.update(documentToEdit.id, { title: editTitle.trim() });
			setDocuments((items) => items.map((doc) => (doc.id === documentToEdit.id ? { ...doc, title: editTitle.trim() } : doc)));
			setDocumentToEdit(null);
			toast(copy.pesan.berhasilUbah);
		} catch {
			toast(copy.pesan.gagalUbah, 'error');
		} finally {
			setBusy(false);
		}
	}

	async function deleteDocuments(ids) {
		if (!ids.length) return;
		setBusy(true);
		try {
			await Promise.all(ids.map((id) => documentsApi.delete(id)));
			setDocuments((items) => items.filter((doc) => !ids.includes(doc.id)));
			setSelected([]);
			setDocumentToDelete(null);
			clearThumbnailCache();
			toast(copy.pesan.berhasilHapus);
		} catch {
			toast(copy.pesan.gagalHapus, 'error');
		} finally {
			setBusy(false);
		}
	}

	function requestDelete(doc) {
		if (settings.confirmBeforeDelete === false) deleteDocuments([doc.id]);
		else setDocumentToDelete(doc);
	}

	async function moveDocuments(ids) {
		if (!ids.length) return;
		setBusy(true);
		try {
			await Promise.all(ids.map((id) => documentsApi.update(id, { project_id: moveTarget || null })));
			setDocuments((items) => items.map((doc) => (ids.includes(doc.id) ? { ...doc, project_id: moveTarget || null, project_name: projects.find((project) => project.id === moveTarget)?.name ?? null } : doc)));
			setShowMove(false);
			setSelected([]);
			toast('Diagram berhasil dipindahkan.');
		} catch {
			toast('Gagal memindahkan diagram.', 'error');
		} finally {
			setBusy(false);
		}
	}

	async function duplicateDocument(doc) {
		setBusy(true);
		try {
			const current = await documentsApi.get(doc.id);
			const created = await documentsApi.create({
				workspace_id: doc.workspace_id,
				project_id: doc.project_id || undefined,
				title: `${doc.title} (salinan)`,
				diagram_type: doc.diagram_type
			});
			await documentsApi.update(created.id, { content: current.content, view: current.view });
			fetchData();
			toast('Diagram berhasil diduplikat.');
		} catch {
			toast('Gagal menduplikat diagram.', 'error');
		} finally {
			setBusy(false);
		}
	}

	async function importDocument(event) {
		const file = event.target.files?.[0];
		event.target.value = '';
		if (!file) return;
		setImportError('');
		try {
			const state = parseImportedFile(await file.text(), file.name);
			const title = file.name.replace(/\.[^.]+$/, '');
			if (!user) {
				const id = localId();
				writeLocalDocument(id, state, title, state.nodes.some((node) => node.type === 'decision') ? 'flowchart' : 'flowchart');
				window.location.href = `/editor/${id}`;
				return;
			}
			const created = await documentsApi.create({ workspace_id: targetWorkspace || workspaces[0]?.id, title, diagram_type: 'flowchart' });
			await documentsApi.update(created.id, { content: { nodes: state.nodes, edges: state.edges }, view: state.view ?? {} });
			setShowImport(false);
			fetchData();
			toast('Diagram berhasil diimpor.');
		} catch (error) {
			setImportError(error.message || 'Berkas tidak dapat dibaca.');
		}
	}

	function renderCard(doc) {
		const favorite = favorites.includes(doc.id);
		const svg = thumbnails[doc.id];
		const failed = Boolean(thumbnailErrors[doc.id]);
		return (
			<article className="dashboard-card" key={doc.id} data-testid={`dashboard-card-${doc.id}`} data-thumbnail-id={doc.id} data-thumbnail-state={svg ? 'siap' : failed ? 'gagal' : 'menunggu'}>
				<button type="button" className="dashboard-card-preview" onClick={() => { window.location.href = `/editor/${doc.id}`; }} aria-label={`${copy.kartu.buka}: ${doc.title}`}>
					{svg ? (
						<span dangerouslySetInnerHTML={{ __html: svg }} />
					) : failed ? (
						<span className="dashboard-thumbnail-fallback" data-testid={`dashboard-thumbnail-fallback-${doc.id}`}>
							<ImageOff size={22} strokeWidth={1.5} aria-hidden="true" />
							<span>{copy.templat.pratinjauGagal}</span>
						</span>
					) : (
						<Skeleton width="100%" height="100%" testId={`dashboard-thumbnail-${doc.id}`} />
					)}
				</button>
				<div className="dashboard-card-body">
					<div className="dashboard-card-heading">
						<span className="dashboard-card-title">{doc.title}</span>
						<button type="button" className={`dashboard-star${favorite ? ' is-on' : ''}`} aria-label={favorite ? copy.kartu.lepas : copy.kartu.sematkan} aria-pressed={favorite} title="Tersimpan di browser ini" onClick={() => toggleFavorite(doc.id)} data-testid={`dashboard-favorite-${doc.id}`}>
							<Star size={15} strokeWidth={1.5} />
						</button>
					</div>
					<p className="dashboard-card-meta">{typeLabel(doc.diagram_type)} · {doc.workspace_name ?? 'Tanpa workspace'}{doc.project_name ? ` / ${doc.project_name}` : ''}</p>
					<p className="dashboard-card-time">{copy.kartu.diubah} {formatRelativeTime(doc.updated_at)}</p>
					<details className="dashboard-menu" data-testid={`dashboard-menu-${doc.id}`}>
						<summary aria-label={`Aksi untuk ${doc.title}`}><MoreHorizontal size={18} strokeWidth={1.5} /></summary>
						<div className="dashboard-menu-list">
							<button type="button" onClick={() => { window.location.href = `/editor/${doc.id}`; }}>{copy.kartu.buka}</button>
							<button type="button" onClick={() => { setDocumentToEdit(doc); setEditTitle(doc.title); }}>{copy.kartu.ubah}</button>
							<button type="button" onClick={() => duplicateDocument(doc)}>{copy.kartu.duplikat}</button>
							<button type="button" onClick={() => { setMoveTarget(doc.project_id || ''); setShowMove({ ids: [doc.id] }); }}>{copy.kartu.pindah}</button>
							<button type="button" onClick={() => toggleFavorite(doc.id)}>{favorite ? copy.kartu.lepas : copy.kartu.sematkan}</button>
							<button type="button" className="is-danger" onClick={() => requestDelete(doc)}>{copy.kartu.hapus}</button>
						</div>
					</details>
				</div>
			</article>
		);
	}

	const showEmpty = !loading && !error && documents.length === 0;
	const showFilteredEmpty = !loading && !error && documents.length > 0 && sorted.length === 0;

	return (
			<div className="page-shell app-v2 dashboard-page page-transition" data-testid="page-transition" data-page-transition="enter">
			<AppSidebar />
			<main className="page-main">
				<header className="page-header dashboard-header">
					<div>
						<h1 className="app-page-title"><Greeting user={user} testId="dashboard-greeting" /></h1>
						<p className="app-page-description">{copy.deskripsi}</p>
					</div>
					<div className="app-header-actions">
						<Button variant="secondary" size="sm" data-testid="dashboard-import" onClick={() => setShowImport(true)}><Upload size={14} strokeWidth={1.5} /> {copy.impor}</Button>
						<Button variant="accent" size="sm" data-testid="dashboard-header-new" disabled={auth.isLoading} onClick={() => { setTemplateQuery(''); setTemplateTypeFilter(''); setShowNewDiagram(true); }}><Plus size={14} strokeWidth={1.5} /> {copy.diagramBaru}</Button>
					</div>
				</header>

				<div className="page-content dashboard-content">
					{!user && !bannerDismissed ? (
						<div className="dashboard-guest-banner" data-testid="dashboard-guest-banner" role="status">
							<div><strong>{copy.tamu.judul}:</strong> {copy.tamu.pesan}</div>
							<div className="dashboard-guest-actions">
								<Button href="/login" variant="accent" size="sm">{copy.tamu.masuk}</Button>
								<button type="button" aria-label={copy.tamu.tutup} onClick={() => setBannerDismissed(true)}><X size={16} strokeWidth={1.5} /></button>
							</div>
						</div>
					) : null}

					{error ? (
						<div className="dashboard-error" role="alert">
							<p>{copy.pesan.dimuat}</p>
							<Button variant="secondary" size="sm" onClick={fetchData}>{copy.pesan.cobaLagi}</Button>
						</div>
					) : null}

					{!showEmpty && !error ? (
						<>
							<div className="dashboard-toolbar">
								<div className="dashboard-search-wrap">
									<Search size={15} strokeWidth={1.5} aria-hidden="true" />
									<input ref={searchRef} type="search" className="field-sm" placeholder={copy.alat.cari} aria-label={copy.alat.cari} value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} data-testid="dashboard-search" />
									<span className="dashboard-kbd">/</span>
								</div>
								<Select label={copy.alat.tipe} testId="dashboard-filter-type" value={filterType} onChange={setFilterType} options={[{ value: '', label: copy.alat.tipe }, ...DIAGRAM_TYPES.map((type) => ({ value: type.id, label: typeLabel(type.id) }))]} />
								<Select label={copy.alat.workspace} testId="dashboard-filter-workspace" value={filterWorkspace} onChange={setFilterWorkspace} options={[{ value: '', label: copy.alat.workspace }, ...workspaces.map((ws) => ({ value: ws.id, label: ws.name }))]} />
								<Select label={copy.alat.urut} testId="dashboard-sort" value={sortBy} onChange={setSortBy} options={SORT_OPTIONS} />
								<button type="button" className="dashboard-sort-direction" aria-label={sortDirection === 'desc' ? 'Urut menurun' : 'Urut naik'} onClick={() => setSortDirection((value) => (value === 'desc' ? 'asc' : 'desc'))}><ArrowDownUp size={15} strokeWidth={1.5} /></button>
								<div className="dashboard-view-switch" role="group" aria-label="Tampilan">
									<button type="button" aria-pressed={settings.dashboardView === 'grid'} className={settings.dashboardView === 'grid' ? 'is-active' : ''} onClick={() => setView('grid')} data-testid="dashboard-view-grid" aria-label={copy.alat.kisi}><Grid2X2 size={15} strokeWidth={1.5} /></button>
									<button type="button" aria-pressed={settings.dashboardView === 'list'} className={settings.dashboardView === 'list' ? 'is-active' : ''} onClick={() => setView('list')} data-testid="dashboard-view-list" aria-label={copy.alat.daftar}><List size={15} strokeWidth={1.5} /></button>
								</div>
							</div>

							<div className="dashboard-metrics" aria-label="Ringkasan" data-testid="dashboard-metrics">
								{metrics.map((metric) => (
									<div key={metric.key} data-testid={`dashboard-metric-${metric.key}`} data-metric-value={String(metric.value)}>
										<span>{metric.label}</span>
										<strong><CountUp value={metric.value} /></strong>
										<Sparkline series={sparklines[metric.key]} testId={`dashboard-sparkline-${metric.key}`} />
									</div>
								))}
							</div>
							<section className="dashboard-template-row" data-testid="dashboard-template-row">
								<div className="dashboard-template-row-heading">
									<div>
										<h2>{copy.templat.judulRingkas}</h2>
										<p>{copy.templat.deskripsiRingkas} <span className="dashboard-local-note">{copy.templat.tersimpan}</span></p>
									</div>
									<button
										type="button"
										className="dashboard-template-row-toggle"
										aria-expanded={templateRowOpen}
										aria-controls="dashboard-compact-templates"
										data-testid="dashboard-template-row-toggle"
										onClick={() => preferencesStore.save({ dashboardTemplatesOpen: !templateRowOpen })}
									>
										{templateRowOpen ? copy.templat.lipat : copy.templat.buka}
									</button>
								</div>
								<div
									id="dashboard-compact-templates"
									className="dashboard-compact-templates"
									data-testid="dashboard-compact-templates"
									style={templateRowOpen ? undefined : { display: 'none' }}
								>
									{LANDING_TEMPLATES.map((item) => {
										const Icon = TEMPLATE_ICONS[item.icon];
										return (
											<TemplateCard
												key={item.key}
												compact
												name={item.label}
												description={item.deskripsi}
												meta={item.meta}
												thumbnail={item.thumbnail}
												icon={Icon ? <Icon size={13} strokeWidth={1.5} /> : null}
												actionLabel={copy.templat.buka}
												onSelect={() => {
													setSelectedTemplate(item.key);
													setSelectedType(templateDiagramType(item));
													setTemplateQuery('');
													setTemplateTypeFilter('');
													setShowNewDiagram(true);
												}}
												data-testid={`dashboard-compact-template-${item.key}`}
											/>
										);
									})}
								</div>
							</section>
						</>
					) : null}

					{showEmpty ? (
						<div className="dashboard-empty" data-testid="dashboard-empty">
							<h2><Greeting user={user} testId="dashboard-empty-greeting" /></h2>
							<p>{copy.kosong.judul}. {copy.kosong.deskripsi}</p>
							<div className="dashboard-empty-templates" data-testid="dashboard-empty-templates">
								{LANDING_TEMPLATES.slice(0, 6).map((item) => {
									const Icon = TEMPLATE_ICONS[item.icon];
									return (
										<TemplateCard
											key={item.key}
											compact
											name={item.label}
											description={item.deskripsi}
											meta={item.meta}
											thumbnail={item.thumbnail}
											icon={Icon ? <Icon size={14} strokeWidth={1.5} /> : null}
											actionLabel={copy.kosong.dariTemplate}
											onSelect={() => {
												setSelectedTemplate(item.key);
												setSelectedType(templateDiagramType(item));
												setTemplateQuery('');
												setTemplateTypeFilter('');
												setShowNewDiagram(true);
											}}
											data-testid={`dashboard-empty-template-${item.key}`}
										/>
									);
								})}
							</div>
							<div className="dashboard-empty-actions">
								<Button variant="accent" onClick={() => { setSelectedTemplate(''); setSelectedType(settings.defaultDiagramType || 'flowchart'); setTemplateQuery(''); setTemplateTypeFilter(''); setShowNewDiagram(true); }} data-testid="dashboard-empty-canvas">{copy.kosong.kanvasKosong}</Button>
								<Button variant="secondary" onClick={() => setShowImport(true)} data-testid="dashboard-empty-import">{copy.kosong.imporBerkas}</Button>
							</div>
							<ol className="dashboard-onboarding" data-testid="dashboard-onboarding">
								{copy.kosong.langkahItem.map((label, index) => (
									<li key={label} className={steps[index]?.selesai ? 'is-done' : ''}>{steps[index]?.selesai ? <Check size={14} strokeWidth={1.5} /> : <span aria-hidden="true">{index + 1}</span>} {label}</li>
								))}
							</ol>
						</div>
					) : null}

					{showFilteredEmpty ? (
						<div className="dashboard-empty" data-testid="dashboard-filtered-empty">
							<h2>{copy.tidakCocok.judul}</h2>
							<p>{copy.tidakCocok.deskripsi}</p>
							<Button variant="secondary" onClick={() => { setSearchQuery(''); setFilterType(''); setFilterWorkspace(''); }}>Hapus filter</Button>
						</div>
					) : null}

					{!showEmpty && !showFilteredEmpty && !error ? (
						<>
							{pinned.length ? (
								<section className="dashboard-pinned" data-testid="dashboard-pinned">
									<h2><Pin size={15} strokeWidth={1.5} /> {copy.palin} <span className="dashboard-local-note">Tersimpan di browser ini</span></h2>
									<div className="dashboard-card-grid">{pinned.map(renderCard)}</div>
								</section>
							) : null}
							<section className="dashboard-list-section">
								<div className="dashboard-list-heading">
									<h2>Aktivitas terbaru</h2>
									<span>{copy.alat.terakhir}</span>
								</div>
								{selected.length ? (
									<div className="dashboard-bulk">
										<span>{selected.length} dipilih</span>
										<button type="button" onClick={() => setShowMove({ ids: selected })} data-testid="dashboard-bulk-move">{copy.massal.pindah}</button>
										<button type="button" onClick={() => setDocumentToDelete({ ids: selected, title: `${selected.length} diagram` })} data-testid="dashboard-bulk-delete">{copy.massal.hapus}</button>
										<button type="button" onClick={() => setSelected([])}>Batal</button>
									</div>
								) : null}
								{loading ? (
									<div className="dashboard-card-grid"><Skeleton count={4} height={168} /></div>
								) : settings.dashboardView === 'grid' ? (
									<div className="dashboard-card-grid" data-testid="dashboard-grid">{rest.slice(0, visibleCount).map(renderCard)}</div>
								) : (
									<div className="dashboard-table-wrap" data-testid="dashboard-list">
										<table className="data-table">
											<thead>
												<tr>
													<th scope="col"><span className="sr-only">Pilih</span></th>
													<th scope="col"><button type="button" onClick={() => { setSortBy('name'); setSortDirection(sortBy === 'name' && sortDirection === 'asc' ? 'desc' : 'asc'); }}>{copy.alat.nama}</button></th>
													<th scope="col"><button type="button" onClick={() => { setSortBy('type'); setSortDirection(sortBy === 'type' && sortDirection === 'asc' ? 'desc' : 'asc'); }}>{copy.alat.tipeLabel}</button></th>
													<th scope="col">Workspace / Project</th>
													<th scope="col"><button type="button" onClick={() => { setSortBy('updated'); setSortDirection(sortBy === 'updated' && sortDirection === 'asc' ? 'desc' : 'asc'); }}>Diubah</button></th>
													<th scope="col" className="text-right">Aksi</th>
												</tr>
											</thead>
											<tbody>
												{rest.slice(0, visibleCount).map((doc) => (
													<tr key={doc.id}>
														<td><input type="checkbox" aria-label={`Pilih ${doc.title}`} checked={selected.includes(doc.id)} onChange={() => toggleSelected(doc.id)} /></td>
														<td><button type="button" className="dashboard-link" onClick={() => { window.location.href = `/editor/${doc.id}`; }}>{doc.title}</button></td>
														<td>{typeLabel(doc.diagram_type)}</td>
														<td>{doc.workspace_name ?? '—'}{doc.project_name ? ` / ${doc.project_name}` : ''}</td>
														<td>{formatRelativeTime(doc.updated_at)}</td>
														<td><details className="dashboard-menu" data-testid={`dashboard-menu-${doc.id}`}><summary aria-label={`Aksi untuk ${doc.title}`}><MoreHorizontal size={18} strokeWidth={1.5} /></summary><div className="dashboard-menu-list">
															<button type="button" onClick={() => { window.location.href = `/editor/${doc.id}`; }}>{copy.kartu.buka}</button>
															<button type="button" onClick={() => { setDocumentToEdit(doc); setEditTitle(doc.title); }}>{copy.kartu.ubah}</button>
															<button type="button" onClick={() => duplicateDocument(doc)}>{copy.kartu.duplikat}</button>
															<button type="button" onClick={() => { setMoveTarget(doc.project_id || ''); setShowMove({ ids: [doc.id] }); }}>{copy.kartu.pindah}</button>
															<button type="button" onClick={() => toggleFavorite(doc.id)}>{favorites.includes(doc.id) ? copy.kartu.lepas : copy.kartu.sematkan}</button>
															<button type="button" className="is-danger" onClick={() => requestDelete(doc)}>{copy.kartu.hapus}</button>
														</div></details></td>
													</tr>
												))}
											</tbody>
										</table>
									</div>
								)}
								{rest.length > visibleCount ? <Button variant="secondary" size="sm" onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}>Muat lebih banyak</Button> : null}
							</section>
						</>
					) : null}
				</div>
			</main>

			<Modal open={showNewDiagram} onClose={() => setShowNewDiagram(false)} title={copy.diagramBaru} size="lg" className="dashboard-create-dialog">
				<div className="dashboard-modal-body dashboard-new-diagram-body">
					<Input label={copy.templat.judulDiagram} placeholder="Misalnya: Alur checkout" value={newTitle} onChange={setNewTitle} data-testid="diagram-title-input" />
					{user && !workspaces.length ? (
						<div className="dashboard-inline-notice" role="status">
							<span>Anda harus memiliki workspace terlebih dahulu.</span>
							<button type="button" onClick={() => { setShowNewDiagram(false); setShowNewWorkspace(true); }} data-testid="dashboard-create-workspace-from-diagram">Buat workspace</button>
						</div>
					) : null}
					<div className="dashboard-modal-grid">
						<label className="field-label" htmlFor="diagram-workspace-select">{copy.templat.ruangKerja}</label>
						<select
							id="diagram-workspace-select"
							className="field"
							value={targetWorkspace}
							onChange={(event) => { setTargetWorkspace(event.target.value); setTargetProject(''); }}
							data-testid="diagram-workspace-select"
						>
							{workspaces.length ? workspaces.map((ws) => <option key={ws.id} value={ws.id}>{ws.name}</option>) : <option value="">Tidak ada workspace</option>}
						</select>
					</div>
					<div className="dashboard-modal-grid">
						<label className="field-label" htmlFor="diagram-project-select">{copy.templat.proyek}</label>
						<select
							id="diagram-project-select"
							className="field"
							value={targetProject}
							onChange={(event) => setTargetProject(event.target.value)}
							data-testid="diagram-project-select"
						>
							<option value="">{copy.templat.tanpaProyek}</option>
							{projectsForWorkspace(projects, targetWorkspace).map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
						</select>
					</div>
					<div className="dashboard-modal-grid">
						<span className="field-label">{copy.templat.tipeDiagram}</span>
						<div className="dashboard-type-grid">
							{DIAGRAM_TYPES.map((type) => (
								<button type="button" key={type.id} className={selectedType === type.id ? 'is-active' : ''} data-testid={`diagram-type-${type.id}`} onClick={() => { setSelectedType(type.id); setSelectedTemplate(''); }}>{typeLabel(type.id)}</button>
							))}
						</div>
					</div>
					<div className="dashboard-modal-grid">
						<span className="field-label">{copy.templat.templateOpsional}</span>
						<div className="dashboard-template-controls">
							<Input label={copy.templat.cari} placeholder={copy.templat.cariPlaceholder} value={templateQuery} onChange={setTemplateQuery} data-testid="dashboard-template-search" />
							<label className="sr-only" htmlFor="dashboard-template-type-filter">{copy.templat.semuaTipe}</label>
							<select
								id="dashboard-template-type-filter"
								className="field"
								value={templateTypeFilter}
								onChange={(event) => setTemplateTypeFilter(event.target.value)}
								data-testid="dashboard-template-type-filter"
							>
								<option value="">{copy.templat.semuaTipe}</option>
								{TEMPLATE_TYPE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
							</select>
						</div>
						<div className="dashboard-template-gallery" data-testid="dashboard-template-gallery">
							{dialogTemplates.length ? dialogTemplates.map((item) => {
								const Icon = TEMPLATE_ICONS[item.icon];
								return (
									<TemplateCard
										key={item.key}
										compact
										active={selectedTemplate === item.key}
										name={item.label}
										description={item.deskripsi}
										meta={item.meta}
										thumbnail={item.thumbnail}
										icon={Icon ? <Icon size={13} strokeWidth={1.5} /> : null}
										actionLabel={copy.kosong.dariTemplate}
										onSelect={() => {
											const next = selectedTemplate === item.key ? '' : item.key;
											setSelectedTemplate(next);
											if (next) setSelectedType(templateDiagramType(item));
										}}
										data-testid={`dashboard-new-template-${item.key}`}
									/>
								);
							}) : (
								<p className="dashboard-template-empty" data-testid="dashboard-template-empty">{copy.templat.tidakAda}</p>
							)}
						</div>
					</div>
					<div className="dashboard-dialog-actions">
						<Button variant="ghost" onClick={() => setShowNewDiagram(false)}>Batal</Button>
						<Button variant="accent" disabled={busy} data-testid="diagram-create-submit" onClick={() => createDiagram(selectedType, selectedTemplate, targetProject)}>{copy.diagramBaru}</Button>
					</div>
				</div>
			</Modal>

			<Modal open={showNewWorkspace} onClose={() => setShowNewWorkspace(false)} title="Buat workspace">
				<form className="dashboard-modal-body" onSubmit={createWorkspace}>
					<Input label="Nama workspace" placeholder="Misalnya: Tim produk" value={newWorkspaceName} onChange={setNewWorkspaceName} id="nama-workspace" data-testid="workspace-name-input" />
					<div className="dashboard-dialog-actions">
						<Button variant="ghost" type="button" onClick={() => setShowNewWorkspace(false)}>Batal</Button>
						<Button variant="accent" type="submit" disabled={busy || !newWorkspaceName.trim()} data-testid="workspace-create-submit">Buat workspace</Button>
					</div>
				</form>
			</Modal>

			<Modal open={showImport} onClose={() => setShowImport(false)} title={copy.impor}>
				<div className="dashboard-modal-body">
					<p className="web-card-description">Pilih berkas JSON, DSL, atau teks yang pernah Anda unduh.</p>
					<input ref={importRef} type="file" accept=".json,.dsl,.txt" className="sr-only" onChange={importDocument} data-testid="dashboard-import-file" />
					<Button variant="secondary" onClick={() => importRef.current?.click()} data-testid="dashboard-import-pick">Pilih berkas</Button>
					{importError ? <p className="dashboard-inline-error" role="alert">{importError}</p> : null}
				</div>
			</Modal>

			<Modal open={!!documentToEdit} onClose={() => setDocumentToEdit(null)} title={copy.kartu.ubah}>
				<form className="dashboard-modal-body" onSubmit={renameDocument}>
					<Input label="Judul diagram" value={editTitle} onChange={setEditTitle} data-testid="dashboard-rename-input" autoFocus />
					<div className="dashboard-dialog-actions">
						<Button variant="ghost" type="button" onClick={() => setDocumentToEdit(null)}>Batal</Button>
						<Button variant="accent" type="submit" disabled={!editTitle.trim() || busy}>Simpan perubahan</Button>
					</div>
				</form>
			</Modal>

			<Modal open={!!showMove} onClose={() => setShowMove(false)} title={copy.kartu.pindah}>
				<div className="dashboard-modal-body">
					<label className="field-label" htmlFor="dashboard-move-target">Project tujuan</label>
					<select id="dashboard-move-target" className="field" value={moveTarget} onChange={(event) => setMoveTarget(event.target.value)} data-testid="dashboard-move-target">
						<option value="">Tanpa project</option>
						{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
					</select>
					<div className="dashboard-dialog-actions">
						<Button variant="ghost" onClick={() => setShowMove(false)}>Batal</Button>
						<Button variant="accent" disabled={busy} data-testid="dashboard-move-submit" onClick={() => moveDocuments(showMove.ids)}>{copy.kartu.pindah}</Button>
					</div>
				</div>
			</Modal>

			<ConfirmDialog
				open={!!documentToDelete}
				title={copy.konfirmasi.judul}
				message={copy.konfirmasi.pesan.replace('{nama}', documentToDelete?.title ?? '')}
				confirmLabel={copy.konfirmasi.tombol}
				onCancel={() => setDocumentToDelete(null)}
				onConfirm={() => deleteDocuments(documentToDelete?.ids ?? (documentToDelete?.id ? [documentToDelete.id] : []))}
			/>

			<Modal open={showPalette} onClose={() => setShowPalette(false)} title={copy.palette.judul}>
				<div className="dashboard-modal-body">
					<input type="search" className="field" autoFocus placeholder={copy.palette.petunjuk} value={paletteQuery} onChange={(event) => setPaletteQuery(event.target.value)} data-testid="dashboard-palette-search" />
					<div className="dashboard-palette-list">
						<button type="button" onClick={() => { setShowPalette(false); setShowNewDiagram(true); }}>{copy.diagramBaru}</button>
						<button type="button" onClick={() => { window.location.href = '/settings'; }}>Pengaturan</button>
						<button type="button" onClick={() => { preferencesStore.save({ theme: settings.theme === 'light' ? 'dark' : 'light' }); setShowPalette(false); }}>Ganti tema</button>
						{sorted.filter((doc) => doc.title.toLowerCase().includes(paletteQuery.toLowerCase())).slice(0, 5).map((doc) => (
							<button type="button" key={doc.id} onClick={() => { window.location.href = `/editor/${doc.id}`; }}>{doc.title}</button>
						))}
					</div>
				</div>
			</Modal>
		</div>
	);
}
