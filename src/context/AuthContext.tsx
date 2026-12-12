import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AuthConfig, AuthUser } from '../types';
import { api, setUnauthorizedHandler } from '../lib/api';

interface AuthContextValue {
  user: AuthUser | null;
  authConfig: AuthConfig;
  loading: boolean;
  refreshUser: () => Promise<AuthUser | null>;
  setAuthenticatedUser: (user: AuthUser) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authConfig, setAuthConfig] = useState<AuthConfig>({
    googleEnabled: false,
    googleClientId: null,
    smtpConfigured: false,
  });
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.auth.me();
      setUser(res.user);
      return res.user;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.auth.getConfig().catch(() => ({
        googleEnabled: false,
        googleClientId: null,
        smtpConfigured: false,
      })),
      api.auth
        .me()
        .then((r) => r.user)
        .catch(() => null),
    ]).then(([cfg, meUser]) => {
      if (!active) return;
      setAuthConfig(cfg);
      setUser(meUser);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authConfig,
        loading,
        refreshUser,
        setAuthenticatedUser: setUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
