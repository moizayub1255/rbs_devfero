import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("bp_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  const branchId = localStorage.getItem("bp_branch_id");
  if (branchId) config.headers["X-Branch-Id"] = branchId;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (
      [401, 403].includes(err.response?.status) &&
      !err.config?.skipAuthRedirect
    ) {
      localStorage.removeItem("bp_token");
      localStorage.removeItem("bp_user");
      if (!window.location.pathname.startsWith("/login")) {
        window.location.href = "/login";
      }
    }
    return Promise.reject(err);
  },
);

export default api;
