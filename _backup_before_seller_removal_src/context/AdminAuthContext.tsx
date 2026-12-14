'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ToastContainer, toast } from 'react-toastify';
import axios from 'axios';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import Login from '../components/Login';
import type { AdminUser, ApiError } from '../types';

export const backendUrl =
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  'http://localhost:4000';
export const currency = '$';

export interface AdminAuthContextValue {
  token: string;
  setToken: (token: string) => void;
  adminUser: AdminUser | null;
  initialized: boolean;
  logout: () => Promise<void>;
  backendUrl: string;
  currency: string;
}

const AdminAuthContext = createContext<AdminAuthContextValue | undefined>(undefined);

const decodeTokenPayload = (jwt: string): AdminUser => JSON.parse(atob(jwt.split('.')[1]));

export const AdminAuthProvider = ({ children }: { children: ReactNode }) => {
  const [token, setToken] = useState('');
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [initialized, setInitialized] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const logout = useCallback(async () => {
    try {
      const activeToken = token || (typeof window !== 'undefined' ? localStorage.getItem('token') : '');
      if (activeToken) {
        await axios.post(
          backendUrl + '/api/v1/user/logout',
          {},
          { headers: { token: activeToken } }
        );
      }
    } catch (err) {
      const error = err as ApiError;
      console.error('Logout error:', error?.response?.data || error.message);
    } finally {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('token');
      }
      setToken('');
      setAdminUser(null);
      toast.info('Logged out from Admin / Seller panel');
      router.push('/login');
    }
  }, [router, token]);

  // The backend reads roles from the database, so a token can stop working before it expires
  // (role changed, account deleted, password changed). Any 401 on an authenticated call signs out locally.
  useEffect(() => {
    const id = axios.interceptors.response.use(
      (response) => response,
      (error: ApiError) => {
        const status = error?.response?.status;
        const url = String(error?.config?.url || '');
        const isAuthCall = /\/api\/v1\/user\/(admin|login|logout|register|register-seller|seller\/register|2fa\/verify-login)/.test(url);
        const sentToken = error?.config?.headers?.token || error?.config?.headers?.Authorization;
        if (status === 401 && sentToken && !isAuthCall) {
          if (typeof window !== 'undefined') localStorage.removeItem('token');
          setToken('');
          setAdminUser(null);
          toast.error(error?.response?.data?.message || 'Your session has ended. Please log in again.', { toastId: 'session-ended' });
          router.push('/login');
        }
        return Promise.reject(error);
      }
    );
    return () => axios.interceptors.response.eject(id);
  }, [router]);

  // Read stored token on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('token');
      if (stored) {
        try {
          const payload = decodeTokenPayload(stored);
          const expiryTime = payload.exp * 1000 - Date.now();
          if (expiryTime > 0) {
            setToken(stored);
            setAdminUser(payload);
          } else {
            localStorage.removeItem('token');
          }
        } catch {
          setToken(stored);
        }
      }
      setInitialized(true);
    }
  }, []);

  // Sync token state and decode adminUser payload
  useEffect(() => {
    if (!token) {
      setAdminUser(null);
      return;
    }

    if (typeof window !== 'undefined') {
      localStorage.setItem('token', token);
    }

    try {
      const payload = decodeTokenPayload(token);
      setAdminUser(payload);

      const expiryTime = payload.exp * 1000 - Date.now();
      if (expiryTime <= 0) {
        logout();
        return;
      }

      const timer = setTimeout(() => {
        logout();
      }, expiryTime);

      return () => clearTimeout(timer);
    } catch {
      // ignore
    }
  }, [token, logout]);

  // If logged in and on an auth page, redirect to /dashboard
  useEffect(() => {
    if (token && (pathname === '/login' || pathname === '/register')) {
      router.push('/dashboard');
    }
  }, [token, pathname, router]);

  const isAuthPage = pathname === '/login' || pathname === '/register';

  return (
    <AdminAuthContext.Provider
      value={{ token, setToken, adminUser, initialized, logout, backendUrl, currency }}
    >
      <div className="bg-neutral-50 dark:bg-neutral-975 text-neutral-950 dark:text-neutral-50 min-h-screen font-sans selection:bg-neutral-950 selection:text-white">
        <ToastContainer
          position="top-right"
          autoClose={2500}
          hideProgressBar={false}
          newestOnTop
          closeOnClick
          theme="light"
        />
        {isAuthPage ? (
          children
        ) : !token ? (
          <Login setToken={setToken} />
        ) : (
          <div className="h-screen flex flex-col overflow-hidden bg-neutral-50 dark:bg-neutral-975">
            <Navbar />
            <div className="flex-1 flex w-full min-h-0 overflow-hidden">
              <Sidebar />
              <main className="flex-1 min-w-0 h-full p-4 sm:p-6 lg:p-8 bg-neutral-50 dark:bg-neutral-975 text-neutral-950 dark:text-neutral-50 overflow-y-auto">
                {children}
              </main>
            </div>
          </div>
        )}
      </div>
    </AdminAuthContext.Provider>
  );
};

export const useAdminAuth = (): AdminAuthContextValue => {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used inside <AdminAuthProvider>');
  return ctx;
};
