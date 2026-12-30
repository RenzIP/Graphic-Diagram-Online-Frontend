'use client';

import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../hooks/useStore.js';
import Button from '../ui/Button.js';
import Modal from '../ui/Modal.js';
import AsciiImportModal from './AsciiImportModal.js';
import ImportModal from './ImportModal.js';
import TemplateGalleryModal from './TemplateGalleryModal.js';
import ForeignImportModal from './ForeignImportModal.js';
import FindBar from './FindBar.js';
import ContextMenu from './ContextMenu.js';
import PresenceBar from '../collaboration/PresenceBar.js';
import ConnectionStatus from '../collaboration/ConnectionStatus.js';
import MenuBar from './MenuBar.js';
import CommandPalette from './CommandPalette.js';
import ShortcutSheet from './ShortcutSheet.js';
import { AboutModal, QuickGuideModal, SettingsModal } from './EditorInfoModals.js';
import { canvasStore, getLastPointer } from '../../lib/stores/canvas.js';
import { documentStore } from '../../lib/stores/document.js';
import { historyStore } from '../../lib/stores/history.js';
import { preferencesStore } from '../../lib/stores/preferences.js';
import { exportOptions, filenameFromPattern } from '../../lib/web/settingsEffects.js';
import { selectionStore } from '../../lib/stores/selection.js';
import { pageStore } from '../../lib/stores/page.js';
import { commentsStore } from '../../lib/stores/comments.js';
import { getPageScopedState } from '../../lib/utils/pages.js';
import {
	alignSelected,
	applyAutoLayout,
	applyEdgeStyle,
	applyNodeStyle,
	copySelection,
	copyStyleSelection,
	cutSelection,
	cycleSelection,
	deleteSelection,
	distributeSelected,
	duplicateSelection,
	flipSelected,
	groupSelected,
	hasStyleClipboard,
	hideSelected,
	insertShape,
	lockSelected,
	moveSelected,
	nudgeSelection,
	pasteClipboard,
	pasteStyleSelection,
	redo,
	rotateSelected,
	selectAllObjects,
	selectSameType,
	setEdgeAnimation,
	setEdgeType,
	stepSelected,
	toggleEdgeFlag,
	toggleNodeShadow,
	ungroupSelected,
	undo
} from '../../lib/editor/editorActions.js';
import { ARRANGE_TOOLBAR_COMMANDS, getCommand, runCommand } from '../../lib/editor/commands.js';
import { arrowStep, FOCUSABLE_BUTTON_SELECTOR, nextArrowIndex } from '../../lib/editor/keyboardNav.js';
import { CLIPBOARD_KEY, readClipboard } from '../../lib/utils/clipboard.js';
import { copyImageToClipboard, createExportPreview, exportDSL, exportJPG, exportJSON, exportPDF, exportPNG, exportSVG, exportWebP, hasExportContent } from '../../lib/utils/export.js';
import { serializeToText } from '../../lib/dsl/serializer.js';
import { EDGE_TYPES, MAX_ZOOM, MIN_ZOOM, NODE_PALETTE } from '../../lib/utils/constants.js';
import { AUTO_LAYOUT_TYPES } from '../../lib/utils/autoLayout.js';
import { DEFAULT_UI_PREFERENCES, getUIPreference, normalizeLayoutType, writeUIPreferences } from '../../lib/editor/uiPreferences.js';
import { selectionExportState } from '../../lib/utils/exportSelection.js';
import { getNodeBounds } from '../../lib/utils/bounds.js';

function Icon({ path, className = 'h-4 w-4' }) {
	return (
		<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
			<path strokeLinecap="round" strokeLinejoin="round" d={path} />
		</svg>
	);
}

