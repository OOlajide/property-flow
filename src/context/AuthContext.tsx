import React, { createContext, useContext, useState, useCallback } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import type { UserRole } from '../lib/nigerianData';

export interface AuthUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  isDemo: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  error: string | null;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerAccount: (payload: {
    email: string;
    password: string;
    fullName: string;
    phone: string;
  }) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  apiFetch: <T = unknown>(path: string, options?: RequestInit) => Promise<T>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const apiFetch = useCallback(
    async <T = unknown,>(path: string, options: RequestInit = {}): Promise<T> => {
      const headers = new Headers(options.headers || {});
      if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
        headers.set('Content-Type', 'application/json');
      }
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }

      const response = await fetch(path, { ...options, headers });
      const contentType = response.headers.get('content-type') || '';

      if (!response.ok) {
        let message = `Request failed (${response.status})`;
        if (contentType.includes('application/json')) {
          const data = await response.json().catch(() => null);
          if (data?.error) message = data.error;
        }
        throw new Error(message);
      }

      if (contentType.includes('text/csv')) {
        return (await response.text()) as unknown as T;
      }

      return (await response.json()) as T;
    },
    [token]
  );

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Sign-in failed.');
      }
      setToken(data.token);
      setUser(data.user);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in.';
      setError(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const registerAccount = useCallback(
    async (payload: { email: string; password: string; fullName: string; phone: string }) => {
      setLoading(true);
      setError(null);
      try {
        const resp = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || 'Registration failed.');
        }
        setToken(data.token);
        setUser(data.user);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to create account.';
        setError(msg);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const loginWithGoogle = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const credential = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await credential.user.getIdToken();
      const resp = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Unable to verify Google session.');
      }
      setToken(idToken);
      setUser(data.user);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setError(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setToken(null);
    setUser(null);
    try {
      await signOut(auth);
    } catch {
      // Ignore if not signed into Firebase
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        error,
        loginWithEmail,
        registerAccount,
        loginWithGoogle,
        logout,
        apiFetch,
        clearError,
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
