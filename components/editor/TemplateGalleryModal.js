'use client';

import Modal from '../ui/Modal.js';
import { documentStore } from '../../lib/stores/document.js';
import { createTemplateState, TEMPLATE_GALLERY } from '../../lib/utils/templateGallery.js';

export default function TemplateGalleryModal({ open, onClose }) {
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
		<Modal open={open} title="Galeri Template" onClose={onClose} size="lg">
			<div className="editor-modal-body">
				<p className="editor-modal-copy">Pilih template untuk mengganti isi kanvas. Perubahan dapat dibatalkan dengan Undo.</p>
				<div className="editor-export-grid">
					{TEMPLATE_GALLERY.map((template) => (
						<button key={template.id} className="editor-export-card" onClick={() => applyTemplate(template.id)} aria-label={`Terapkan template ${template.name}`}>
							<div className="editor-export-name">{template.name}</div>
							<div className="editor-export-detail tabular-nums">{template.nodeCount} node · {template.edgeCount} edge</div>
						</button>
					))}
				</div>
			</div>
		</Modal>
	);
}
