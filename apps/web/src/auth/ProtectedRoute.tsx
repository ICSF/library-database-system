import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './useAuth';

// wrap any page that is only reachable by sign-in and a committee profile
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { session, loading, profile, profileLoading } = useAuth();
  const location = useLocation();

  if (loading || profileLoading) {
    return <p>Loading...</p>;
  }

  if (!session || !profile) {
    // this keeps the state of the location so that it can redirect back here
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
}
