import { createStore } from './base.js';

const state = createStore({
	documentId: null,
	items: [], // CommentResp[] ordered oldest first
	loading: false,
	error: null,
	panelOpen: false,
	members: [] // workspace members for @mentions
});

function sortByCreated(items) {
	return [...items].sort((a, b) => {
		const at = Date.parse(a.created_at || 0) || 0;
		const bt = Date.parse(b.created_at || 0) || 0;
		if (at !== bt) return at - bt;
		return String(a.id).localeCompare(String(b.id));
	});
}

function upsertItem(items, comment) {
	if (!comment || !comment.id) return items;
	const index = items.findIndex((c) => c.id === comment.id);
	let next = items.slice();
	// A reply arriving on a resolved thread reopens it on the server; mirror
	// that locally so every client shows the same thread state.
	if (comment.parent_id) {
		const rootIndex = next.findIndex((c) => c.id === comment.parent_id);
		if (rootIndex !== -1 && next[rootIndex].resolved) {
			next[rootIndex] = { ...next[rootIndex], resolved: false };
		}
	}
	if (index === -1) {
		next = sortByCreated([...next, comment]);
	} else {
		next[index] = { ...next[index], ...comment };
	}
	return next;
}

export const commentsStore = {
	...state,
	reset(documentId = null) {
		state.update(() => ({
			documentId,
			items: [],
			loading: false,
			error: null,
			panelOpen: false,
			members: []
		}));
	},
	setDocumentId(documentId) {
		state.update((s) => (s.documentId === documentId ? s : { ...s, documentId, items: [], error: null }));
	},
	setLoading(loading) {
		state.update((s) => ({ ...s, loading }));
	},
	setError(error) {
		state.update((s) => ({ ...s, error }));
	},
	setMembers(members) {
		state.update((s) => ({ ...s, members: Array.isArray(members) ? members : [] }));
	},
	setItems(items) {
		const list = Array.isArray(items) ? items : [];
		state.update((s) => ({ ...s, items: sortByCreated(list.filter((c) => c && c.id)) }));
	},
	upsert(comment) {
		state.update((s) => ({ ...s, items: upsertItem(s.items, comment) }));
	},
	remove(commentId) {
		// Deleting a root cascades to replies on the server; mirror that here.
		state.update((s) => ({
			...s,
			items: s.items.filter((c) => c.id !== commentId && c.parent_id !== commentId)
		}));
	},
	openPanel() {
		state.update((s) => ({ ...s, panelOpen: true }));
	},
	closePanel() {
		state.update((s) => ({ ...s, panelOpen: false }));
	},
	togglePanel() {
		state.update((s) => ({ ...s, panelOpen: !s.panelOpen }));
	},
	unresolvedCount() {
		return state.get().items.filter((c) => !c.parent_id && !c.resolved).length;
	}
};
