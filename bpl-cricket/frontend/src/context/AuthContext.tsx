import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (fullName: string, email: string, password: string, phone?: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  isAdmin: boolean;
  isScorer: boolean;
  isEditor: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const token = localStorage.getItem('bpl_access_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
    } catch {
      localStorage.removeItem('bpl_access_token');
      localStorage.removeItem('bpl_refresh_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (email: string, password: string): Promise<User> => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('bpl_access_token', data.accessToken);
    localStorage.setItem('bpl_refresh_token', data.refreshToken);
    setUser(data.user);
    return data.user;
  };

  const register = async (fullName: string, email: string, password: string, phone?: string): Promise<User> => {
    const { data } = await api.post('/auth/register', { fullName, email, password, phone });
    localStorage.setItem('bpl_access_token', data.accessToken);
    localStorage.setItem('bpl_refresh_token', data.refreshToken);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore network error on logout
    }
    localStorage.removeItem('bpl_access_token');
    localStorage.removeItem('bpl_refresh_token');
    setUser(null);
  };

  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';
  const isScorer = user?.role === 'SCORER' || isAdmin;
  const isEditor = user?.role === 'EDITOR' || isAdmin;

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshProfile, isAdmin, isScorer, isEditor }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
