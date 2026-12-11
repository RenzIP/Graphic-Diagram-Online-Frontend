'use client';

import { useState, useRef } from 'react';
import Modal from '../ui/Modal.js';
import Button from '../ui/Button.js';
import { parseDSL } from '../../lib/dsl/parser.js';
import { transformAST } from '../../lib/dsl/transformer.js';
import { fromApiDocument, documentStore } from '../../lib/stores/document.js';

export default function ImportModal({ open, onClose }) {
	const [error, setError] = useState(null);
	const fileInputRef = useRef(null);

	function handleFileChange(event) {
		const file = event.target.files?.[0];
		if (!file) return;

		const reader = new FileReader();
		reader.onload = (e) => {
			try {
				const text = e.target.result;
				let parsedState = null;

				if (file.name.endsWith('.json')) {
					const json = JSON.parse(text);
					if (json.content) {
						if (!Array.isArray(json.content.nodes) || !Array.isArray(json.content.edges)) {
							throw new Error('Format JSON tidak valid: nodes dan edges harus berupa array.');
						}
						parsedState = fromApiDocument(json.content, json.view);
					} else if (json.nodes && json.edges) {
						if (!Array.isArray(json.nodes) || !Array.isArray(json.edges)) {
							throw new Error('Format JSON tidak valid: nodes dan edges harus berupa array.');
						}
						parsedState = { nodes: json.nodes, edges: json.edges };
					} else {
						throw new Error('Format JSON tidak valid: nodes dan edges tidak ditemukan.');
					}
				} else if (file.name.endsWith('.dsl') || file.name.endsWith('.txt')) {
					const ast = parseDSL(text);
					parsedState = transformAST(ast);
				} else {
					throw new Error('Format berkas tidak didukung. Unggah .json, .dsl, atau .txt.');
				}

				if (parsedState) {
					documentStore.replaceDocument(parsedState);
					window.__gradiol_toast?.('Dokumen berhasil diimpor', 'success');
					onClose();
				}
			} catch (err) {
				setError(err.message || 'Gagal mengimpor berkas');
			}

			if (fileInputRef.current) fileInputRef.current.value = '';
		};
		reader.onerror = () => {
			setError('Gagal membaca berkas');
		};

		reader.readAsText(file);
	}

	return (
		<Modal open={open} title="Impor Diagram" onClose={onClose} size="md">
			<div className="editor-modal-body">
				<p className="editor-modal-copy">
					Unggah berkas diagram yang tersimpan untuk dilanjutkan.
				</p>
				<ul className="editor-format-list">
					<li><strong>.json</strong> — format internal GraDiOl</li>
					<li><strong>.dsl / .txt</strong> — diagram berbasis teks</li>
				</ul>

				<div className="editor-dropzone import-dropzone">
					<input
						type="file"
						ref={fileInputRef}
						data-testid="editor-import-file"
						accept=".json,.dsl,.txt"
						className="hidden"
						onChange={handleFileChange}
					/>
					<div className="editor-dropzone-label">Pilih berkas</div>
					<Button variant="primary" data-testid="editor-import-pick" onClick={() => fileInputRef.current?.click()}>
						Pilih berkas
					</Button>
					<span className="editor-dropzone-hint">atau seret berkas ke sini</span>
				</div>

				{error && (
					<div className="editor-inline-error">
						{error}
					</div>
				)}

				<div className="editor-modal-actions">
					<Button variant="secondary" onClick={onClose}>
						Batal
					</Button>
				</div>
			</div>
		</Modal>
	);
}
