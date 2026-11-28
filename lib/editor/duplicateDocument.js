// P11: "Duplikat dokumen" is a real document-level command. It reuses the
// existing save payload so content/view stay byte-compatible; no new document
// field or backend endpoint is introduced.

import { documentsApi } from '../api/documents.js';
import { documentStore, buildDocumentSavePayload } from '../stores/document.js';
import { isValidDiagramType } from '../utils/constants.js';

function duplicateLocal(id, title, diagramType) {
	const nextId = `local-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
	localStorage.setItem(`diagram-${nextId}`, JSON.stringify(documentStore.get()));
	if (diagramType) localStorage.setItem(`diagram-${nextId}-type`, diagramType);
	localStorage.setItem(`diagram-${nextId}-title`, title);
	return nextId;
}

/** Returns the new document id after navigating; throws on a failed API copy. */
export async function duplicateDocument({ id, isApiDocument, title, diagramType }) {
	const nextTitle = `${title || 'Untitled'} (salinan)`;
	if (!isApiDocument || id === 'demo' || String(id).startsWith('local-')) {
		return duplicateLocal(id, nextTitle, diagramType);
	}
	const current = await documentsApi.get(id);
	// CREATE requires a valid enum; fall back to the stored/legacy type so an
	// unexpected local value cannot turn a duplicate into a 400.
	const nextType = isValidDiagramType(diagramType) ? diagramType
		: (isValidDiagramType(current?.diagram_type) ? current.diagram_type : 'flowchart');
	const payload = buildDocumentSavePayload(documentStore.get(), nextTitle, nextType);
	const created = await documentsApi.create({
		...(current?.workspace_id ? { workspace_id: current.workspace_id } : {}),
		...(current?.project_id ? { project_id: current.project_id } : {}),
		...payload
	});
	if (!created?.id) throw new Error('Duplikasi dokumen gagal');
	return created.id;
}
