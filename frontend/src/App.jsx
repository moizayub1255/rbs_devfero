import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { SocketProvider } from "./context/SocketContext";
import { NotificationProvider } from "./context/NotificationContext";
import { ThemeProvider } from "./context/ThemeContext";
import ToastContainer from "./components/common/ToastContainer";
import ProtectedRoute from "./components/layout/ProtectedRoute";
import DashboardLayout from "./components/layout/DashboardLayout";

import Login from "./pages/auth/Login";
import Dashboard from "./pages/Dashboard";
import Attendance from "./pages/Attendance";
import Leave from "./pages/Leave";
import Payroll from "./pages/Payroll";
import Leads from "./pages/Leads";
import Customers from "./pages/Customers";
import Tasks from "./pages/Tasks";
import Objections from "./pages/Objections";
import TeamChat from "./pages/TeamChat";
import Employees from "./pages/admin/Employees";
import ManageLogins from "./pages/admin/ManageLogins";
import MockEvaluation from "./pages/MockEvaluation";

import { CallProvider } from "./context/CallContext";
import IncomingCallModal from "./components/call/IncomingCallModal";
import CallWindow from "./components/call/CallWindow";
import GroupCallBanner from "./components/call/GroupCallBanner";

function RootRedirect() {
  const { user, loading, isAdminLike } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <Navigate
      to={isAdminLike ? "/admin/dashboard" : "/employee/dashboard"}
      replace
    />
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      {/* ---- Admin / Manager ---- */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute requireAdminLike>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="employees" element={<Employees />} />
        <Route path="attendance" element={<Attendance />} />
        <Route path="leave" element={<Leave />} />
        <Route path="payroll" element={<Payroll />} />
        <Route
          path="mock-evaluations"
          element={
            <ProtectedRoute permission="mock_evaluations">
              <MockEvaluation />
            </ProtectedRoute>
          }
        />
        <Route path="manage-logins" element={<ManageLogins />} />
        <Route path="leads" element={<Leads />} />
        <Route path="customers" element={<Customers />} />
        <Route path="tasks" element={<Tasks />} />
        <Route path="objections" element={<Objections />} />
        <Route path="chat" element={<TeamChat />} />
      </Route>

      {/* ---- Employee ---- */}
      <Route
        path="/employee"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="attendance" element={<Attendance />} />
        <Route path="leave" element={<Leave />} />
        <Route path="payslips" element={<Payroll />} />
        <Route path="leads" element={<Leads />} />
        <Route path="customers" element={<Customers />} />
        <Route path="tasks" element={<Tasks />} />
        <Route path="objections" element={<Objections />} />
        <Route
          path="mock-evaluations"
          element={
            <ProtectedRoute permission="mock_evaluations">
              <MockEvaluation />
            </ProtectedRoute>
          }
        />
        <Route path="chat" element={<TeamChat />} />
      </Route>

      <Route path="/" element={<RootRedirect />} />
      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <SocketProvider>
            <NotificationProvider>
              <CallProvider>
                <AppRoutes />
                <ToastContainer />
                <IncomingCallModal />
                <CallWindow />
                <GroupCallBanner />
              </CallProvider>
            </NotificationProvider>
          </SocketProvider>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
