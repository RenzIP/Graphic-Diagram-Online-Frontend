'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { ALL_SHAPE_REGISTRIES } from '../../lib/utils/constants.js';
import { documentStore } from '../../lib/stores/document.js';
import { selectionStore } from '../../lib/stores/selection.js';
import { canvasStore } from '../../lib/stores/canvas.js';
import { createNodeFromShape, getDefaultNodeSize } from '../../lib/utils/nodes.js';
import { EXTRA_LABELS, SHAPE_ALIASES, SHAPE_ICON_PATHS } from '../../lib/utils/shapeRegistry.js';
import { DEFAULT_UI_PREFERENCES, getUIPreference, writeUIPreferences } from '../../lib/editor/uiPreferences.js';
import { applyDefaultNodeStyle } from '../../lib/editor/stylePresets.js';
import {
	buildScratchpadEntry,
	buildShapeDragPayload,
	deriveDiagramShapes,
	getViewportCenterPoint,
	matchesShapeQuery,
	normalizeScratchpad,
	normalizeShapeTypes,
	pushRecentShape,
	resolveCategorySearch,
	restoreScratchpadNode,
	selectCategoryShapes,
	SHAPE_CATEGORY_NAMES,
	SHAPE_CATEGORY_ORDER,
	toggleExpanded,
	toggleFavoriteShape,
	toggleLibrary,
	visibleCategoriesForQuery
} from '../../lib/editor/shapeLibrary.js';
import Modal from '../ui/Modal.js';
import ShapeScratchpad from './ShapeScratchpad.js';

/* Display-only labels. Shape types and stored node labels are left untouched. */
const SHAPE_LABELS = {
	Rectangle: 'Persegi',
	Rounded: 'Persegi bulat',
	Ellipse: 'Elips',
	Triangle: 'Segitiga',
	Diamond: 'Belah ketupat',
	Parallelogram: 'Jajaran genjang',
	Hexagon: 'Heksagon',
	Octagon: 'Oktagon',
	Trapezoid: 'Trapesium',
	Star: 'Bintang',
	Cloud: 'Awan',
	Note: 'Catatan',
	Callout: 'Gelembung',
	Cylinder: 'Silinder',
	Cube: 'Kubus',
	Cross: 'Palang',
	Text: 'Teks',
	'Start / End': 'Awal / Akhir',
	Process: 'Proses',
	Decision: 'Keputusan',
	Terminator: 'Terminator',
	'Input / Output': 'Input / output',
	'Manual Input': 'Input manual',
	'Manual Op': 'Operasi manual',
	Preparation: 'Persiapan',
	Delay: 'Jeda',
	Display: 'Tampilan',
	Document: 'Dokumen',
	'Multi-Document': 'Beberapa dokumen',
	Database: 'Basis data',
	'Internal Storage': 'Penyimpanan internal',
	Collate: 'Gabung',
	'Off-Page Connector': 'Konektor luar halaman',
	Actor: 'Aktor',
	'Use Case': 'Kasus penggunaan',
	Class: 'Kelas',
	Interface: 'Antarmuka',
	Package: 'Paket',
	Object: 'Objek',
	Entity: 'Entitas',
	'Weak Entity': 'Entitas lemah',
	Attribute: 'Atribut',
	Relationship: 'Relasi',
	'Start Event': 'Event awal',
	Intermediate: 'Event antara',
	'End Event': 'Event akhir',
	Gateway: 'Gerbang',
	Task: 'Tugas',
	Server: 'Server',
	'DB Server': 'Server basis data',
	'Left Arrow': 'Panah kiri',
	'Right Arrow': 'Panah kanan'
};

const ALL_SHAPE_LABELS = { ...SHAPE_LABELS, ...EXTRA_LABELS };
const displayLabel = (label) => ALL_SHAPE_LABELS[label] || label;
const ALL_SHAPE_LIST = Object.values(ALL_SHAPE_REGISTRIES).flat();
const SHAPE_LABEL_BY_TYPE = new Map(ALL_SHAPE_LIST.map((shape) => [shape.type, shape.label]));
const SHAPE_BY_TYPE = new Map(ALL_SHAPE_LIST.map((shape) => [shape.type, shape]));
const VALID_SHAPE_TYPES = new Set(SHAPE_BY_TYPE.keys());
const typeLabel = (type) => displayLabel(SHAPE_LABEL_BY_TYPE.get(type) ?? type);

