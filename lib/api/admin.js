import { api } from "./client";

const adminApi = {
  getOverview: () => api.get("/admin/overview"),
  listUsers: (params) => api.get("/admin/users", { params }),
  updateUserRole: (id, role) => api.put(`/admin/users/${id}/role`, { role }),
  deleteUser: (id) => api.delete(`/admin/users/${id}`),
  listWorkspaces: (params) => api.get("/admin/workspaces", { params }),
  deleteWorkspace: (id) => api.delete(`/admin/workspaces/${id}`),
  listDocuments: (params) => api.get("/admin/documents", { params }),
  deleteDocument: (id) => api.delete(`/admin/documents/${id}`)
};

export { adminApi };
