import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function ProtectedRoute({ children, requireAdminLike = false, permission }) {
  const { user, loading, isAdminLike, can } = useAuth();

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-surface-light dark:bg-surface-dark">
        <div className="h-8 w-8 border-2 border-royal-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (requireAdminLike && !isAdminLike) return <Navigate to="/employee/dashboard" replace />;
  if (permission && !can(permission)) return <Navigate to={isAdminLike ? '/admin/dashboard' : '/employee/dashboard'} replace />;

  return children;
}