/* Legacy icon defaults; SHAPE_ICON_PATHS below is the single source of truth. */
const SHAPE_ICONS = {
	process: 'M4 6h16v12H4z',
	rounded: 'M8 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z',
	ellipse: 'M12 6c4.4 0 8 2.7 8 6s-3.6 6-8 6-8-2.7-8-6 3.6-6 8-6Z',
	triangle: 'M12 5 21 19H3Z',
	diamond: 'M12 4 20 12 12 20 4 12Z',
	parallelogram: 'M8 6h12l-4 12H4Z',
	hexagon: 'M8 5h8l4 7-4 7H8l-4-7Z',
	octagon: 'M9 5h6l4 4v6l-4 4H9l-4-4V9Z',
	trapezoid: 'M7 6h10l3 12H4Z',
	star: 'M12 4l2.4 5 5.6.5-4.2 3.7 1.3 5.5L12 15.8 7 18.7l1.3-5.5L4 9.5 9.6 9Z',
	cloud: 'M7 17h10a4 4 0 0 0 .4-8A5.5 5.5 0 0 0 7 8.5 4.3 4.3 0 0 0 7 17Z',
	note: 'M6 5h9l4 4v10H6Z M15 5v4h4',
	callout: 'M5 5h14v10h-8l-4 4v-4H5Z',
	cylinder: 'M6 6c0-1.7 2.7-3 6-3s6 1.3 6 3v12c0 1.7-2.7 3-6 3s-6-1.3-6-3Z M6 6c0 1.7 2.7 3 6 3s6-1.3 6-3',
	cube: 'M12 3 4 7v10l8 4 8-4V7Z M4 7l8 4 8-4 M12 11v10',
	cross: 'M12 4v16M4 12h16',
	text: 'M5 6h14M12 6v13M9 19h6',
	'arrow-left': 'M20 12H5m0 0 5-5m-5 5 5 5',
	'arrow-right': 'M4 12h15m0 0-5-5m5 5-5 5',
	actor: 'M12 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z M8 20v-2a4 4 0 0 1 8 0v2 M6 10l-2 6m14-6 2 6',
	package: 'M12 3 4 7v10l8 4 8-4V7Z M4 7l8 4 8-4',
	'manual-input': 'M5 8h14v8H5Z M5 11h14',
	'manual-operation': 'M12 4v16M4 12h16M8 8l8 8M16 8l-8 8',
	preparation: 'M8 5h8l4 7-4 7H8l-4-7Z',
	delay: 'M5 12h4l2-6 3 12 2-6h3',
	display: 'M4 6h16v10H4Z M8 19h8',
	document: 'M6 4h9l4 4v12H6Z M15 4v4h4',
	'multi-document': 'M4 6h12v14H4Z M8 3h12v14',
	'internal-storage': 'M4 6h16v12H4Z M4 10h16 M8 14h8',
	collate: 'M5 7h6v10H5Z M13 7h6v10h-6Z M11 12h2',
	'off-page': 'M7 4h10v10H7z M12 14v6m0 0-3-3m3 3 3-3',
	server: 'M5 5h14v6H5z M5 13h14v6H5z M8 8h.01 M8 16h.01'
};

Object.assign(SHAPE_ICONS, {
	'start-end': SHAPE_ICONS.rounded,
	terminator: SHAPE_ICONS.rounded,
	decision: SHAPE_ICONS.diamond,
	usecase: SHAPE_ICONS.ellipse,
	class: SHAPE_ICONS.process,
	entity: SHAPE_ICONS.process,
	'weak-entity': SHAPE_ICONS.diamond,
	attribute: SHAPE_ICONS.ellipse,
	relationship: SHAPE_ICONS.diamond,
	'start-event': SHAPE_ICONS.ellipse,
	'intermediate-event': SHAPE_ICONS.ellipse,
	'end-event': SHAPE_ICONS.ellipse,
	gateway: SHAPE_ICONS.diamond,
	database: SHAPE_ICONS.cylinder
});

