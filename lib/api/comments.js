import { api } from "./client.js";

const commentsApi = {
	/** List all comments of a document (oldest first). */
	list: (documentId) => api.get(`/documents/${documentId}/comments`),
	/** Workspace members available for @mentions. */
	members: (documentId) => api.get(`/documents/${documentId}/comments/members`),
	/** Add a diagram-level comment, a node-anchored thread, or a reply. */
	create: (documentId, data) => api.post(`/documents/${documentId}/comments`, data),
	/** Edit a comment body (author) or resolve/reopen a thread. */
	update: (commentId, data) => api.put(`/comments/${commentId}`, data),
	/** Delete a comment (author or workspace owner). */
	delete: (commentId) => api.delete(`/comments/${commentId}`)
};

export { commentsApi };
