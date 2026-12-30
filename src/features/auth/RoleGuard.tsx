import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { LoadingSkeletonPage } from '../../components/ui/Primitives';
import { BrandLogo } from '../../components/ui/BrandLogo';

export const RoleGuard: React.FC<{
  allowedRoles: Array<'STUDENT' | 'TEACHER' | 'ADMIN'>;
  children: React.ReactNode;
}> = ({ allowedRoles, children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F2] p-8 max-w-5xl mx-auto">
        <div className="mb-8 flex items-center gap-2.5 opacity-90">
          <BrandLogo size="sm" showWordmark />
        </div>
        <LoadingSkeletonPage />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <>{children}</>;
};