// One explicit icon table for every registered type. The pure registry also
// covers input-output/interface, which previously fell back to a rectangle.
Object.assign(SHAPE_ICONS, SHAPE_ICON_PATHS);

function ShapeIcon({ type }) {
	return (
		<svg viewBox="0 0 24 24" className="editor-shape-icon-svg" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
			<path d={SHAPE_ICONS[type] || SHAPE_ICONS.process} />
		</svg>
	);
}

function ShapeEntry({ shape, favorite, onAdd, onToggleFavorite, categoryKey }) {
	const size = getDefaultNodeSize(shape.type);
	const label = displayLabel(shape.label);
	const testId = categoryKey ? `editor-shape-${categoryKey}-${shape.type}` : `editor-shape-${shape.type}`;
	return (
		<div className="editor-shape-entry">
			<button
				type="button"
				className="editor-shape-button"
				data-testid={testId}
				onClick={() => onAdd(shape.type, shape.label)}
				title={`${label} — ${size.width} × ${size.height} px`}
				draggable
				onDragStart={(event) => event.dataTransfer?.setData('application/gradiol-node', buildShapeDragPayload(shape, size))}
			>
				<span className="editor-shape-icon"><ShapeIcon type={shape.type} /></span>
				<span className="editor-shape-label">{label}</span>
			</button>
			{onToggleFavorite ? (
				<button
					type="button"
					className={`editor-shape-favorite ${favorite ? 'is-active' : ''}`}
					data-testid={`editor-shape-favorite-${shape.type}`}
					onClick={() => onToggleFavorite(shape.type)}
					aria-pressed={Boolean(favorite)}
					aria-label={`${favorite ? 'Hapus' : 'Tambah'} ${label} ${favorite ? 'dari' : 'ke'} Favorit`}
					title={favorite ? 'Hapus dari Favorit' : 'Tambah ke Favorit'}
				>
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M12 3l2.7 5.5 6 .6-4.5 4.1 1.3 6-5.5-3-5.5 3 1.3-6-4.5-4.1 6-.6Z" />
					</svg>
				</button>
			) : null}
		</div>
	);
}

