import api from "./api";

export const authApi = {
  login: (email, password) => api.post("/auth/login", { email, password }),
  me: () => api.get("/auth/me"),
};

export const usersApi = {
  list: (search) => api.get("/users", { params: { search } }),
  directory: () => api.get("/users/directory/all"),
  create: (payload) => api.post("/users", payload),
  update: (id, payload) => api.put(`/users/${id}`, payload),
  updatePermissions: (id, permissions) =>
    api.patch(`/users/${id}/permissions`, { permissions }),
  updateStatus: (id, status) => api.patch(`/users/${id}/status`, { status }),
  remove: (id) => api.delete(`/users/${id}`),
};

export const employeesApi = {
  list: (search) => api.get("/employees", { params: { search } }),
  get: (id) => api.get(`/employees/${id}`),
  create: (payload) => api.post("/employees", payload),
  update: (id, payload) => api.put(`/employees/${id}`, payload),
  remove: (id) => api.delete(`/employees/${id}`),
  exportCsvUrl: () => `${api.defaults.baseURL}/employees/export/csv`,
};

export const attendanceApi = {
  list: (params = {}) => api.get("/attendance", { params }),
  grid: (days = 14) => api.get("/attendance/grid", { params: { days } }),
  mark: (payload) => api.post("/attendance", payload),
  update: (id, payload) => api.put(`/attendance/${id}`, payload),
  exportCsvUrl: (params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, value]) => value),
    ).toString();
    return `/attendance/export/csv${query ? `?${query}` : ""}`;
  },
};

export const leavesApi = {
  list: () => api.get("/leaves"),
  request: (payload) => api.post("/leaves", payload),
  setStatus: (id, status) => api.patch(`/leaves/${id}`, { status }),
  remove: (id) => api.delete(`/leaves/${id}`),
};

export const payrollApi = {
  list: (params) => api.get("/payroll", { params }),
  create: (payload) => api.post("/payroll", payload),
  update: (id, payload) => api.put(`/payroll/${id}`, payload),
  updateNote: (id, employee_note) =>
    api.patch(`/payroll/${id}/note`, { employee_note }),
  remove: (id) => api.delete(`/payroll/${id}`),
  exportCsvUrl: () => `${api.defaults.baseURL}/payroll/export/csv`,
};

export const leadsApi = {
  list: (params) => api.get("/leads", { params }),
  stats: () => api.get("/leads/stats"),
  create: (payload) => api.post("/leads", payload),
  update: (id, payload) => api.put(`/leads/${id}`, payload),
  remove: (id) => api.delete(`/leads/${id}`),
};

export const customersApi = {
  list: (params) => api.get("/customers", { params }),
  stats: () => api.get("/customers/stats"),
  create: (payload) => api.post("/customers", payload),
  update: (id, payload) => api.put(`/customers/${id}`, payload),
  remove: (id) => api.delete(`/customers/${id}`),
};

export const salesRecordsApi = {
  list: (params) => api.get("/sales-records", { params }),
  create: (payload) => api.post("/sales-records", payload),
  update: (id, payload) => api.put(`/sales-records/${id}`, payload),
  remove: (id) => api.delete(`/sales-records/${id}`),
};

export const tasksApi = {
  list: (search) => api.get("/tasks", { params: { search } }),
  create: (payload) => api.post("/tasks", payload),
  update: (id, payload) => api.put(`/tasks/${id}`, payload),
  remove: (id) => api.delete(`/tasks/${id}`),
};

export const objectionsApi = {
  list: (search) => api.get("/objections", { params: { search } }),
  create: (payload) => api.post("/objections", payload),
  update: (id, payload) => api.put(`/objections/${id}`, payload),
  remove: (id) => api.delete(`/objections/${id}`),
};

export const chatApi = {
  channels: () => api.get("/chat/channels"),
  channelMessages: (id) => api.get(`/chat/channels/${id}/messages`),
  dmHistory: (userId) => api.get(`/chat/dm/${userId}`),
  conversations: () => api.get("/chat/conversations"),
  groups: () => api.get("/chat/groups"),
  groupMessages: (id) => api.get(`/chat/groups/${id}/messages`),
  createGroup: (payload) => api.post("/chat/groups", payload),
  unread: () => api.get("/chat/unread"),
  markChannelRead: (id) => api.post(`/chat/channels/${id}/read`),
  markGroupRead: (id) => api.post(`/chat/groups/${id}/read`),
};

export const notificationsApi = {
  list: () => api.get("/notifications"),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch("/notifications/read-all"),
};

export const dashboardApi = {
  summary: () => api.get("/dashboard/summary"),
};

export const mockEvaluationApi = {
  list: () => api.get("/mock-evaluation"),
  create: (payload) => api.post("/mock-evaluation", payload),
  update: (id, payload) => api.put(`/mock-evaluation/${id}`, payload),
  remove: (id) => api.delete(`/mock-evaluation/${id}`),
};

export const uploadApi = {
  file: (file) => {
    const form = new FormData();
    form.append("file", file);
    return api.post("/upload", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
};

export const callApi = {
  token: (room) => api.post("/call/token", { room }),
};

export const branchesApi = {
  list: () => api.get("/branches"),
};
