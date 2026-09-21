import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { authApi } from "../services/endpoints";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem("bp_user");
    return stored ? JSON.parse(stored) : null;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === "bp_token" && !event.newValue) {
        setUser(null);
      }
    };
    window.addEventListener("storage", handleStorage);

    const token = localStorage.getItem("bp_token");
    if (!token) {
      setLoading(false);
      return () => window.removeEventListener("storage", handleStorage);
    }
    authApi
      .me()
      .then(({ data }) => {
        setUser(data.user);
        localStorage.setItem("bp_user", JSON.stringify(data.user));
      })
      .catch(() => {
        localStorage.removeItem("bp_token");
        localStorage.removeItem("bp_user");
        setUser(null);
      })
      .finally(() => setLoading(false));
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const login = useCallback(async (email, password) => {
    const { data } = await authApi.login(email, password);
    localStorage.setItem("bp_token", data.token);
    localStorage.setItem("bp_user", JSON.stringify(data.user));
    if (data.user.role === "admin" && data.user.branches?.[0]?.id) {
      localStorage.setItem("bp_branch_id", data.user.branches[0].id);
    } else {
      localStorage.removeItem("bp_branch_id");
    }
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("bp_token");
    localStorage.removeItem("bp_user");
    localStorage.removeItem("bp_branch_id");
    setUser(null);
  }, []);

  const switchBranch = useCallback(
    (branchId) => {
      if (!user || user.role !== "admin") return;
      if (!user.branches?.some((branch) => branch.id === branchId)) return;
      localStorage.setItem("bp_branch_id", branchId);
      window.location.reload();
    },
    [user],
  );

  const updateStoredUser = useCallback((patch) => {
    setUser((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem("bp_user", JSON.stringify(next));
      return next;
    });
  }, []);

  const isAdminLike = user?.role === "admin" || user?.role === "manager";
  const can = (key) =>
    isAdminLike ||
    !!user?.permissions?.[key] ||
    (key === "mock_evaluations" && user?.department?.toLowerCase() === "hr");

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        updateStoredUser,
        switchBranch,
        isAdminLike,
        can,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