export default function EditorSidebar({ diagramType = 'flowchart', onKeyDown }) {
	const doc = useStore(documentStore);
	const searchInputRef = useRef(null);
	const [searchQuery, setSearchQuery] = useState('');
	// SSR and the first client pass must render the same tree. Local chrome
	// preferences are applied after mount, never during the initial render.
	const [expanded, setExpanded] = useState(() => ({ tools: false, diagram: true, general: true, [diagramType]: true, ...DEFAULT_UI_PREFERENCES.expandedCategories }));
	const [activeLibraries, setActiveLibraries] = useState(DEFAULT_UI_PREFERENCES.activeLibraries);
	const [scratchpad, setScratchpad] = useState(() => normalizeScratchpad(DEFAULT_UI_PREFERENCES.scratchpad));
	const [recent, setRecent] = useState(() => normalizeShapeTypes(DEFAULT_UI_PREFERENCES.recentShapes, VALID_SHAPE_TYPES));
	const [favorites, setFavorites] = useState(() => normalizeShapeTypes(DEFAULT_UI_PREFERENCES.favoriteShapes, VALID_SHAPE_TYPES, 24));
	const [showLibraryModal, setShowLibraryModal] = useState(false);

	useEffect(() => {
		setExpanded({ tools: false, diagram: true, general: true, [diagramType]: true, ...getUIPreference('expandedCategories', {}) });
		setActiveLibraries(getUIPreference('activeLibraries', null));
		setScratchpad(normalizeScratchpad(getUIPreference('scratchpad', [])));
		setRecent(normalizeShapeTypes(getUIPreference('recentShapes', []), VALID_SHAPE_TYPES));
		setFavorites(normalizeShapeTypes(getUIPreference('favoriteShapes', []), VALID_SHAPE_TYPES, 24));
	}, [diagramType]);

	const categoryKeys = useMemo(() => SHAPE_CATEGORY_ORDER.filter((key) => Array.isArray(ALL_SHAPE_REGISTRIES[key])), []);
	const matchesShape = (shape, needle) => matchesShapeQuery(shape, needle, SHAPE_ALIASES, (item) => item.label, (item) => displayLabel(item.label));
	// A query that names a library shows that whole library; other queries keep
	// the existing label/id/synonym filtering unchanged.
	const namedCategories = useMemo(() => resolveCategorySearch(searchQuery), [searchQuery]);
	const categoryShapes = useMemo(() => Object.fromEntries(categoryKeys.map((key) => [
		key,
		namedCategories?.includes(key)
			? ALL_SHAPE_REGISTRIES[key]
			: selectCategoryShapes(ALL_SHAPE_REGISTRIES, key, searchQuery, SHAPE_ALIASES, (item) => item.label, (item) => displayLabel(item.label))
	])), [categoryKeys, searchQuery, namedCategories]);
	const visibleKeys = useMemo(() => visibleCategoriesForQuery(categoryKeys, ALL_SHAPE_REGISTRIES, searchQuery, matchesShape), [categoryKeys, searchQuery]);
	// toggleLibrary stores the visible keys: null means all categories are visible.
	const libraryKeys = activeLibraries == null ? categoryKeys : categoryKeys.filter((key) => activeLibraries.includes(key));
	const diagramShapes = useMemo(() => deriveDiagramShapes(doc.nodes, typeLabel), [doc.nodes]);

	useEffect(() => {
		function focusSearch(event) {
			if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
			const target = event.target;
			if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable) return;
			event.preventDefault();
			searchInputRef.current?.focus();
		}
		window.addEventListener('keydown', focusSearch);
		return () => window.removeEventListener('keydown', focusSearch);
	}, []);

	useEffect(() => {
		if (!searchQuery) return;
		setExpanded((current) => Object.fromEntries([...Object.keys(current), ...visibleKeys].map((key) => [key, true])));
	}, [searchQuery, visibleKeys]);

	function toggleCategory(key) {
		setExpanded((current) => {
			const next = toggleExpanded(current, key);
			writeUIPreferences({ expandedCategories: next });
			return next;
		});
	}

	function setLibraryVisible(key, visible) {
		setActiveLibraries((current) => {
			const next = toggleLibrary(current, key, categoryKeys, !visible);
			writeUIPreferences({ activeLibraries: next });
			return next;
		});
	}

	const placementOffset = (doc.nodes.length % 5) * 24;
	const placement = { x: 200 + placementOffset, y: 150 + placementOffset };

	function canvasViewport() {
		if (typeof document === 'undefined') return null;
		const svg = document.querySelector('[role="application"][aria-label="Diagram Canvas"]');
		if (!svg || typeof svg.getBoundingClientRect !== 'function') return null;
		const rect = svg.getBoundingClientRect();
		if (!rect.width || !rect.height) return null;
		// canvasStore's pan is SVG-local (Canvas.screenToSvg subtracts rect.left/top),
		// so the viewport origin here must be the SVG origin, not the page origin.
		return { left: 0, top: 0, width: rect.width, height: rect.height };
	}

	function centerPointFor(type) {
		const viewport = canvasViewport();
		if (!viewport) return placement;
		return getViewportCenterPoint(getDefaultNodeSize(type), canvasStore.get(), viewport);
	}

	function recordRecent(type) {
		setRecent((current) => {
			const next = pushRecentShape(current, type, VALID_SHAPE_TYPES);
			writeUIPreferences({ recentShapes: next });
			return next;
		});
	}

	function addShape(type, label) {
		const node = applyDefaultNodeStyle(createNodeFromShape(type, label, centerPointFor(type)), getUIPreference('defaultNodeStyle', null));
		documentStore.addNode(node);
		recordRecent(type);
	}

	function addScratchpad(entry) {
		const node = applyDefaultNodeStyle(restoreScratchpadNode(entry, centerPointFor(entry.type)), getUIPreference('defaultNodeStyle', null));
		if (node) {
			documentStore.addNode(node);
			recordRecent(entry.type);
		}
	}

	function toggleFavorite(type) {
		setFavorites((current) => {
			const next = toggleFavoriteShape(current, type, VALID_SHAPE_TYPES, 24);
			writeUIPreferences({ favoriteShapes: next });
			return next;
		});
	}

	function clearRecent() {
		setRecent([]);
		writeUIPreferences({ recentShapes: [] });
	}

	function captureSelection() {
		const ids = new Set(selectionStore.get().nodes);
		const entries = doc.nodes.filter((node) => ids.has(node.id)).map(buildScratchpadEntry).filter(Boolean);
		if (entries.length === 0) return;
		setScratchpad((current) => {
			const next = normalizeScratchpad([...current, ...entries]);
			writeUIPreferences({ scratchpad: next });
			return next;
		});
	}

	function removeScratchpad(index) {
		setScratchpad((current) => {
			const next = normalizeScratchpad(current.filter((_, position) => position !== index));
			writeUIPreferences({ scratchpad: next });
			return next;
		});
	}

	function previewTitle(shape) {
		const size = getDefaultNodeSize(shape.type);
		return `${displayLabel(shape.label)} — ${size.width} × ${size.height} px`;
	}

	return (
		<aside className="editor-shape-sidebar z-10 flex h-full w-64 flex-col border-r select-none" aria-label="Panel Bentuk" data-testid="editor-shape-panel" onKeyDown={onKeyDown}>
			<div className="editor-shape-head">
				<h3 className="editor-section-label">Bentuk</h3>
				<div className="relative">
					<svg className="editor-search-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="m21 21-4.35-4.35m1.6-5.15a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z" />
					</svg>
					<input ref={searchInputRef} type="text" placeholder="Cari bentuk  /" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} className="editor-shape-search" aria-label="Cari bentuk" data-testid="editor-shape-search" />
				</div>
			</div>

			<div className="custom-scrollbar flex-1 overflow-y-auto">
				<ShapeScratchpad items={scratchpad} onCapture={captureSelection} onAdd={addScratchpad} onRemove={removeScratchpad} renderIcon={(type) => <ShapeIcon type={type} />} />

				{recent.length ? (
					<div className="editor-category">
						<div className="editor-scratchpad-head">
							<span>Terbaru</span>
							<button type="button" className="editor-scratchpad-capture" data-testid="editor-recent-clear" onClick={clearRecent}>Kosongkan</button>
						</div>
						<div className="editor-shape-grid">
							{recent.map((type) => {
								const shape = SHAPE_BY_TYPE.get(type);
								if (!shape) return null;
								return <ShapeEntry key={`recent-${type}`} shape={shape} favorite={favorites.includes(type)} onAdd={addShape} onToggleFavorite={toggleFavorite} />;
							})}
						</div>
					</div>
				) : null}

				{favorites.length ? (
					<div className="editor-category">
						<div className="editor-scratchpad-head">
							<span>Favorit</span>
							<span className="editor-category-count tabular-nums">{favorites.length}</span>
						</div>
						<div className="editor-shape-grid">
							{favorites.map((type) => {
								const shape = SHAPE_BY_TYPE.get(type);
								if (!shape) return null;
								return <ShapeEntry key={`favorite-${type}`} shape={shape} favorite onAdd={addShape} onToggleFavorite={toggleFavorite} />;
							})}
						</div>
					</div>
				) : null}

				<div className="editor-category" data-testid="editor-category-diagram">
					<button className="editor-category-button" onClick={() => toggleCategory('diagram')} aria-expanded={Boolean(expanded.diagram)}>
						<span>Dalam diagram ini <span className="editor-category-count tabular-nums">{diagramShapes.length}</span></span>
						<svg className={`editor-chevron ${expanded.diagram ? 'is-open' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="m6 9 6 6 6-6" />
						</svg>
					</button>
					{expanded.diagram ? diagramShapes.length ? (
						<div className="editor-shape-grid">
							{diagramShapes.map((shape) => {
								const size = getDefaultNodeSize(shape.type);
								return (
									<button
										key={shape.type}
										className="editor-shape-button"
										data-testid={`editor-shape-diagram-${shape.type}`}
										onClick={() => addShape(shape.type, shape.label)}
										draggable
										onDragStart={(event) => event.dataTransfer?.setData('application/gradiol-node', buildShapeDragPayload(shape, size))}
										title={`${shape.label} — ${size.width} × ${size.height} px (${shape.count} di dokumen)`}
									>
										<span className="editor-shape-icon"><ShapeIcon type={shape.type} /></span>
										<span className="editor-shape-label">{shape.label}</span>
									</button>
								);
							})}
						</div>
					) : <p className="editor-scratchpad-empty">Belum ada bentuk di dokumen.</p> : null}
				</div>

				<div className="editor-category" data-testid="editor-category-tools">
					<button className="editor-category-button" onClick={() => toggleCategory('tools')} aria-expanded={Boolean(expanded.tools)}>
						<span>Alat</span>
						<svg className={`editor-chevron ${expanded.tools ? 'is-open' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="m6 9 6 6 6-6" />
						</svg>
					</button>
					{expanded.tools ? (
						<div className="editor-shape-grid">
							<button
								className="editor-shape-button"
								data-testid="editor-shape-tools-text"
								onClick={() => addShape('text', 'Teks')}
								draggable
								onDragStart={(event) => event.dataTransfer?.setData('application/gradiol-node', buildShapeDragPayload({ type: 'text', label: 'Teks' }, getDefaultNodeSize('text')))}
								title={previewTitle({ type: 'text', label: 'Teks' })}
							>
								<span className="editor-shape-icon"><ShapeIcon type="text" /></span>
								<span className="editor-shape-label">Teks</span>
							</button>
						</div>
					) : null}
				</div>

				{libraryKeys.map((catKey) => (
					<div key={catKey} className="editor-category">
						<button className="editor-category-button" data-testid={`editor-shape-category-${catKey}`} onClick={() => toggleCategory(catKey)} aria-expanded={Boolean(expanded[catKey])}>
							<span>{SHAPE_CATEGORY_NAMES[catKey] || catKey} <span className="editor-category-count tabular-nums">{categoryShapes[catKey].length}</span></span>
							<svg className={`editor-chevron ${expanded[catKey] ? 'is-open' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
								<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="m6 9 6 6 6-6" />
							</svg>
						</button>
						{expanded[catKey] ? (
							<div className="editor-shape-grid">
								{categoryShapes[catKey].map((shape) => (
									<ShapeEntry
										key={`${catKey}-${shape.type}-${shape.label}`}
										shape={shape}
										categoryKey={catKey}
										favorite={favorites.includes(shape.type)}
										onAdd={addShape}
										onToggleFavorite={toggleFavorite}
									/>
								))}
							</div>
						) : null}
					</div>
				))}

				<button type="button" className="editor-more-shapes" onClick={() => setShowLibraryModal(true)}>+ Bentuk lainnya</button>
			</div>

			<Modal open={showLibraryModal} title="Bentuk lainnya" onClose={() => setShowLibraryModal(false)} size="md">
				<div className="editor-library-dialog">
					<p className="editor-library-note">Pilih library yang ingin ditampilkan di panel Bentuk. Pilihan disimpan di browser ini.</p>
					{categoryKeys.map((key) => (
						<label key={key} className="editor-library-row">
							<input type="checkbox" checked={activeLibraries == null || activeLibraries.includes(key)} onChange={(event) => setLibraryVisible(key, event.target.checked)} />
							<span>{SHAPE_CATEGORY_NAMES[key] || key}</span>
							<span className="editor-category-count tabular-nums">{ALL_SHAPE_REGISTRIES[key].length}</span>
						</label>
					))}
				</div>
			</Modal>
		</aside>
	);
}
