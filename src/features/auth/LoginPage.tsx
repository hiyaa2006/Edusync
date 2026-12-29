import React, { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../lib/apiClient';
import { Button, ErrorBanner } from '../../components/ui/Primitives';

export const LoginPage: React.FC = () => {
  const { user, login, register, authError, clearAuthError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/dashboard';

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={user.role === 'STUDENT' ? from : '/unauthorized'} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    clearAuthError();
    setSubmitting(true);
    try {
      const signedIn =
        mode === 'login'
          ? await login(email.trim(), password)
          : await register(fullName.trim(), email.trim(), password);
      navigate(signedIn.role === 'STUDENT' ? from : '/unauthorized', { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : 'Unable to reach the authentication server. Check your connection and retry.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#FAF9F2] flex flex-col items-center justify-center px-5 py-10 sm:px-8 sm:py-14">
      <div className="w-full max-w-[440px] space-y-6">
        <header className="text-center space-y-2.5">
          <p className="font-display text-[28px] sm:text-[32px] font-semibold tracking-tight text-[#344E41] leading-tight">
            EduSync AI
          </p>
          <h1 className="font-display text-[20px] sm:text-[22px] font-medium text-[#344E41] leading-snug">
            Calm, source-grounded study built around your teacher&apos;s notes.
          </h1>
          <p className="text-[14px] text-[#526B5D] leading-relaxed max-w-sm mx-auto">
            {mode === 'login'
              ? 'Sign in with your university email to access your enrolled classes and revision plan.'
              : 'Create a student account to join classes using a teacher invite code.'}
          </p>
        </header>

        {(error || authError) && (
          <ErrorBanner
            message={error || authError || ''}
            onDismiss={() => {
              setError(null);
              clearAuthError();
            }}
          />
        )}

        <section
          aria-label={mode === 'login' ? 'Student Sign In Form' : 'Create Student Account Form'}
          className="rounded-xl bg-[#FFFFFF] border border-[#D5DFC9] p-6 sm:p-7"
        >
          <div className="flex gap-1 rounded-lg bg-[#FAF9F2] p-1 mb-5" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 rounded-md py-2 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-[#FFFFFF] text-[#344E41] shadow-sm'
                  : 'text-[#526B5D] hover:text-[#344E41]'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 rounded-md py-2 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-[#FFFFFF] text-[#344E41] shadow-sm'
                  : 'text-[#526B5D] hover:text-[#344E41]'
              }`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="full-name" className="block text-[13px] font-medium text-[#344E41] mb-1.5">
                  Full name
                </label>
                <input
                  id="full-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full rounded-lg border border-[#344E41]/20 bg-[#FAF9F2]/50 px-3.5 py-2.5 text-[14px] text-[#344E41] placeholder:text-[#6E8477] focus:border-[#84A98C] focus:bg-[#FFFFFF]"
                />
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-[13px] font-medium text-[#344E41] mb-1.5">
                University email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@university.edu"
                className="w-full rounded-lg border border-[#344E41]/20 bg-[#FAF9F2]/50 px-3.5 py-2.5 text-[14px] text-[#344E41] placeholder:text-[#6E8477] focus:border-[#84A98C] focus:bg-[#FFFFFF]"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-[13px] font-medium text-[#344E41] mb-1.5">
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
                minLength={mode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-lg border border-[#344E41]/20 bg-[#FAF9F2]/50 px-3.5 py-2.5 text-[14px] text-[#344E41] placeholder:text-[#6E8477] focus:border-[#84A98C] focus:bg-[#FFFFFF]"
              />
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Please wait...' : mode === 'login' ? 'Sign in to Student Portal' : 'Create Student Account'}
            </Button>
          </form>
        </section>
      </div>
    </main>
  );
};
