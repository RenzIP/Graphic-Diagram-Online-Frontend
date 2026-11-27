'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { NODE_SHAPES } from '../../lib/utils/constants.js';
import { documentStore } from '../../lib/stores/document.js';
import { selectionStore } from '../../lib/stores/selection.js';
import { createNodeFromShape, getDefaultNodeSize } from '../../lib/utils/nodes.js';
import { EXTRA_ICON_PATHS, EXTRA_LABELS } from '../../lib/utils/shapeRegistry.js';
import { getUIPreference, writeUIPreferences } from '../../lib/editor/uiPreferences.js';
import { applyDefaultNodeStyle } from '../../lib/editor/stylePresets.js';
import { buildScratchpadEntry, deriveDiagramShapes, filterShapeCategories, normalizeScratchpad, restoreScratchpadNode, SHAPE_CATEGORY_ORDER, toggleExpanded, toggleLibrary } from '../../lib/editor/shapeLibrary.js';
import Modal from '../ui/Modal.js';
import ShapeScratchpad from './ShapeScratchpad.js';

const CATEGORY_NAMES = {
	general: 'Dasar',
	flowchart: 'Flowchart',
	arrows: 'Konektor',
	uml: 'UML / Class / Sequence',
	erd: 'Entity Relation',
	bpmn: 'BPMN 2.0',
	network: 'Cloud / Jaringan'
};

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
const SHAPE_LABEL_BY_TYPE = new Map((NODE_SHAPES.all ?? []).map((shape) => [shape.type, shape.label]));
const typeLabel = (type) => displayLabel(SHAPE_LABEL_BY_TYPE.get(type) ?? type);

/* One monochrome 22px icon family drawn locally as SVG paths. */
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

// F2a icons are local 24px paths from the additive registry, never glyphs
// copied from a vendor set.
Object.assign(SHAPE_ICONS, EXTRA_ICON_PATHS);

function ShapeIcon({ type }) {
	return (
		<svg viewBox="0 0 24 24" className="editor-shape-icon-svg" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
			<path d={SHAPE_ICONS[type] || SHAPE_ICONS.process} />
		</svg>
	);
}