function formatExportBytes(bytes) {
	const value = Number(bytes) || 0;
	if (value < 1024) return `${value} B`;
	if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
	return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function revokePreviewUrl(url) {
	if (url) window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function IconButton({ title, onClick, disabled = false, children, className = '', testId }) {
	return (
		<button
			className={`editor-icon-button ${className}`}
			onClick={onClick}
			disabled={disabled}
			aria-disabled={disabled}
			title={title}
			aria-label={title}
			data-testid={testId}
		>
			{children}
		</button>
	);
}

const QUICK_SHAPES = [
	{ type: 'process', label: 'Persegi' },
	{ type: 'ellipse', label: 'Elips' },
	{ type: 'diamond', label: 'Belah ketupat' },
	{ type: 'text', label: 'Teks' }
];

export default function Toolbar({
	title = 'Untitled',
	diagramType = 'flowchart',
	onTitleChange,
	onDuplicateDocument,
	onDiagramTypeChange,
	svgRef,
	isDirty = false,
	isSaving = false,
	lastSavedAt = null,
	backHref = '/dashboard',
	onToggleVersionHistory,
	onSave,
	onToggleShapePanel,
	onToggleFormatPanel,
	onToggleDslPanel,
	onToggleMinimap,
	onToggleLayers,
	shapePanelOpen = true,
	formatPanelOpen = true,
	dslPanelOpen = false,
	minimapOpen = true,
	layersPanelOpen = false,
	toolbarCollapsed = false,
	onToggleComments,
	commentsOpen = false,
	onToggleToolbar
}) {
	const canvas = useStore(canvasStore);
	const doc = useStore(documentStore);
	const history = useStore(historyStore);
	const selection = useStore(selectionStore);
	const activePage = useStore(pageStore);
	const preferences = useStore(preferencesStore);
	const commentsState = useStore(commentsStore);
	const openCommentCount = commentsState.items.filter((c) => !c.parent_id && !c.resolved).length;
	const [editingTitle, setEditingTitle] = useState(false);
	const [titleInput, setTitleInput] = useState(title);
	const titleInputRef = useRef(null);
	const [showExportModal, setShowExportModal] = useState(false);
	const [showImportModal, setShowImportModal] = useState(false);
	const [showAsciiModal, setShowAsciiModal] = useState(false);
	const [showTemplateModal, setShowTemplateModal] = useState(false);
	const [showForeignImportModal, setShowForeignImportModal] = useState(false);
	const [showFind, setShowFind] = useState(false);
	const [exportSelectionOnly, setExportSelectionOnly] = useState(false);
	// Opsi ekspor berasal dari preferensi, tetapi pilihan di modal tidak pernah
	// ditulis ke dokumen. Render awal deterministik lalu disesuaikan setelah mount.
	const [exportFormat, setExportFormat] = useState('png');
	const [exportScale, setExportScale] = useState(2);
	const [exportBackground, setExportBackground] = useState('transparent');
	const [exportMargin, setExportMargin] = useState(40);
	const [exportError, setExportError] = useState('');
	const [exportPreview, setExportPreview] = useState({ empty: true });
	const [showCommandPalette, setShowCommandPalette] = useState(false);
	const [showShortcutSheet, setShowShortcutSheet] = useState(false);
	const [showSettings, setShowSettings] = useState(false);
	const [showQuickGuide, setShowQuickGuide] = useState(false);
	const [showAbout, setShowAbout] = useState(false);
	const [isFullscreen, setIsFullscreen] = useState(false);
	const [zoomInput, setZoomInput] = useState(String(Math.round(canvas.k * 100)));
	const [openPopover, setOpenPopover] = useState(null);
	const [contextMenu, setContextMenu] = useState(null);
	const [clipboardTick, setClipboardTick] = useState(0);
	const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
	// Deterministic first render; the local preference is applied after mount.
	const [layoutType, setLayoutType] = useState(() => normalizeLayoutType(DEFAULT_UI_PREFERENCES.layoutType));

	const { exportFormat: preferredFormat, exportScale: preferredScale, exportBackground: preferredBackground, exportMargin: preferredMargin } = preferences;
	useEffect(() => {
		const options = exportOptions({ exportFormat: preferredFormat, exportScale: preferredScale, exportBackground: preferredBackground, exportMargin: preferredMargin });
		setExportFormat(options.format);
		setExportScale(options.scale);
		setExportBackground(options.background);
		setExportMargin(options.margin);
	}, [preferredFormat, preferredScale, preferredBackground, preferredMargin]);

	useEffect(() => {
		const onNotice = (event) => {
			window.__gradiol_toast?.(event.detail?.message || 'Ekspor diperbarui', 'error');
		};
		window.addEventListener('gradiol:export-notice', onNotice);
		return () => window.removeEventListener('gradiol:export-notice', onNotice);
	}, []);

	// The dialog preview is generated by exactly the same prepared SVG as the
	// real download. Object URLs are revoked as soon as options change.
	useEffect(() => {
		if (!showExportModal || !svgRef) return undefined;
		let active = true;
		let ownedUrl = null;
		const full = getPageScopedState(documentStore.get(), activePage);
		const subset = exportSelectionOnly ? selectionExportState(full, selection) : null;
		const state = subset ? subset.state : full;
		createExportPreview(svgRef, state, subset ? subset.selection : null, {
			scale: exportScale,
			background: exportBackground,
			margin: exportMargin
		}).then((preview) => {
			if (!active) {
				revokePreviewUrl(preview?.url);
				return;
			}
			revokePreviewUrl(ownedUrl);
			ownedUrl = preview?.url || null;
			setExportPreview(preview || { empty: true });
		});
		return () => {
			active = false;
			revokePreviewUrl(ownedUrl);
		};
	}, [showExportModal, svgRef, activePage, doc, selection, exportSelectionOnly, exportScale, exportBackground, exportMargin]);

	const canAlign = selection.nodes.length >= 2;
	const canDistribute = selection.nodes.length >= 3;
	const canStyleNodes = selection.nodes.length > 0;
	const canStyleEdges = selection.edges.length > 0;
	const canPaste = Boolean(clipboardTick >= 0 && readClipboard());
	const canPasteStyle = Boolean(clipboardTick >= 0 && hasStyleClipboard());
	const hasObjects = doc.nodes.length > 0 || doc.edges.length > 0;

	useEffect(() => {
		setZoomInput(String(Math.round(canvas.k * 100)));
	}, [canvas.k]);

	useEffect(() => {
		if (!editingTitle) return;
		titleInputRef.current?.focus();
		titleInputRef.current?.select();
	}, [editingTitle]);

	useEffect(() => {
		setLayoutType(normalizeLayoutType(getUIPreference('layoutType')));
	}, []);

	useEffect(() => {
		const refresh = () => setClipboardTick((tick) => tick + 1);
		const onStorage = (event) => { if (event.key === CLIPBOARD_KEY) refresh(); };
		window.addEventListener('gradiol:clipboard-change', refresh);
		window.addEventListener('storage', onStorage);
		return () => {
			window.removeEventListener('gradiol:clipboard-change', refresh);
			window.removeEventListener('storage', onStorage);
		};
	}, []);

	useEffect(() => {
		const openPalette = () => setShowCommandPalette(true);
		const openSheet = () => setShowShortcutSheet(true);
		const openFind = () => setShowFind(true);
		const togglePresentation = () => window.dispatchEvent(new CustomEvent('gradiol:presentation-toggle'));
		window.addEventListener('gradiol:command-palette', openPalette);
		window.addEventListener('gradiol:shortcut-sheet', openSheet);
		window.addEventListener('gradiol:find', openFind);
		window.addEventListener('gradiol:presentation-command', togglePresentation);
		return () => {
			window.removeEventListener('gradiol:command-palette', openPalette);
			window.removeEventListener('gradiol:shortcut-sheet', openSheet);
			window.removeEventListener('gradiol:find', openFind);
			window.removeEventListener('gradiol:presentation-command', togglePresentation);
		};
	}, []);

	function handleSave() {
		if (typeof onSave === 'function') {
			onSave();
			return;
		}
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true }));
	}

	function zoomAnchor() {
		const pointer = getLastPointer();
		if (pointer) return pointer;
		const rect = svgRef?.getBoundingClientRect?.();
		const transform = canvasStore.get();
		return {
			x: ((rect?.width || window.innerWidth) / 2 - transform.x) / transform.k,
			y: ((rect?.height || window.innerHeight) / 2 - transform.y) / transform.k
		};
	}

	function zoomTo(value) {
		canvasStore.zoomTo(value, zoomAnchor());
	}

	function applyZoomInput() {
		const value = Number(zoomInput);
		if (Number.isFinite(value) && value > 0) zoomTo(value / 100);
		else setZoomInput(String(Math.round(canvas.k * 100)));
	}

	function handleZoomPreset(value) {
		const state = documentStore.get();
		if (value === 'fit') fitNodes(state.nodes, state.edges);
		else if (value === 'fit-selection') fitNodes(
			state.nodes.filter((node) => selection.nodes.includes(node.id)),
			state.edges.filter((edge) => selection.edges.includes(edge.id))
		);
		else zoomTo(Number(value));
	}

	function handleTitleSave() {
		setEditingTitle(false);
		onTitleChange?.(titleInput);
	}

	async function handleExport(format) {
		// B6: exports mirror the visible canvas — the active page only. Legacy
		// documents are returned untouched by getPageScopedState.
		const full = getPageScopedState(documentStore.get(), pageStore.get());
		const subset = exportSelectionOnly ? selectionExportState(full, selection) : null;
		const state = subset ? subset.state : full;
		const filter = subset ? subset.selection : null;
		const suffix = subset ? '-seleksi' : '';
		const baseTitle = `${titleInput || title}${suffix}`;
		const filename = filenameFromPattern(preferences.exportFilenamePattern, baseTitle);
		const options = { scale: exportScale, background: exportBackground, margin: exportMargin };
		if (!hasExportContent(state)) {
			setExportError('Diagram kosong. Tambahkan simpul sebelum mengekspor.');
			return;
		}
		setExportError('');
		try {
			if (format === 'png' && svgRef) await exportPNG(svgRef, state, `${filename}.png`, filter, options);
			if (format === 'jpg' && svgRef) await exportJPG(svgRef, state, `${filename}.jpg`, filter, options);
			if (format === 'webp' && svgRef) await exportWebP(svgRef, state, `${filename}.webp`, filter, options);
			if (format === 'svg' && svgRef) await exportSVG(svgRef, state, `${filename}.svg`, filter, options);
			// Direct download via jspdf. The Berkas → Cetak command remains window.print().
			if (format === 'pdf' && svgRef) await (exportPDF(svgRef, state, `${filename}.pdf`, filter, options));
			if (format === 'json') exportJSON(state, `${filename}.json`);
			if (format === 'dsl') exportDSL(serializeToText(state, diagramType, baseTitle), `${filename}.dsl`);
			setShowExportModal(false);
		} catch (error) {
			const message = String(error?.message || 'Ekspor gagal. Coba lagi.');
			setExportError(message);
			window.__gradiol_toast?.(message, 'error');
			console.error('Ekspor gagal', error);
		}
	}

	async function handleCopyImage() {
		if (!svgRef) return;
		const full = getPageScopedState(documentStore.get(), pageStore.get());
		const subset = exportSelectionOnly ? selectionExportState(full, selection) : null;
		if (!hasExportContent(subset ? subset.state : full)) {
			setExportError('Diagram kosong. Tambahkan simpul sebelum menyalin gambar.');
			return;
		}
		const ok = await copyImageToClipboard(
			svgRef,
			subset ? subset.state : full,
			subset ? subset.selection : null,
			{ scale: exportScale, background: exportBackground, margin: exportMargin }
		);
		window.__gradiol_toast?.(
			ok ? 'Gambar disalin ke clipboard' : 'Clipboard gambar tidak didukung browser ini',
			ok ? 'success' : 'error'
		);
	}

	function fitNodes(nodes, edges = []) {
		const state = documentStore.get();
		const boxes = nodes.map((node) => getNodeBounds(node));
		// Edge-only selections still have a meaningful fit target: their endpoints.
		(edges ?? []).forEach((edge) => {
			const source = state.nodes.find((node) => node.id === edge.source);
			const target = state.nodes.find((node) => node.id === edge.target);
			if (source) boxes.push(getNodeBounds(source));
			if (target) boxes.push(getNodeBounds(target));
			(edge.waypoints ?? []).forEach((point) => boxes.push({ x: point.x, y: point.y, right: point.x, bottom: point.y }));
		});
		if (boxes.length === 0) {
			canvasStore.reset();
			return;
		}
		const bounds = boxes.reduce((acc, box) => ({
			minX: Math.min(acc.minX, box.x),
			minY: Math.min(acc.minY, box.y),
			maxX: Math.max(acc.maxX, box.right),
			maxY: Math.max(acc.maxY, box.bottom)
		}), { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity });
		const rect = svgRef?.getBoundingClientRect?.();
		const width = rect?.width || window.innerWidth;
		const height = rect?.height || window.innerHeight;
		const contentWidth = Math.max(1, bounds.maxX - bounds.minX);
		const contentHeight = Math.max(1, bounds.maxY - bounds.minY);
		const k = Math.min((width - 80) / contentWidth, (height - 80) / contentHeight, MAX_ZOOM);
		const scale = Math.max(0.1, k);
		canvasStore.set({
			k: scale,
			x: (width - contentWidth * scale) / 2 - bounds.minX * scale,
			y: (height - contentHeight * scale) / 2 - bounds.minY * scale
		});
	}

	async function handleFullscreen() {
		try {
			if (document.fullscreenElement) {
				await document.exitFullscreen?.();
				setIsFullscreen(false);
			} else {
				await document.documentElement.requestFullscreen?.();
				setIsFullscreen(true);
			}
		} catch {
			// Fullscreen can be blocked by the browser; leave the editor usable.
		}
	}

	function handleTheme() {
		preferencesStore.save({ theme: preferences.theme === 'light' ? 'dark' : 'light' });
	}

	function togglePopover(id) {
		setOpenPopover((current) => (current === id ? null : id));
	}

	function resetRoute() {
		if (selection.edges.length === 0) return false;
		documentStore.clearEdgeFields(selection.edges, ['waypoints', 'waypoint']);
		return true;
	}

	function selectedDocEdges() {
		return doc.edges.filter((edge) => selection.edges.includes(edge.id));
	}

	function toggleEdgeField(field) {
		const edges = selectedDocEdges();
		if (edges.length === 0) return false;
		const read = field === 'labelAuto'
			? (edge) => edge.labelAuto !== false
			: (edge) => edge[field] === true;
		const allOn = edges.every(read);
		return toggleEdgeFlag(field, !allOn);
	}

	function toggleEdgeAnimation() {
		const edges = selectedDocEdges();
		if (edges.length === 0) return false;
		const allOn = edges.every((edge) => edge.animated === true);
		return setEdgeAnimation(!allOn);
	}

	function requestDeleteSelection() {
		if (selection.nodes.length === 0 && selection.edges.length === 0) return false;
		setDeleteConfirmOpen(true);
		return true;
	}

	function handleCopyStyle() {
		const result = copyStyleSelection();
		if (result) setClipboardTick((tick) => tick + 1);
		return result;
	}

	function selectObjects(kind) {
		const scoped = getPageScopedState(doc, pageStore.get());
		if (kind === 'edges') selectionStore.selectEdges(scoped.edges.map((edge) => edge.id));
		else selectionStore.selectNodes(scoped.nodes.map((node) => node.id));
		return true;
	}

	const actions = {
		save: handleSave,
		renameDocument: () => { setTitleInput(title); setEditingTitle(true); return true; },
		duplicateDocument: () => { onDuplicateDocument?.(); return true; },
		setDiagramType: (nextType) => onDiagramTypeChange?.(nextType),
		openVersionHistory: () => onToggleVersionHistory?.(),
		openImport: () => setShowImportModal(true),
		openAsciiImport: () => setShowAsciiModal(true),
		openForeignImport: () => setShowForeignImportModal(true),
		openExport: () => { setExportSelectionOnly(false); setShowExportModal(true); },
		openExportSelection: () => { setExportSelectionOnly(true); setShowExportModal(true); },
		printDiagram: () => window.print(),
		openFind: () => setShowFind(true),
		openTemplates: () => { setShowTemplateModal(true); return true; },
		openCommandPalette: () => setShowCommandPalette(true),
		openShortcuts: () => setShowShortcutSheet(true),
		togglePresentation: () => window.dispatchEvent(new CustomEvent('gradiol:presentation-command')),
		goDashboard: () => { window.location.href = backHref; },
		undo,
		redo,
		deleteSelection: requestDeleteSelection,
		duplicateSelection,
		cut: cutSelection,
		copy: copySelection,
		copyStyle: handleCopyStyle,
		paste: pasteClipboard,
		pasteStyle: pasteStyleSelection,
		toggleEdgeSketch: () => toggleEdgeField('sketch'),
		toggleEdgeShadow: () => toggleEdgeField('shadow'),
		toggleEdgeFollowEnd: () => toggleEdgeField('followEnd'),
		toggleEdgeLabelAuto: () => toggleEdgeField('labelAuto'),
		toggleEdgeAnimation,
		selectAll: selectAllObjects,
		selectSameType,
		nudge: nudgeSelection,
		cycle: cycleSelection,
		editText: () => window.dispatchEvent(new CustomEvent('gradiol:edit-text')),
		editLink: () => window.dispatchEvent(new CustomEvent('gradiol:edit-link')),
		selectNodes: () => selectObjects('nodes'),
		selectEdges: () => selectObjects('edges'),
		clearSelection: () => { selectionStore.clear(); return true; },
		editTooltip: () => window.dispatchEvent(new CustomEvent('gradiol:edit-field', { detail: { field: 'tooltip' } })),
		editProperties: () => window.dispatchEvent(new CustomEvent('gradiol:edit-field', { detail: { field: 'properties' } })),
		align: alignSelected,
		distribute: distributeSelected,
		moveFront: () => moveSelected('front'),
		moveBack: () => moveSelected('back'),
		stepUp: () => stepSelected('up'),
		stepDown: () => stepSelected('down'),
		rotate: rotateSelected,
		flipH: () => flipSelected('flipH'),
		flipV: () => flipSelected('flipV'),
		group: groupSelected,
		ungroup: ungroupSelected,
		hide: hideSelected,
		lock: lockSelected,
		autoLayout: () => applyAutoLayout(layoutType),
		toggleToolbar: onToggleToolbar,
		toggleShapePanel: onToggleShapePanel,
		toggleFormatPanel: onToggleFormatPanel,
		toggleDslPanel: onToggleDslPanel,
		toggleMinimap: onToggleMinimap,
		toggleGrid: () => preferencesStore.save({ gridVisible: preferences.gridVisible === false }),
		toggleSnap: () => preferencesStore.save({ snapToGrid: preferences.snapToGrid !== true }),
		toggleLayers: onToggleLayers,
		toggleFullscreen: handleFullscreen,
		toggleTheme: handleTheme,
		toggleAutoSave: () => preferencesStore.save({ autoSave: preferences.autoSave === false }),
		openSettings: () => setShowSettings(true),
		openQuickGuide: () => setShowQuickGuide(true),
		openAbout: () => setShowAbout(true),
		toggleSmartGuides: () => preferencesStore.save({ smartGuides: preferences.smartGuides === false }),
		toggleStatusBar: () => preferencesStore.save({ statusBarVisible: preferences.statusBarVisible === false }),
		zoomIn: () => zoomTo(Math.min(canvas.k + 0.25, MAX_ZOOM)),
		zoomOut: () => zoomTo(Math.max(canvas.k - 0.25, MIN_ZOOM)),
		zoomReset: () => zoomTo(1),
		zoomFit: () => fitNodes(documentStore.get().nodes, documentStore.get().edges),
		zoomFitSelection: () => fitNodes(
			documentStore.get().nodes.filter((node) => selection.nodes.includes(node.id)),
			documentStore.get().edges.filter((edge) => selection.edges.includes(edge.id))
		),
		toggleWaypointMode: () => preferencesStore.save({ waypointMode: preferences.waypointMode !== true }),
		applyNodeFill: (value) => { applyNodeStyle({ fill: value }); setOpenPopover(null); },
		applyNodeStroke: (value) => { applyNodeStyle({ stroke: value }); setOpenPopover(null); },
		applyEdgeStroke: (value) => { applyEdgeStyle({ stroke: value }); setOpenPopover(null); },
		toggleShadow: (value) => { toggleNodeShadow(value); setOpenPopover(null); },
		insertShape,
		setEdgeType,
		resetRoute
	};

	const context = {
		actions,
		state: {
			canUndo: history.canUndo,
			canRedo: history.canRedo,
			hasSelection: selection.nodes.length > 0 || selection.edges.length > 0,
			hasEdges: selection.edges.length > 0,
			canStyleNodes,
			canArrangeEdges: canStyleEdges,
			canDuplicate: canStyleNodes || canStyleEdges,
			canStyleObjects: canStyleNodes || canStyleEdges,
			canPasteStyle,
			hasLockedEdges: selectedDocEdges().some((edge) => edge.locked === true),
			hasUnlockedEdges: selectedDocEdges().some((edge) => edge.locked !== true),
			canAlign,
			canDistribute,
			canPaste,
			hasObjects,
			nodeCount: doc.nodes.length,
			diagramType,
			shapePanelOpen,
			formatPanelOpen,
			dslPanelOpen,
			minimapOpen,
			layersPanelOpen,
			gridVisible: preferences.gridVisible !== false,
			snapToGrid: preferences.snapToGrid === true,
			waypointMode: preferences.waypointMode === true,
			toolbarCollapsed,
			fullscreen: isFullscreen,
			theme: preferences.theme,
			autoSave: preferences.autoSave !== false,
			helpExtras: true
		}
	};
	const fire = (id) => runCommand(id, context);

	useEffect(() => {
		function onContextMenu(event) {
			if (!event.target?.closest?.('.editor-canvas-surface')) return;
			event.preventDefault();
			const edgeId = event.target.closest('[data-gradiol-edge-id]')?.getAttribute('data-gradiol-edge-id');
			const nodeId = event.target.closest('[data-gradiol-node-id]')?.getAttribute('data-gradiol-node-id');
			if (edgeId) {
				if (!selectionStore.get().edges.includes(edgeId)) selectionStore.selectEdge(edgeId);
				setContextMenu({ x: event.clientX, y: event.clientY, kind: 'edge' });
				return;
			}
			if (nodeId) {
				if (!selectionStore.get().nodes.includes(nodeId)) selectionStore.selectNode(nodeId);
				setContextMenu({ x: event.clientX, y: event.clientY, kind: 'node' });
				return;
			}
			setContextMenu({ x: event.clientX, y: event.clientY, kind: 'canvas' });
		}
		document.addEventListener('contextmenu', onContextMenu);
		return () => document.removeEventListener('contextmenu', onContextMenu);
	}, []);

	function handleToolRowKeyDown(event) {
		if (event.target?.closest?.('input, select, textarea, [contenteditable="true"]')) return;
		const button = event.target?.closest?.('button, [role="button"]');
		if (!button || !event.currentTarget?.contains?.(button)) return;
		const step = arrowStep(event.key);
		if (step === 0) return;
		const buttons = Array.from(event.currentTarget.querySelectorAll(FOCUSABLE_BUTTON_SELECTOR));
		const index = buttons.indexOf(button);
		if (index < 0) return;
		event.preventDefault();
		buttons[nextArrowIndex(buttons.length, index, step)]?.focus();
	}

	let saveLabel = null;
	if (isSaving) saveLabel = 'Menyimpan...';
	else if (isDirty) saveLabel = 'Belum disimpan';
	else if (lastSavedAt) saveLabel = 'Tersimpan';

	return (
		<div className="editor-toolbar-shell">
			<div className="editor-header-row">
				<div className="editor-toolbar-left flex min-w-0 items-center gap-3">
					<a href={backHref} className="editor-back-button" aria-label="Kembali ke Dashboard" data-testid="editor-header-back">
						<Icon path="M15 19 8 12l7-7" />
					</a>
					<span className="editor-breadcrumb" data-testid="editor-header-breadcrumb">Dashboard</span>
					<div className="min-w-0">
						<div className="flex items-center gap-3">
							{editingTitle ? (
								<input ref={titleInputRef} type="text" value={titleInput} onChange={(e) => setTitleInput(e.target.value)} onBlur={handleTitleSave} onKeyDown={(e) => { if (e.key === 'Enter') handleTitleSave(); }} className="editor-title-input field-sm min-w-[220px]" aria-label="Nama dokumen" data-testid="editor-header-title" />
							) : (
								<button className="editor-title-button" aria-label={`Nama dokumen: ${title}`} data-testid="editor-header-title" onClick={() => { setEditingTitle(true); setTitleInput(title); }}>{title}</button>
							)}
							<span className="editor-type-chip" data-testid="editor-header-type-chip">{diagramType}</span>
							{saveLabel ? (
								<button
									type="button"
									className={`editor-save-state ${isSaving ? 'is-saving' : isDirty ? 'is-dirty' : 'is-saved'}`}
									title={isDirty && !isSaving ? 'Klik untuk menyimpan' : undefined}
									disabled={isSaving}
									onClick={() => { if (isDirty && !isSaving) handleSave(); }}
								>
									{saveLabel}
								</button>
							) : null}
						</div>
					</div>
				</div>

				<MenuBar context={context} />

				<div className="editor-toolbar-right flex items-center gap-3">
					<button
						type="button"
						className={`editor-comments-toggle inline-flex flex-row flex-nowrap shrink-0 whitespace-nowrap${commentsOpen ? ' is-active' : ''}`}
						onClick={onToggleComments}
						title="Komentar & chat dokumen"
						aria-label={`Komentar & chat dokumen${openCommentCount > 0 ? ` (${openCommentCount} terbuka)` : ''}`}
						aria-pressed={commentsOpen}
						data-testid="editor-toolbar-comments"
					>
						<Icon path="M21 12a8 8 0 0 1-8 8H5l2.5-2.5A8 8 0 1 1 21 12Z" />
						<span>Komentar</span>
						{openCommentCount > 0 ? <span className="editor-comments-badge">{openCommentCount}</span> : null}
					</button>
					<ConnectionStatus />
					<PresenceBar />
					<Button variant="secondary" size="sm" className="editor-export-button" title="Ekspor Diagram" data-testid="editor-export-button" onClick={() => { setExportSelectionOnly(false); setShowExportModal(true); }}>
						<Icon path="M12 4v12m0 0-4-4m4 4 4-4M4 16v1a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-1" />
						<span>Ekspor</span>
					</Button>
					<Button variant="accent" size="sm" data-testid="editor-save-button" onClick={handleSave} disabled={isSaving}>{isSaving ? 'Menyimpan...' : 'Simpan'}</Button>
				</div>
			</div>

			{toolbarCollapsed ? null : (
			<div className="editor-tool-row flex items-center justify-between gap-3 border-t" onKeyDown={handleToolRowKeyDown}>
				<div className="editor-toolbar-center flex items-center gap-2">
					<div className="editor-control-group">
						<div className="editor-popover-anchor">
							<IconButton title="Sisip bentuk" testId="editor-toolbar-insert" onClick={() => togglePopover('insert')}><Icon path="M12 5v14M5 12h14" /></IconButton>
							{openPopover === 'insert' ? (
								<div className="editor-control-popover" role="group" aria-label="Sisip bentuk">
									<span className="editor-mini-label">Sisip bentuk</span>
									<div className="editor-quick-shapes mt-2">
										{QUICK_SHAPES.map((shape) => (
											<button key={shape.type} type="button" className="editor-quick-shape" data-testid={`editor-quick-shape-${shape.type}`} onClick={() => { actions.insertShape(shape.type, shape.label); setOpenPopover(null); }}>
												{shape.label}
											</button>
										))}
									</div>
								</div>
							) : null}
						</div>
						<IconButton title="Panel Bentuk" testId="editor-toolbar-shape-panel" onClick={() => fire('view.shapePanel')}><Icon path="M4 5h16v14H4zM9 5v14" /></IconButton>
						<IconButton title="Palet perintah (Ctrl+K)" testId="editor-toolbar-command-palette" onClick={() => fire('extra.commandPalette')}><Icon path="M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12Zm5 11 4 4" /></IconButton>
						<IconButton title="Urungkan (Ctrl+Z)" testId="editor-toolbar-undo" onClick={() => fire('edit.undo')} disabled={!history.canUndo}><Icon path="M9 10H5m0 0 3-3m-3 3 3 3m1 7a8 8 0 1 0 0-16h-1" /></IconButton>
						<IconButton title="Ulangi (Ctrl+Shift+Z)" testId="editor-toolbar-redo" onClick={() => fire('edit.redo')} disabled={!history.canRedo}><Icon path="M15 10h4m0 0-3-3m3 3-3 3m-1 7a8 8 0 1 1 0-16h1" /></IconButton>
						<IconButton title="Duplikat (Ctrl+D)" testId="editor-toolbar-duplicate" onClick={() => fire('edit.duplicate')} disabled={!context.state.hasSelection}><Icon path="M8 8h11v11H8zM5 16V5h11" /></IconButton>
						<IconButton title="Hapus (Delete)" testId="editor-toolbar-delete" onClick={() => fire('edit.delete')} disabled={!context.state.hasSelection}><Icon path="M19 7l-.867 12.142A2 2 0 0 1 16.138 21H7.862a2 2 0 0 1-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v3M4 7h16" /></IconButton>
						<IconButton title="Potong (Ctrl+X)" testId="editor-toolbar-cut" onClick={() => fire('edit.cut')} disabled={!context.state.hasSelection}><Icon path="M6 6h12v12H6zM9 9h6M9 12h6M9 15h4" /></IconButton>
						<IconButton title="Salin (Ctrl+C)" testId="editor-toolbar-copy" onClick={() => fire('edit.copy')} disabled={!context.state.hasSelection}><Icon path="M8 8h11v11H8zM5 16V5h11" /></IconButton>
						<IconButton title="Tempel (Ctrl+V)" testId="editor-toolbar-paste" onClick={() => fire('edit.paste')} disabled={!canPaste}><Icon path="M7 7h9v10H7zM4 10V4h10" /></IconButton>
						<IconButton title="Pilih semua (Ctrl+A)" testId="editor-toolbar-select-all" onClick={() => fire('edit.selectAll')} disabled={!hasObjects}><Icon path="M4 4h16v16H4zM4 9h16M4 15h16" /></IconButton>
					</div>

					<span className="editor-tool-divider" aria-hidden="true"></span>

					<div className="editor-control-group">
						<div className="editor-popover-anchor">
							<IconButton title="Warna isi & garis" onClick={() => togglePopover('nodeStyle')} disabled={!canStyleNodes}><Icon path="M12 3a9 9 0 1 0 0 18h1.5a2.5 2.5 0 0 0 0-5H12a3 3 0 0 1 0-6h5a4 4 0 0 0 4-4A3 3 0 0 0 18 3h-6z" /></IconButton>
							{openPopover === 'nodeStyle' && canStyleNodes ? (
								<div className="editor-control-popover" role="group" aria-label="Warna isi & garis">
									<span className="editor-mini-label">Isi</span>
									<div className="editor-swatch-group mt-1">
										{NODE_PALETTE.map((color) => (
											<button key={`fill-${color.id}`} type="button" className={`editor-swatch editor-swatch--${color.id}`} style={{ background: color.token }} title={`Isi: ${color.name}`} aria-label={`Isi: ${color.name}`} onClick={() => actions.applyNodeFill(color.token)} />
										))}
									</div>
									<span className="editor-mini-label mt-2">Garis</span>
									<div className="editor-swatch-group mt-1">
										{NODE_PALETTE.map((color) => (
											<button key={`stroke-${color.id}`} type="button" className={`editor-swatch editor-swatch--${color.id}`} style={{ borderColor: color.token }} title={`Garis: ${color.name}`} aria-label={`Garis: ${color.name}`} onClick={() => actions.applyNodeStroke(color.token)} />
										))}
									</div>
									<button type="button" className="editor-popover-action mt-2" onClick={() => actions.toggleShadow(!selection.nodes.some((id) => Boolean(doc.nodes.find((node) => node.id === id)?.style?.shadow)))}>Bayangan</button>
								</div>
							) : null}
						</div>
						<div className="editor-popover-anchor">
							<IconButton title="Gaya sambungan" onClick={() => togglePopover('edgeStyle')} disabled={!canStyleEdges}><Icon path="M4 18 20 6M4 18l5-1M4 18l1-5" /></IconButton>
							{openPopover === 'edgeStyle' && canStyleEdges ? (
								<div className="editor-control-popover" role="group" aria-label="Gaya sambungan">
									<span className="editor-mini-label">Warna garis</span>
									<div className="editor-swatch-group mt-1">
										{NODE_PALETTE.map((color) => (
											<button key={`edge-${color.id}`} type="button" className={`editor-swatch editor-swatch--${color.id}`} style={{ borderColor: color.token }} title={`Garis: ${color.name}`} aria-label={`Garis: ${color.name}`} onClick={() => actions.applyEdgeStroke(color.token)} />
										))}
									</div>
									<span className="editor-mini-label mt-2">Jenis sambungan</span>
									<select className="editor-compact-select mt-1" aria-label="Jenis sambungan" onChange={(event) => { actions.setEdgeType(event.target.value); setOpenPopover(null); }} defaultValue="">
										<option value="" disabled>Pilih jenis</option>
										{EDGE_TYPES.filter((type) => !type.aliasOf).map((type) => (
											<option key={type.id} value={type.id}>{type.name}</option>
										))}
									</select>
									<button type="button" className="editor-popover-action mt-2" onClick={() => { actions.resetRoute(); setOpenPopover(null); }}>Reset rute</button>
								</div>
							) : null}
						</div>
						<IconButton title={context.state.waypointMode ? 'Nonaktifkan waypoint' : 'Klik edge untuk menambah waypoint'} onClick={() => fire('view.waypoints')}><Icon path="M6 6h.01M12 12h.01M18 18h.01M6 6l12 12" /></IconButton>
					</div>

					<span className="editor-tool-divider" aria-hidden="true"></span>

					<div className="editor-control-group">
						<div className="editor-popover-anchor">
							<IconButton title="Susun objek" onClick={() => togglePopover('arrange')} disabled={!canStyleNodes}><Icon path="M12 3 3 8l9 5 9-5-9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5" /></IconButton>
							{openPopover === 'arrange' && canStyleNodes ? (
								<div className="editor-control-popover editor-arrange-popover" role="group" aria-label="Susun objek">
									<span className="editor-mini-label">Urutan & transformasi</span>
									{ARRANGE_TOOLBAR_COMMANDS.map((id) => {
										const command = getCommand(id);
										const disabled = !command || !command.enabled(context);
										return (
											<button
												key={id}
												type="button"
												className="editor-popover-action"
												disabled={disabled}
												aria-disabled={disabled}
												aria-label={command?.label ?? id}
												onClick={() => { fire(id); setOpenPopover(null); }}
											>
												{command?.label ?? id}
											</button>
										);
									})}
								</div>
							) : null}
						</div>
						<IconButton title="Bawa ke depan" testId="editor-toolbar-front" onClick={() => fire('arrange.front')} disabled={!canStyleNodes}><Icon path="M4 4h9v9H4zM11 11h9v9h-9z" /></IconButton>
						<IconButton title="Kirim ke belakang" testId="editor-toolbar-back" onClick={() => fire('arrange.back')} disabled={!canStyleNodes}><Icon path="M9 9h9v9H9zM4 4h9v9H4z" /></IconButton>
					</div>

					<span className="editor-tool-divider" aria-hidden="true"></span>

					<div className="editor-control-group">
						<IconButton title="Rata kiri" onClick={() => fire('arrange.alignLeft')} disabled={!canAlign}><Icon path="M5 5v14M9 7h10M9 12h7M9 17h10" /></IconButton>
						<IconButton title="Rata tengah" onClick={() => fire('arrange.alignCenter')} disabled={!canAlign}><Icon path="M12 5v14M6 7h12M8 12h8M6 17h12" /></IconButton>
						<IconButton title="Rata kanan" onClick={() => fire('arrange.alignRight')} disabled={!canAlign}><Icon path="M19 5v14M5 7h10M8 12h7M5 17h10" /></IconButton>
						<IconButton title="Rata atas" onClick={() => fire('arrange.alignTop')} disabled={!canAlign}><Icon path="M5 5h14M7 9v10M12 9v7M17 9v10" /></IconButton>
						<IconButton title="Rata tengah vertikal" onClick={() => fire('arrange.alignMiddle')} disabled={!canAlign}><Icon path="M12 5h14M7 9v10M12 12v7M17 9v10" /></IconButton>
						<IconButton title="Rata bawah" onClick={() => fire('arrange.alignBottom')} disabled={!canAlign}><Icon path="M19 5h14M7 5v10M12 12v7M17 5v10" /></IconButton>
					</div>

					<span className="editor-tool-divider" aria-hidden="true"></span>

					<div className="editor-control-group">
						<IconButton title="Distribusi horizontal" onClick={() => fire('arrange.distributeH')} disabled={!canDistribute}><Icon path="M3 4v16M21 4v16M8 9h8M8 15h8" /></IconButton>
						<IconButton title="Distribusi vertikal" onClick={() => fire('arrange.distributeV')} disabled={!canDistribute}><Icon path="M4 3h16M4 21h16M9 8v8M15 8v8" /></IconButton>
					</div>

					<span className="editor-tool-divider" aria-hidden="true"></span>

					<div className="editor-control-group">
						<IconButton title="Terapkan tata letak otomatis" onClick={() => fire('arrange.autoLayout')} disabled={doc.nodes.length < 2}><Icon path="M4 6h16M4 12h10M4 18h13" /></IconButton>
						<select className="editor-compact-select" aria-label="Jenis tata letak otomatis" value={layoutType} onChange={(event) => { const next = normalizeLayoutType(event.target.value, layoutType); setLayoutType(next); writeUIPreferences({ layoutType: next }); }}>
							{AUTO_LAYOUT_TYPES.map((type) => (
								<option key={type.value} value={type.value}>{type.label}</option>
							))}
						</select>
					</div>

					<span className="editor-tool-divider" aria-hidden="true"></span>

					<div className="editor-control-group">
						<IconButton title="Perkecil" testId="editor-toolbar-zoom-out" onClick={() => fire('view.zoomOut')}><Icon path="M6 12h12" /></IconButton>
						<div className="editor-popover-anchor">
							<div className="editor-zoom-field">
								<input
									className="editor-zoom-input tabular-nums"
									aria-label="Tingkat zoom"
									data-testid="editor-toolbar-zoom-input"
									value={zoomInput}
									onChange={(event) => setZoomInput(event.target.value)}
									onBlur={applyZoomInput}
									onKeyDown={(event) => { if (event.key === 'Enter') { applyZoomInput(); event.currentTarget.blur(); } }}
								/>
								<button
									type="button"
									className="editor-zoom-percent"
									data-testid="editor-zoom-percent-reset"
									title="Atur zoom ke 100%"
									aria-label="Atur zoom ke 100%"
									onClick={() => fire('view.zoomReset')}
								>%</button>
							</div>
							{openPopover === 'zoom' ? (
								<div className="editor-control-popover" role="group" aria-label="Preset zoom">
									<span className="editor-mini-label">Preset zoom</span>
									<div className="editor-zoom-presets mt-2">
										{[0.5, 0.75, 1, 1.25, 1.5, 2].map((value) => (
											<button key={value} type="button" className="editor-popover-action" onClick={() => { handleZoomPreset(String(value)); setOpenPopover(null); }}>{Math.round(value * 100)}%</button>
										))}
										<button type="button" className="editor-popover-action" onClick={() => { handleZoomPreset('fit'); setOpenPopover(null); }}>Fit konten</button>
										<button type="button" className="editor-popover-action" disabled={!canStyleNodes} onClick={() => { handleZoomPreset('fit-selection'); setOpenPopover(null); }}>Fit seleksi</button>
									</div>
								</div>
							) : null}
						</div>
						<IconButton title="Preset zoom" onClick={() => togglePopover('zoom')}><Icon path="m6 9 6 6 6-6" /></IconButton>
						<IconButton title="Perbesar" testId="editor-toolbar-zoom-in" onClick={() => fire('view.zoomIn')}><Icon path="M12 6v12M6 12h12" /></IconButton>
						<IconButton title="Fit ke konten" testId="editor-toolbar-zoom-fit" onClick={() => fire('view.zoomFit')}><Icon path="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></IconButton>
					</div>
				</div>

				<div className="editor-toolbar-right flex items-center gap-2">
					<div className="editor-control-group editor-toolbar-tools hidden lg:flex">
						<IconButton title="Galeri Template" onClick={() => fire('file.templates')}><Icon path="M4 5h7v7H4zM13 5h7v4h-7zM13 11h7v8h-7zM4 14h7v5H4z" /></IconButton>
						<IconButton title="Impor Diagram ASCII" onClick={() => fire('file.importAscii')}><Icon path="M4 7h16M7 12h10M9 17h6" /></IconButton>
						<IconButton title="Impor Diagram" onClick={() => fire('file.import')}><Icon path="M12 16V4m0 0-4 4m4-4 4 4M4 16v1a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-1" /></IconButton>
						<IconButton title="Riwayat versi" onClick={() => fire('file.versionHistory')}><Icon path="M12 8v5l3 2m6-3a9 9 0 1 1-9-9" /></IconButton>
						<IconButton title="Panel Format" onClick={() => fire('view.formatPanel')}><Icon path="M4 5h16v14H4zM14 5v14" /></IconButton>
						{onToggleLayers ? (
							<IconButton title="Panel Lapisan" onClick={() => fire('view.layers')}><Icon path="M4 6h16M4 12h16M4 18h16" /></IconButton>
						) : null}
						<IconButton title="Layar penuh" testId="editor-toolbar-fullscreen" onClick={() => fire('view.fullscreen')}><Icon path="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></IconButton>
						<IconButton title="Tema terang / gelap" testId="editor-toolbar-theme" onClick={() => fire('view.theme')}><Icon path="M12 3a9 9 0 1 0 9 9h-9V3Z" /></IconButton>
						<IconButton title={toolbarCollapsed ? 'Tampilkan bilah alat' : 'Sembunyikan bilah alat'} onClick={() => fire('view.toggleToolbar')}><Icon path="M4 6h16M4 12h16M4 18h16" /></IconButton>
					</div>
				</div>
			</div>
			)}

			<Modal
				open={deleteConfirmOpen}
				onClose={() => setDeleteConfirmOpen(false)}
				title="Hapus objek terpilih?"
				size="sm"
			>
				<p className="text-sm text-[var(--text-muted)]">
					{selection.nodes.length + selectedDocEdges().filter((edge) => edge.locked !== true).length} objek akan dihapus. Edge yang terkunci tidak ikut terhapus.
				</p>
				<div className="editor-modal-actions">
					<button type="button" className="editor-secondary-action" onClick={() => setDeleteConfirmOpen(false)}>Batal</button>
					<button
						type="button"
						className="editor-secondary-action"
						data-testid="editor-delete-confirm"
						onClick={() => { deleteSelection(); setDeleteConfirmOpen(false); }}
					>
						Hapus
					</button>
				</div>
			</Modal>
			<ContextMenu menu={contextMenu} context={context} onClose={() => setContextMenu(null)} />

			<Modal open={showExportModal} title="Ekspor Diagram" onClose={() => setShowExportModal(false)} size="md">
				<div className="editor-modal-body">
					<label className="editor-export-toggle">
						<input
							type="checkbox"
							checked={exportSelectionOnly}
							onChange={(event) => setExportSelectionOnly(event.target.checked)}
							disabled={selection.nodes.length === 0 && selection.edges.length === 0}
							data-testid="editor-export-selection-only"
						/>
						Hanya objek terpilih ({selection.nodes.length + selection.edges.length})
					</label>
					<div className="editor-export-options" role="group" aria-label="Opsi ekspor">
						<label className="editor-mini-label">
							Skala
							<select
								className="field field-sm"
								value={exportScale}
								onChange={(event) => setExportScale(Number(event.target.value))}
								aria-label="Skala ekspor"
								data-testid="editor-export-scale"
							>
								<option value={1}>1x</option>
								<option value={2}>2x</option>
								<option value={3}>3x</option>
								<option value={4}>4x</option>
							</select>
						</label>
						<label className="editor-mini-label">
							Latar
							<select
								className="field field-sm"
								value={exportBackground}
								onChange={(event) => setExportBackground(event.target.value)}
								aria-label="Latar ekspor"
								data-testid="editor-export-background"
							>
								<option value="transparent">Transparan</option>
								<option value="white">Putih</option>
								<option value="theme">Ikuti tema</option>
							</select>
						</label>
						<label className="editor-mini-label">
							Margin
							<input
								type="number"
								className="field field-sm"
								min={0}
								max={200}
								value={exportMargin}
								onChange={(event) => setExportMargin(Number(event.target.value))}
								aria-label="Margin ekspor dalam piksel"
								data-testid="editor-export-margin"
							/>
						</label>
					</div>
					{exportError ? (
						<p className="editor-export-error" role="alert" data-testid="editor-export-error">{exportError}</p>
					) : null}
					<div className="editor-export-preview" data-testid="editor-export-preview-wrap">
						{exportPreview.error ? (
							<p className="editor-mini-label" role="alert">Pratinjau gagal: {exportPreview.error}</p>
						) : exportPreview.empty ? (
							<p className="editor-mini-label" data-testid="editor-export-empty">Diagram kosong. Tambahkan simpul sebelum mengekspor.</p>
						) : (
							<>
								<div
									className="editor-export-preview-image"
									role="img"
									aria-label="Pratinjau hasil ekspor"
									style={{ backgroundImage: `url("${exportPreview.url}")` }}
									data-testid="editor-export-preview"
								/>
								<div className="editor-export-preview-meta">
									<span data-testid="editor-export-hasil-piksel">{exportPreview.outputWidth}×{exportPreview.outputHeight} px</span>
									<span data-testid="editor-export-estimate">Perkiraan SVG ± {formatExportBytes(exportPreview.bytes)}</span>
								</div>
								{exportPreview.limited ? (
									<p className="editor-export-oversize" data-testid="editor-export-oversize">{exportPreview.notice}</p>
								) : null}
							</>
						)}
					</div>
					<p className="editor-mini-label">Opsi berlaku untuk PNG/JPG/WebP/SVG/PDF dan tidak mengubah dokumen. JPG tidak menyimpan transparansi; latar transparan dikomposit ke putih.</p>
					<div className="editor-export-grid" data-testid="editor-export-formats">
						{['png', 'jpg', 'webp', 'svg', 'pdf', 'json', 'dsl'].map((format) => (
							<button
								key={format}
								className="editor-export-card"
								data-testid={`editor-export-format-${format}`}
								aria-label={`Ekspor ${format.toUpperCase()}`}
								aria-pressed={format === exportFormat}
								onClick={() => handleExport(format)}
							>
								<div className="editor-export-name">{format === 'dsl' ? 'Teks DSL' : format.toUpperCase()}</div>
								<div className="editor-export-detail">{format === 'pdf' ? 'Unduh PDF langsung' : 'Format ekspor'}</div>
							</button>
						))}
					</div>
					<div className="editor-modal-actions">
						<button
							type="button"
							className="editor-secondary-action"
							onClick={handleCopyImage}
							data-testid="editor-export-copy-image"
							aria-label="Salin diagram sebagai gambar"
						>
							Salin sebagai gambar
						</button>
					</div>
				</div>
			</Modal>

			<ImportModal open={showImportModal} onClose={() => setShowImportModal(false)} />
			<AsciiImportModal open={showAsciiModal} onClose={() => setShowAsciiModal(false)} />
			<TemplateGalleryModal open={showTemplateModal} onClose={() => setShowTemplateModal(false)} />
			<ForeignImportModal open={showForeignImportModal} onClose={() => setShowForeignImportModal(false)} />
			<FindBar open={showFind} onClose={() => setShowFind(false)} />
			<CommandPalette open={showCommandPalette} context={context} onClose={() => setShowCommandPalette(false)} />
			<ShortcutSheet open={showShortcutSheet} onClose={() => setShowShortcutSheet(false)} />
			<SettingsModal open={showSettings} onClose={() => setShowSettings(false)} />
			<QuickGuideModal open={showQuickGuide} onClose={() => setShowQuickGuide(false)} />
			<AboutModal open={showAbout} onClose={() => setShowAbout(false)} />
		</div>
	);
}
