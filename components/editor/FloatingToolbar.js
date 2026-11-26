'use client';

import { useStore } from '../../hooks/useStore.js';
import { documentStore } from '../../lib/stores/document.js';
import { selectionStore } from '../../lib/stores/selection.js';

const colors = [
	{ key: 'neutral', label: 'Netral' },
	{ key: 'champagne', label: 'Champagne' },
	{ key: 'sage', label: 'Sage' },
	{ key: 'brick', label: 'Brick' },
	{ key: 'slateblue', label: 'Slate blue' },
	{ key: 'ivory', label: 'Ivory' }
];

export default function FloatingToolbar() {
	const selection = useStore(selectionStore);
	const document = useStore(documentStore);
	if (selection.nodes.length === 0) return null;
	const nodes = document.nodes.filter((node) => selection.nodes.includes(node.id));
	if (nodes.length === 0) return null;

	function updateColor(color) {
		selection.nodes.forEach((id) => documentStore.updateNode(id, { color }));
	}

	function duplicateNodes() {
		nodes.forEach((node) => documentStore.addNode({ ...node, id: crypto.randomUUID(), position: { x: node.position.x + 20, y: node.position.y + 20 } }));
	}

	function deleteNodes() {
		selection.nodes.forEach((id) => documentStore.removeNode(id));
		selectionStore.clear();
	}

	return (
		<div className="editor-floating-toolbar glass-panel absolute top-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3">
			<div className="editor-swatch-group">
				{colors.map((color) => (
					<button key={color.key} className={`editor-swatch editor-swatch--${color.key}`} onClick={() => updateColor(color.key)} title={color.label} aria-label={`Warna ${color.label}`}></button>
				))}
			</div>
			<div className="editor-tool-divider"></div>
			<button className="editor-tool-button" onClick={duplicateNodes} title="Duplikat" aria-label="Duplikat node">
				<svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
					<path strokeLinecap="round" strokeLinejoin="round" d="M8 8h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2ZM6 16H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
				</svg>
			</button>
			<button className="editor-tool-button is-danger" onClick={deleteNodes} title="Hapus" aria-label="Hapus node">
				<svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
					<path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0 1 16.138 21H7.862a2 2 0 0 1-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v3M4 7h16" />
				</svg>
			</button>
		</div>
	);
}
