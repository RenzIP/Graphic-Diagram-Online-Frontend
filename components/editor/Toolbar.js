'use client';

import { useState } from 'react';
import { useStore } from '../../hooks/useStore.js';
import Button from '../ui/Button.js';
import Modal from '../ui/Modal.js';
import AsciiImportModal from './AsciiImportModal.js';
import ImportModal from './ImportModal.js';
import TemplateGalleryModal from './TemplateGalleryModal.js';
import PresenceBar from '../collaboration/PresenceBar.js';
import ConnectionStatus from '../collaboration/ConnectionStatus.js';
import { canvasStore } from '../../lib/stores/canvas.js';
import { documentStore } from '../../lib/stores/document.js';
import { historyStore } from '../../lib/stores/history.js';
import { selectionStore } from '../../lib/stores/selection.js';
import { exportDSL, exportJPG, exportJSON, exportPNG, exportSVG, exportWebP } from '../../lib/utils/export.js';
import { serializeToText } from '../../lib/dsl/serializer.js';
import { alignNodes, distributeNodes } from '../../lib/utils/layout.js';
import { autoLayout, AUTO_LAYOUT_TYPES } from '../../lib/utils/autoLayout.js';
import { MAX_ZOOM } from '../../lib/utils/constants.js';

function Icon({ path, className = 'h-4 w-4' }) {
	return (
		<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
			<path strokeLinecap="round" strokeLinejoin="round" d={path} />
		</svg>
	);
}

function IconButton({ title, onClick, disabled = false, children, className = '' }) {
	return (
		<button
			className={`editor-icon-button ${className}`}
			onClick={onClick}
			disabled={disabled}
			title={title}
			aria-label={title}
		>
			{children}
		</button>
	);
}

