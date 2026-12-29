import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiClient,
  clearAuthTokens,
  refreshAccessToken,
  registerAuthHandlers,
  setAuthTokens,
} from '../lib/apiClient';
import type { AuthTokens, User } from '../types/api';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  authError: string | null;
  login: (email: string, password: string) => Promise<User>;
  register: (fullName: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const clearSession = useCallback(() => {
    clearAuthTokens();
    setUser(null);
  }, []);

  useEffect(() => {
    registerAuthHandlers({
      onUnauthorized: () => {
        setUser(null);
        setAuthError('Your session expired. Please sign in again.');
      },
      onForbidden: (detail) => {
        setAuthError(detail);
      },
    });
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const access = await refreshAccessToken();
        if (!access) {
          if (active) setLoading(false);
          return;
        }
        const me = await apiClient.get<User>('/auth/me');
        if (active) setUser(me);
      } catch {
        clearAuthTokens();
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const applyTokens = useCallback((tokens: AuthTokens) => {
    setAuthTokens(tokens.access_token, tokens.refresh_token ?? null);
    setUser(tokens.user);
    setAuthError(null);
    return tokens.user;
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const tokens = await apiClient.post<AuthTokens>(
        '/auth/login',
        { email, password },
        { skipAuth: true, skipRefresh: true }
      );
      return applyTokens(tokens);
    },
    [applyTokens]
  );

  const register = useCallback(
    async (fullName: string, email: string, password: string) => {
      const tokens = await apiClient.post<AuthTokens>(
        '/auth/register',
        { full_name: fullName, email, password },
        { skipAuth: true, skipRefresh: true }
      );
      return applyTokens(tokens);
    },
    [applyTokens]
  );

  const logout = useCallback(async () => {
    try {
      await apiClient.post('/auth/logout', {}, { skipRefresh: true });
    } catch {
      // Clear local session regardless of network outcome
    } finally {
      clearSession();
      setAuthError(null);
    }
  }, [clearSession]);

  const refreshProfile = useCallback(async () => {
    const me = await apiClient.get<User>('/auth/me');
    setUser(me);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,
        login,
        register,
        logout,
        refreshProfile,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
