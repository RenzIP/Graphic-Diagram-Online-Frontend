'use client';

import { useStore } from '../../hooks/useStore.js';
import { documentStore } from '../../lib/stores/document.js';
import { selectionStore } from '../../lib/stores/selection.js';
import { pageStore } from '../../lib/stores/page.js';
import { getPageScopedState } from '../../lib/utils/pages.js';
import { hideSelected, lockSelected, moveSelected, stepSelected } from '../../lib/editor/editorActions.js';
import { getNodeGroupId, isNodeHidden } from '../../lib/utils/nodeStyle.js';

export default function LayersPanel({ visible, onClose }) {
	const doc = useStore(documentStore);
	const selection = useStore(selectionStore);
	const activePage = useStore(pageStore);
	if (!visible) return null;

	const rows = [...getPageScopedState(doc, activePage).nodes].reverse();

	function withNode(id, action) {
		selectionStore.selectNode(id);
		action();
	}

	return (
		<aside className="editor-layers-panel" aria-label="Panel Lapisan" data-testid="editor-layers-panel">
			<div className="editor-layers-head">
				<span className="editor-mini-label">Lapisan</span>
				<button type="button" className="editor-icon-button" onClick={onClose} aria-label="Tutup panel lapisan">×</button>
			</div>
			<div className="editor-layers-list">
				{rows.length === 0 ? <p className="editor-mini-label">Belum ada objek.</p> : null}
				{rows.map((node) => {
					const selected = selection.nodes.includes(node.id);
					const hidden = isNodeHidden(node);
					const locked = node.locked === true;
					const groupId = getNodeGroupId(node);
					return (
						<div key={node.id} className={`editor-layer-row ${selected ? 'is-selected' : ''} ${hidden ? 'is-hidden' : ''}`} data-testid={`editor-layer-${node.id}`}>
							<button
								type="button"
								className="editor-layer-name"
								data-testid={`editor-layer-name-${node.id}`}
								onClick={() => selectionStore.selectNode(node.id)}
								title={node.label || node.type}
							>
								<span>{node.label || node.type}</span>
								{groupId ? <span className="editor-layer-badge">Grup</span> : null}
							</button>
							<div className="editor-layer-actions">
								<button type="button" className="editor-icon-button is-tiny" title={hidden ? 'Tampilkan' : 'Sembunyikan'} aria-label={hidden ? 'Tampilkan' : 'Sembunyikan'} data-testid={`editor-layer-visibility-${node.id}`} onClick={() => withNode(node.id, () => hideSelected(!hidden))}>{hidden ? '◌' : '◉'}</button>
								<button type="button" className="editor-icon-button is-tiny" title={locked ? 'Buka kunci' : 'Kunci'} aria-label={locked ? 'Buka kunci' : 'Kunci'} data-testid={`editor-layer-lock-${node.id}`} onClick={() => withNode(node.id, () => lockSelected(!locked))}>{locked ? '▣' : '◇'}</button>
								<button type="button" className="editor-icon-button is-tiny" title="Maju satu langkah" aria-label="Maju satu langkah" data-testid={`editor-layer-up-${node.id}`} onClick={() => withNode(node.id, () => stepSelected('up'))}>↑</button>
								<button type="button" className="editor-icon-button is-tiny" title="Mundur satu langkah" aria-label="Mundur satu langkah" data-testid={`editor-layer-down-${node.id}`} onClick={() => withNode(node.id, () => stepSelected('down'))}>↓</button>
								<button type="button" className="editor-icon-button is-tiny" title="Bawa ke depan" aria-label="Bawa ke depan" data-testid={`editor-layer-front-${node.id}`} onClick={() => withNode(node.id, () => moveSelected('front'))}>⇈</button>
								<button type="button" className="editor-icon-button is-tiny" title="Kirim ke belakang" aria-label="Kirim ke belakang" data-testid={`editor-layer-back-${node.id}`} onClick={() => withNode(node.id, () => moveSelected('back'))}>⇊</button>
							</div>
						</div>
					);
				})}
			</div>
		</aside>
	);
}