export default function EditorSidebar({ diagramType = 'flowchart' }) {
	const doc = useStore(documentStore);
	const searchInputRef = useRef(null);
	const [searchQuery, setSearchQuery] = useState('');
	const [expanded, setExpanded] = useState(() => ({ tools: false, diagram: true, general: true, [diagramType]: true, ...getUIPreference('expandedCategories', {}) }));
	const [activeLibraries, setActiveLibraries] = useState(() => getUIPreference('activeLibraries', null));
	const [scratchpad, setScratchpad] = useState(() => normalizeScratchpad(getUIPreference('scratchpad', [])));
	const [showLibraryModal, setShowLibraryModal] = useState(false);

	const categoryKeys = useMemo(() => SHAPE_CATEGORY_ORDER.filter((key) => Array.isArray(NODE_SHAPES[key])), []);
	const matchesShape = (shape, needle) => displayLabel(shape.label).toLowerCase().includes(needle);
	const visibleKeys = useMemo(() => filterShapeCategories(categoryKeys, NODE_SHAPES, searchQuery, matchesShape), [categoryKeys, searchQuery]);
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
			const next = toggleLibrary(current, key, categoryKeys, visible);
			writeUIPreferences({ activeLibraries: next });
			return next;
		});
	}

	const placementOffset = (doc.nodes.length % 5) * 24;
	const placement = { x: 200 + placementOffset, y: 150 + placementOffset };

	function addShape(type, label) {
		const node = applyDefaultNodeStyle(createNodeFromShape(type, label, placement), getUIPreference('defaultNodeStyle', null));
		documentStore.addNode(node);
	}

	function addScratchpad(entry) {
		const node = applyDefaultNodeStyle(restoreScratchpadNode(entry, placement), getUIPreference('defaultNodeStyle', null));
		if (node) documentStore.addNode(node);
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
		<aside className="editor-shape-sidebar z-10 flex h-full w-64 flex-col border-r select-none">
			<div className="editor-shape-head">
				<h3 className="editor-section-label">SHAPES</h3>
				<div className="relative">
					<svg className="editor-search-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="m21 21-4.35-4.35m1.6-5.15a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z" />
					</svg>
					<input ref={searchInputRef} type="text" placeholder="Cari bentuk  /" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} className="editor-shape-search" aria-label="Cari bentuk" />
				</div>
			</div>

			<div className="custom-scrollbar flex-1 overflow-y-auto">
				<ShapeScratchpad items={scratchpad} onCapture={captureSelection} onAdd={addScratchpad} onRemove={removeScratchpad} renderIcon={(type) => <ShapeIcon type={type} />} />

				<div className="editor-category">
					<button className="editor-category-button" onClick={() => toggleCategory('diagram')} aria-expanded={Boolean(expanded.diagram)}>
						<span>Dalam diagram ini <span className="editor-category-count tabular-nums">{diagramShapes.length}</span></span>
						<svg className={`editor-chevron ${expanded.diagram ? 'is-open' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="m6 9 6 6 6-6" />
						</svg>
					</button>
					{expanded.diagram ? diagramShapes.length ? (
						<div className="editor-shape-grid">
							{diagramShapes.map((shape) => (
								<button key={shape.type} className="editor-shape-button" onClick={() => addShape(shape.type, shape.label)} title={`${shape.label} (${shape.count} di dokumen)`}>
									<span className="editor-shape-icon"><ShapeIcon type={shape.type} /></span>
									<span className="editor-shape-label">{shape.label}</span>
								</button>
							))}
						</div>
					) : <p className="editor-scratchpad-empty">Belum ada bentuk di dokumen.</p> : null}
				</div>

				<div className="editor-category">
					<button className="editor-category-button" onClick={() => toggleCategory('tools')} aria-expanded={Boolean(expanded.tools)}>
						<span>Alat</span>
						<svg className={`editor-chevron ${expanded.tools ? 'is-open' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="m6 9 6 6 6-6" />
						</svg>
					</button>
					{expanded.tools ? (
						<div className="editor-shape-grid">
							<button className="editor-shape-button" onClick={() => addShape('text', 'Teks')} title={previewTitle({ type: 'text', label: 'Teks' })}>
								<span className="editor-shape-icon"><ShapeIcon type="text" /></span>
								<span className="editor-shape-label">Teks</span>
							</button>
						</div>
					) : null}
				</div>

				{libraryKeys.map((catKey) => (
					<div key={catKey} className="editor-category">
						<button className="editor-category-button" onClick={() => toggleCategory(catKey)} aria-expanded={Boolean(expanded[catKey])}>
							<span>{CATEGORY_NAMES[catKey] || catKey} <span className="editor-category-count tabular-nums">{NODE_SHAPES[catKey].length}</span></span>
							<svg className={`editor-chevron ${expanded[catKey] ? 'is-open' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
								<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="m6 9 6 6 6-6" />
							</svg>
						</button>
						{expanded[catKey] ? (
							<div className="editor-shape-grid">
								{(NODE_SHAPES[catKey] || []).filter((shape) => matchesShape(shape, searchQuery.toLowerCase())).map((shape) => (
									<button key={`${catKey}-${shape.type}-${shape.label}`} className="editor-shape-button" onClick={() => addShape(shape.type, shape.label)} title={previewTitle(shape)} draggable onDragStart={(event) => event.dataTransfer?.setData('application/gradiol-node', JSON.stringify({ type: shape.type, label: shape.label }))}>
										<span className="editor-shape-icon"><ShapeIcon type={shape.type} /></span>
										<span className="editor-shape-label">{displayLabel(shape.label)}</span>
									</button>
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
							<span>{CATEGORY_NAMES[key] || key}</span>
							<span className="editor-category-count tabular-nums">{NODE_SHAPES[key].length}</span>
						</label>
					))}
				</div>
			</Modal>
		</aside>
	);
}
