import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/ui/Primitives';
import { BrandLogo } from '../../components/ui/BrandLogo';

export const UnauthorizedRolePage: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleSwitch = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#FAF9F2] flex flex-col items-center justify-center p-6">
      <BrandLogo size="sm" showWordmark className="mb-6" />
      <div className="w-full max-w-md rounded-xl bg-white border border-[#344E41]/15 p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#F8EAE6] text-[#8C3D2E]">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="text-[24px] font-semibold text-[#344E41]">
          Student Portal Access Only
        </h1>
        <p className="mt-2.5 text-[14px] text-[#526B5D] leading-relaxed">
          You are currently signed in as{' '}
          <span className="font-semibold text-[#344E41]">{user?.full_name || 'a staff user'}</span>
          {user?.role ? ` (${user.role})` : ''}. This workspace is strictly scoped to{' '}
          <span className="font-semibold text-[#344E41]">STUDENT</span> accounts to protect class boundaries.
        </p>
        <div className="mt-6 flex flex-col sm:flex-row justify-center gap-3">
          <Button onClick={handleSwitch}>Sign in with a student account</Button>
        </div>
      </div>
    </div>
  );
};