export default function Toolbar({ title = 'Untitled', diagramType = 'flowchart', onTitleChange, svgRef, isDirty = false, isSaving = false, lastSavedAt = null, backHref = '/dashboard', onToggleVersionHistory }) {
	const canvas = useStore(canvasStore);
	const doc = useStore(documentStore);
	const history = useStore(historyStore);
	const selection = useStore(selectionStore);
	const [editingTitle, setEditingTitle] = useState(false);
	const [titleInput, setTitleInput] = useState(title);
	const [showExportModal, setShowExportModal] = useState(false);
	const [showImportModal, setShowImportModal] = useState(false);
	const [showAsciiModal, setShowAsciiModal] = useState(false);
	const [showTemplateModal, setShowTemplateModal] = useState(false);
	const [layoutType, setLayoutType] = useState(AUTO_LAYOUT_TYPES[0].value);
	const canAlign = selection.nodes.length >= 2;
	const canDistribute = selection.nodes.length >= 3;

	function handleUndo() {
		const state = historyStore.undo(documentStore.get());
		if (state) documentStore.syncDocument(state);
	}

	function handleRedo() {
		const state = historyStore.redo(documentStore.get());
		if (state) documentStore.syncDocument(state);
	}

	function handleSave() {
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true }));
	}

	function handleAlign(type) {
		const currentNodes = documentStore.get().nodes.filter((n) => selection.nodes.includes(n.id));
		documentStore.updateNodes(alignNodes(currentNodes, type).map((n) => ({ id: n.id, data: { position: n.position } })));
	}

	function handleDistribute(type) {
		const currentNodes = documentStore.get().nodes.filter((n) => selection.nodes.includes(n.id));
		documentStore.updateNodes(distributeNodes(currentNodes, type).map((n) => ({ id: n.id, data: { position: n.position } })));
	}

	function handleAutoLayout() {
		const current = documentStore.get();
		if (current.nodes.length < 2) return;
		const arranged = autoLayout(current.nodes, current.edges, layoutType);
		documentStore.updateNodes(arranged.map((node) => ({ id: node.id, data: { position: node.position } })));
	}

	function handleTitleSave() {
		setEditingTitle(false);
		onTitleChange?.(titleInput);
	}

	function handleExport(format) {
		const state = documentStore.get();
		const fileTitle = titleInput || title;
		if (format === 'png' && svgRef) exportPNG(svgRef, state, `${fileTitle}.png`);
		if (format === 'jpg' && svgRef) exportJPG(svgRef, state, `${fileTitle}.jpg`);
		if (format === 'webp' && svgRef) exportWebP(svgRef, state, `${fileTitle}.webp`);
		if (format === 'svg' && svgRef) exportSVG(svgRef, state, `${fileTitle}.svg`);
		if (format === 'json') exportJSON(state, `${fileTitle}.json`);
		if (format === 'dsl') exportDSL(serializeToText(state, diagramType, fileTitle), `${fileTitle}.dsl`);
		setShowExportModal(false);
	}

	return (
		<div className="editor-toolbar-shell flex min-h-[72px] items-center justify-between gap-4 border-b px-5 py-3">
			<div className="editor-toolbar-left flex min-w-0 items-center gap-3">
				<a href={backHref} className="editor-back-button" aria-label="Back to Dashboard">
					<Icon path="M15 19 8 12l7-7" />
				</a>
				<span className="editor-breadcrumb">Dashboard</span>
				<div className="min-w-0">
					<div className="flex items-center gap-3">
						{editingTitle ? (
							<input type="text" value={titleInput} onChange={(e) => setTitleInput(e.target.value)} onBlur={handleTitleSave} onKeyDown={(e) => { if (e.key === 'Enter') handleTitleSave(); }} className="editor-title-input field-sm min-w-[220px]" autoFocus />
						) : (
							<button className="editor-title-button" onClick={() => { setEditingTitle(true); setTitleInput(title); }}>{title}</button>
						)}
						<span className="editor-type-chip">{diagramType}</span>
						{isSaving ? <span className="editor-save-state is-saving" title="Saving">Menyimpan...</span> : isDirty ? <span className="editor-save-state is-dirty" title="Unsaved changes">Belum disimpan</span> : lastSavedAt ? <span className="editor-save-state is-saved" title={`Saved at ${lastSavedAt}`}>Tersimpan</span> : null}
					</div>
				</div>
			</div>

			<div className="editor-toolbar-center hidden items-center gap-2 xl:flex">
				<div className="editor-control-group">
					<IconButton title="Undo (Ctrl+Z)" onClick={handleUndo} disabled={!history.canUndo}><Icon path="M9 10H5m0 0 3-3m-3 3 3 3m1 7a8 8 0 1 0 0-16h-1" /></IconButton>
					<IconButton title="Redo (Ctrl+Shift+Z)" onClick={handleRedo} disabled={!history.canRedo}><Icon path="M15 10h4m0 0-3-3m3 3-3 3m-1 7a8 8 0 1 1 0-16h1" /></IconButton>
				</div>

				<span className="editor-tool-divider" aria-hidden="true"></span>

				<div className={`editor-control-group ${!canAlign ? 'pointer-events-none opacity-40' : ''}`}>
					<IconButton title="Align Left" onClick={() => handleAlign('left')} disabled={!canAlign}><Icon path="M5 5v14M9 7h10M9 12h7M9 17h10" /></IconButton>
					<IconButton title="Align Center" onClick={() => handleAlign('center')} disabled={!canAlign}><Icon path="M12 5v14M6 7h12M8 12h8M6 17h12" /></IconButton>
					<IconButton title="Align Right" onClick={() => handleAlign('right')} disabled={!canAlign}><Icon path="M19 5v14M5 7h10M8 12h7M5 17h10" /></IconButton>
					<IconButton title="Align Top" onClick={() => handleAlign('top')} disabled={!canAlign}><Icon path="M5 5h14M7 9v10M12 9v7M17 9v10" /></IconButton>
					<IconButton title="Align Middle" onClick={() => handleAlign('middle')} disabled={!canAlign}><Icon path="M12 5h14M7 9v10M12 12v7M17 9v10" /></IconButton>
					<IconButton title="Align Bottom" onClick={() => handleAlign('bottom')} disabled={!canAlign}><Icon path="M19 5h14M7 5v10M12 12v7M17 5v10" /></IconButton>
				</div>

				<span className="editor-tool-divider" aria-hidden="true"></span>

				<div className={`editor-control-group ${!canDistribute ? 'pointer-events-none opacity-40' : ''}`}>
					<IconButton title="Distribute Horizontal" onClick={() => handleDistribute('horizontal')} disabled={!canDistribute}><Icon path="M3 4v16M21 4v16M8 9h8M8 15h8" /></IconButton>
					<IconButton title="Distribute Vertical" onClick={() => handleDistribute('vertical')} disabled={!canDistribute}><Icon path="M4 3h16M4 21h16M9 8v8M15 8v8" /></IconButton>
				</div>

				<span className="editor-tool-divider" aria-hidden="true"></span>

				<div className="editor-control-group">
					<select
						value={layoutType}
						onChange={(event) => setLayoutType(event.target.value)}
						className="editor-control"
						style={{ width: '10rem' }}
						aria-label="Jenis tata letak otomatis"
					>
						{AUTO_LAYOUT_TYPES.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
					</select>
					<IconButton title="Terapkan tata letak otomatis" onClick={handleAutoLayout} disabled={doc.nodes.length < 2}>
						<Icon path="M4 6h16M4 12h10M4 18h13" />
					</IconButton>
				</div>

				<span className="editor-tool-divider" aria-hidden="true"></span>

				<div className="editor-control-group">
					<IconButton title="Zoom Out" onClick={() => canvasStore.setZoom(Math.max(canvas.k - 0.25, 0.1))}><Icon path="M6 12h12" /></IconButton>
					<button className="editor-zoom-button" onClick={() => canvasStore.setZoom(1)}>{Math.round(canvas.k * 100)}%</button>
					<IconButton title="Zoom In" onClick={() => canvasStore.setZoom(Math.min(canvas.k + 0.25, MAX_ZOOM))}><Icon path="M12 6v12M6 12h12" /></IconButton>
				</div>
			</div>

			<div className="editor-toolbar-right flex items-center gap-3">
				<ConnectionStatus />
				<PresenceBar />
				<div className="editor-control-group editor-toolbar-tools hidden lg:flex">
					<IconButton title="Galeri Template" onClick={() => setShowTemplateModal(true)}><Icon path="M4 5h7v7H4zM13 5h7v4h-7zM13 11h7v8h-7zM4 14h7v5H4z" /></IconButton>
					<IconButton title="Import ASCII Diagram" onClick={() => setShowAsciiModal(true)}><Icon path="M4 7h16M7 12h10M9 17h6" /></IconButton>
					<IconButton title="Import Diagram" onClick={() => setShowImportModal(true)}><Icon path="M12 16V4m0 0-4 4m4-4 4 4M4 16v1a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-1" /></IconButton>
					<IconButton title="Version History" onClick={onToggleVersionHistory}><Icon path="M12 8v5l3 2m6-3a9 9 0 1 1-9-9" /></IconButton>
				</div>
				<Button variant="secondary" size="sm" className="editor-export-button" title="Export Diagram" onClick={() => setShowExportModal(true)}>
					<Icon path="M12 4v12m0 0-4-4m4 4 4-4M4 16v1a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-1" />
					<span>Ekspor</span>
				</Button>
				<Button variant="accent" size="sm" onClick={handleSave} disabled={isSaving}>{isSaving ? 'Menyimpan...' : 'Simpan'}</Button>
			</div>

			<Modal open={showExportModal} title="Ekspor Diagram" onClose={() => setShowExportModal(false)} size="md">
				<div className="editor-export-grid">
					{['png', 'jpg', 'webp', 'svg', 'json', 'dsl'].map((format) => (
						<button key={format} className="editor-export-card" onClick={() => handleExport(format)}>
							<div className="editor-export-name">{format === 'dsl' ? 'Teks DSL' : format.toUpperCase()}</div>
							<div className="editor-export-detail">Format ekspor</div>
						</button>
					))}
				</div>
			</Modal>

			<ImportModal open={showImportModal} onClose={() => setShowImportModal(false)} />
			<AsciiImportModal open={showAsciiModal} onClose={() => setShowAsciiModal(false)} />
			<TemplateGalleryModal open={showTemplateModal} onClose={() => setShowTemplateModal(false)} />
		</div>
	);
}
