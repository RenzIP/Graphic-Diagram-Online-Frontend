// Util murni untuk dashboard: tidak mengakses jaringan, localStorage, atau DOM.

export const SORT_OPTIONS = Object.freeze([
	{ value: 'updated', label: 'Terakhir diubah' },
	{ value: 'name', label: 'Nama' },
	{ value: 'created', label: 'Dibuat' },
	{ value: 'type', label: 'Tipe' }
]);

const TYPE_LABELS = Object.freeze({
	flowchart: 'Diagram alur',
	erd: 'Diagram entitas',
	usecase: 'Diagram kasus penggunaan',
	sequence: 'Diagram urutan',
	mindmap: 'Peta pikiran',
	blank: 'Kosong'
});

export function typeLabel(type) {
	return TYPE_LABELS[type] || type || 'Kosong';
}

export function filterDocuments(documents, { query = '', type = '', workspace = '' } = {}) {
	const needle = String(query || '').trim().toLowerCase();
	return (Array.isArray(documents) ? documents : []).filter((doc) => {
		if (type && doc.diagram_type !== type) return false;
		if (workspace && doc.workspace_id !== workspace && doc.project_id !== workspace) return false;
		if (!needle) return true;
		return [doc.title, doc.diagram_type, typeLabel(doc.diagram_type), doc.workspace_name, doc.project_name]
			.some((value) => String(value ?? '').toLowerCase().includes(needle));
	});
}

function valueFor(doc, sort) {
	if (sort === 'name') return String(doc.title ?? '').toLowerCase();
	if (sort === 'created') return String(doc.created_at ?? '');
	if (sort === 'type') return String(doc.diagram_type ?? '');
	return String(doc.updated_at ?? doc.created_at ?? '');
}

export function sortDocuments(documents, sort = 'updated', direction = 'desc') {
	const order = direction === 'asc' ? 1 : -1;
	return [...(Array.isArray(documents) ? documents : [])].sort((first, second) => {
		const a = valueFor(first, sort);
		const b = valueFor(second, sort);
		if (a < b) return -1 * order;
		if (a > b) return 1 * order;
		return String(first.id ?? '').localeCompare(String(second.id ?? ''));
	});
}

export function deriveMetrics(documents, workspaces) {
	const docs = Array.isArray(documents) ? documents : [];
	const spaces = Array.isArray(workspaces) ? workspaces : [];
	const week = Date.now() - 7 * 24 * 60 * 60 * 1000;
	const counts = new Map();
	let recent = 0;
	for (const doc of docs) {
		const type = doc.diagram_type || 'blank';
		counts.set(type, (counts.get(type) ?? 0) + 1);
		const stamp = Date.parse(doc.updated_at || doc.created_at || '');
		if (Number.isFinite(stamp) && stamp >= week) recent += 1;
	}
	const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
	return [
		{ key: 'diagram', label: 'Diagram', value: docs.length },
		{ key: 'workspace', label: 'Workspace', value: spaces.length },
		{ key: 'mingguIni', label: 'Diedit minggu ini', value: recent },
		{ key: 'tipeTerbanyak', label: 'Tipe terbanyak', value: top ? typeLabel(top[0]) : '—' }
	];
}

export function onboardingSteps(documents) {
	const docs = Array.isArray(documents) ? documents : [];
	return [
		{ label: 'Buat diagram pertama', selesai: docs.length > 0 },
		{ label: 'Coba DSL', selesai: docs.some((doc) => doc.diagram_type && doc.diagram_type !== 'blank') },
		{ label: 'Ekspor hasil', selesai: false }
	];
}

export function partitionFavorites(documents, favorites) {
	const ids = new Set(Array.isArray(favorites) ? favorites : []);
	const docs = Array.isArray(documents) ? documents : [];
	return {
		pinned: docs.filter((doc) => ids.has(doc.id)),
		rest: docs.filter((doc) => !ids.has(doc.id))
	};
}
