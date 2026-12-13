import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { FullPageLoadingScreen } from '../components/common/Loader';
import { useAuth } from '../hooks/useAuth';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <FullPageLoadingScreen
        title="Verifying GitHub Session"
        subtitle="Loading your developer intelligence profile and saved contributions..."
      />
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}
