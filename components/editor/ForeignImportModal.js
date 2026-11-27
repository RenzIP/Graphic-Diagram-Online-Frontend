'use client';

import { useState } from 'react';
import Modal from '../ui/Modal.js';
import Button from '../ui/Button.js';
import { mergeDSL } from '../../lib/dsl/merger.js';
import { documentStore } from '../../lib/stores/document.js';
import { foreignToDSL } from '../../lib/utils/foreignImport.js';

const EXAMPLE = {
	mermaid: ['flowchart TD', 'A[Mulai] --> B{Keputusan}', 'B -- ya --> C[Selesai]'].join('\n'),
	drawio: '<mxGraphModel><root><mxCell id="1" value="Mulai" vertex="1" style="ellipse;"/><mxCell id="2" value="Selesai" vertex="1"/><mxCell edge="1" source="1" target="2"/></root></mxGraphModel>'
};

export default function ForeignImportModal({ open, onClose }) {
	const [kind, setKind] = useState('mermaid');
	const [text, setText] = useState(EXAMPLE.mermaid);
	const [error, setError] = useState(null);

	function changeKind(next) {
		setKind(next);
		setText((current) => (current.trim() === EXAMPLE.mermaid || current.trim() === EXAMPLE.drawio ? EXAMPLE[next] : current));
		setError(null);
	}

	function apply() {
		try {
			const dsl = foreignToDSL(text, kind);
			if (!dsl.trim()) throw new Error('Tidak ada node yang terbaca dari teks tersebut.');
			const next = mergeDSL(dsl, { nodes: [], edges: [] });
			if (next.nodes.length === 0) throw new Error('Diagram hasil impor tidak memiliki node.');
			documentStore.replaceDocument(next);
			window.__gradiol_toast?.('Diagram berhasil diimpor', 'success');
			setError(null);
			onClose();
		} catch (err) {
			setError(err.message || 'Impor gagal');
		}
	}

	return (
		<Modal open={open} title="Impor Mermaid / .drawio" onClose={onClose} size="md">
			<div className="editor-modal-body">
				<p className="editor-modal-copy">
					Tempel flowchart Mermaid atau XML draw.io. Teks diterjemahkan ke DSL lalu memakai jalur impor yang sudah ada. Sintaks di luar cakupan di bawah dilewati, bukan ditebak.
				</p>
				<details className="editor-foreign-coverage" data-testid="editor-foreign-coverage">
					<summary>Cakupan impor yang didukung</summary>
					<ul>
						<li><strong>Mermaid:</strong> header <code>flowchart</code>/<code>graph</code>, node <code>[teks]</code>, <code>((teks))</code>, <code>{'{teks}'}</code>, <code>(teks)</code>, edge <code>--&gt;</code>, <code>--&gt;|label|</code>, <code>-- label --&gt;</code>, <code>---</code>, <code>-.&gt;</code>, komentar <code>%%</code>. Baris <code>subgraph</code>, <code>classDef</code>, <code>class</code>, <code>style</code>, dan <code>direction</code> dilewati.</li>
						<li><strong>draw.io:</strong> <code>mxCell</code> vertex ber-<code>id</code>/<code>value</code> (gaya <code>rhombus</code>, <code>ellipse</code>/<code>circle</code>, atau kotak) dan <code>mxCell</code> edge dengan <code>source</code>/<code>target</code>/<code>value</code>, termasuk entitas XML umum.</li>
						<li><strong>Tidak didukung:</strong> diagram sequence/class Mermaid, subgraf bersarang, geometri/tata letak draw.io, grup/swimlane (dibaca sebagai node biasa tanpa semantik kontainer), gambar, dan metadata tersemat. Node tanpa pasangan edge tetap diimpor sebagai bentuk dasar.</li>
					</ul>
				</details>
				<select className="field" value={kind} onChange={(event) => changeKind(event.target.value)} aria-label="Format sumber" data-testid="editor-foreign-kind">
					<option value="mermaid">Mermaid flowchart</option>
					<option value="drawio">draw.io XML (.drawio)</option>
				</select>
				<textarea
					className="field editor-foreign-import-text"
					value={text}
					onChange={(event) => setText(event.target.value)}
					rows={9}
					spellCheck={false}
					aria-label="Teks diagram sumber"
					data-testid="editor-foreign-text"
				/>
				{error ? <div className="editor-inline-error" data-testid="editor-foreign-error">{error}</div> : null}
				<div className="editor-modal-actions">
					<Button variant="secondary" onClick={onClose}>Batal</Button>
					<Button variant="primary" onClick={apply} data-testid="editor-foreign-apply">Impor ke kanvas</Button>
				</div>
			</div>
		</Modal>
	);
}
