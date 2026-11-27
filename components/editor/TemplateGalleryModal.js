'use client';

import { useMemo } from 'react';
import Modal from '../ui/Modal.js';
import { useStore } from '../../hooks/useStore.js';
import { documentStore } from '../../lib/stores/document.js';
import { preferencesStore } from '../../lib/stores/preferences.js';
import { createTemplateState, TEMPLATE_GALLERY } from '../../lib/utils/templateGallery.js';
import { getDiagramThemeDefaults } from '../../lib/utils/nodeStyle.js';
import { DIAGRAM_THEMES } from './inspector/sharedControls.js';

/** Geometry-only thumbnail: no extra dependency, no document write. */
function TemplatePreview({ id }) {
	const template = useMemo(() => createTemplateState(id), [id]);
	if (!template?.nodes?.length) return <svg className="editor-template-preview" viewBox="0 0 160 80" aria-hidden="true" />;
	const minX = Math.min(...template.nodes.map((node) => node.position.x));
	const minY = Math.min(...template.nodes.map((node) => node.position.y));
	const maxX = Math.max(...template.nodes.map((node) => node.position.x + (node.width || 120)));
	const maxY = Math.max(...template.nodes.map((node) => node.position.y + (node.height || 60)));
	const scale = Math.min(150 / Math.max(1, maxX - minX), 70 / Math.max(1, maxY - minY));
	const offsetX = (160 - (maxX - minX) * scale) / 2;
	const offsetY = (80 - (maxY - minY) * scale) / 2;
	const point = (node) => ({
		x: offsetX + (node.position.x + (node.width || 120) / 2 - minX) * scale,
		y: offsetY + (node.position.y + (node.height || 60) / 2 - minY) * scale
	});
	const byId = new Map(template.nodes.map((node) => [node.id, node]));
	return (
		<svg className="editor-template-preview" viewBox="0 0 160 80" aria-hidden="true">
			{template.edges.map((edge) => {
				const source = byId.get(edge.source);
				const target = byId.get(edge.target);
				if (!source || !target) return null;
				const a = point(source);
				const b = point(target);
				return <line key={edge.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--border-strong)" strokeWidth="1" />;
			})}
			{template.nodes.map((node) => (
				<rect
					key={node.id}
					x={offsetX + (node.position.x - minX) * scale}
					y={offsetY + (node.position.y - minY) * scale}
					width={Math.max(2, (node.width || 120) * scale)}
					height={Math.max(2, (node.height || 60) * scale)}
					rx="2"
					fill="var(--node-tint-slate-blue, var(--surface-elevated))"
					stroke="var(--accent)"
					strokeWidth="1"
				/>
			))}
		</svg>
	);
}

export default function TemplateGalleryModal({ open, onClose }) {
	const preferences = useStore(preferencesStore);
	const activeTheme = preferences.diagramTheme || 'quiet';

	function applyTemplate(id) {
		const next = createTemplateState(id);
		if (!next) return;
		// Same path as import/restore: one history entry, existing collaboration
		// message, no backend or schema change.
		documentStore.replaceDocument(next);
		window.__gradiol_toast?.('Template diterapkan', 'success');
		onClose();
	}

	return (
		<Modal open={open} title="Galeri Template" onClose={onClose} size="xl">
			<div className="editor-modal-body">
				<p className="editor-modal-copy">Pilih template untuk mengganti isi kanvas. Perubahan dapat dibatalkan dengan Undo.</p>
				<div className="editor-export-grid" data-testid="editor-template-gallery">
					{TEMPLATE_GALLERY.map((template) => (
						<button key={template.id} className="editor-export-card" data-testid={`editor-template-${template.id}`} onClick={() => applyTemplate(template.id)} aria-label={`Terapkan template ${template.name}`}>
							<TemplatePreview id={template.id} />
							<div className="editor-export-name">{template.name}</div>
							<div className="editor-export-detail tabular-nums">{template.nodeCount} node · {template.edgeCount} edge</div>
						</button>
					))}
				</div>
				<div className="mt-5">
					<p className="editor-mini-label">Pratinjau tema diagram</p>
					<div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Pratinjau tema diagram" data-testid="editor-template-themes">
						{DIAGRAM_THEMES.map((theme) => {
							const defaults = getDiagramThemeDefaults(theme.value);
							return (
								<button
									key={theme.value}
									type="button"
									className="editor-secondary-action flex items-center gap-2"
									aria-pressed={activeTheme === theme.value}
									aria-label={`Terapkan tema ${theme.label}`}
									data-testid={`editor-template-theme-${theme.value}`}
									onClick={() => preferencesStore.save({ diagramTheme: theme.value })}
								>
									<span
										className="inline-block h-4 w-4 rounded-sm border"
										style={{ background: defaults.fill || 'var(--surface-elevated)', borderColor: defaults.stroke || 'var(--border-strong)' }}
									/>
									{theme.label}
								</button>
							);
						})}
					</div>
					<p className="editor-mini-label">Tema hanya mengubah default render; warna yang disetel manual tidak ditimpa.</p>
				</div>
			</div>
		</Modal>
	);
}
