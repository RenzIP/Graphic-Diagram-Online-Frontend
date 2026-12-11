'use client';

import { useState } from 'react';
import Modal from '../ui/Modal.js';
import Button from '../ui/Button.js';
import { parseAscii } from '../../lib/ascii/parser.js';
import { documentStore } from '../../lib/stores/document.js';

export default function AsciiImportModal({ open, onClose }) {
	const [text, setText] = useState('');
	const [error, setError] = useState(null);

	function handleImport() {
		setError(null);
		try {
			const parsed = parseAscii(text);
			if (parsed.nodes.length === 0) {
				setError('Tidak ada kotak ASCII yang valid. Gambarlah kotak seperti +---+.');
				return;
			}
			if (/[<>^vV]/.test(text) && parsed.edges.length === 0) {
				setError('ASCII terdeteksi, tetapi koneksinya tidak bisa dibaca. Pastikan setiap box benar-benar tertutup, dan lebar border atas/bawah sama dengan baris `| label |`.');
				return;
			}
			
			// Replace current document with the imported ASCII diagram
			// (Alternatively, we could append it, but replace is simpler for "Import").
			// replaceDocument pushes history and broadcasts to collaborators.
			documentStore.replaceDocument(parsed);
			
			window.__gradiol_toast?.('Diagram ASCII berhasil diimpor', 'success');
			setText('');
			onClose();
		} catch (e) {
			setError(e.message || 'Gagal mengurai diagram ASCII');
		}
	}

	return (
		<Modal open={open} title="Impor Diagram ASCII" onClose={onClose} size="lg">
			<div className="editor-modal-body">
				<p className="editor-modal-copy editor-ascii-copy">
					Tempel diagram ASCII di bawah. Kotak tertutup dan panah akan dikenali sebagai node dan koneksi.
				</p>
				
				<textarea
					className="editor-code-field"
					data-testid="editor-ascii-input"
					placeholder="+---------+    +----------+\n| Input   |--->| Validate |\n+---------+    +----------+\n                  |\n                  v\n             +-----------+\n             | Is Valid? |\n             +-----------+"
					value={text}
					onChange={(e) => setText(e.target.value)}
					spellCheck="false"
				/>

				{error && (
					<div className="editor-inline-error">
						{error}
					</div>
				)}

				<div className="editor-modal-actions">
					<Button variant="secondary" onClick={onClose}>
						Batal
					</Button>
					<Button variant="primary" data-testid="editor-ascii-import" onClick={handleImport} disabled={!text.trim()}>
						Impor
					</Button>
				</div>
			</div>
		</Modal>
	);
}
