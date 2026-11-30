// Util murni untuk galeri template pada dashboard. Tidak menyentuh DOM,
// localStorage, atau jaringan agar dapat diuji secara deterministik.

import { DIAGRAM_TYPES } from '../utils/constants.js';
import { typeLabel } from './dashboard.js';
import { LANDING_TEMPLATES } from './landingData.js';

export function templateDiagramType(item) {
	return item?.tipe || 'flowchart';
}

export function templateTypeOptions(items = LANDING_TEMPLATES) {
	const ids = new Set((Array.isArray(items) ? items : []).map(templateDiagramType));
	return DIAGRAM_TYPES
		.filter((type) => ids.has(type.id))
		.map((type) => ({ value: type.id, label: typeLabel(type.id) }));
}

export function filterTemplateGallery(items, { query = '', type = '' } = {}) {
	const needle = String(query || '').trim().toLowerCase();
	return (Array.isArray(items) ? items : []).filter((item) => {
		if (type && templateDiagramType(item) !== type) return false;
		if (!needle) return true;
		return [item?.label, item?.deskripsi, typeLabel(templateDiagramType(item)), item?.key]
			.some((value) => String(value || '').toLowerCase().includes(needle));
	});
}

export function projectsForWorkspace(projects, workspaceId) {
	const source = Array.isArray(projects) ? projects : [];
	if (!workspaceId) return source.slice();
	return source.filter((project) => (project?.workspace_id ?? project?.workspace?.id ?? '') === workspaceId);
}
