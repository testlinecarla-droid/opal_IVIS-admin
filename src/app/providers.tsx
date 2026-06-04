"use client";

import { useEffect, useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from '@/lib/queryClient';
import { AppToaster } from '@/components/feedback/AppToaster';
import { AuthProvider } from '@/features/auth/components/AuthProvider';
import { AUTH_SESSION_UPDATED_EVENT } from '@/utils/authSession';
import { ROUTES } from '@/constants/routes';
import { resolveLandingRoute } from '@/utils/landingRoute';
import { markTabSessionSynced } from '@/utils/sessionSync';

const AUTH_STORAGE_KEYS = new Set([
  'auth_token',
  'auth_refresh_token',
  'auth_expires_at',
  'auth_user',
  'auth_permissions',
]);

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => createQueryClient());

  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (!e.key || !AUTH_STORAGE_KEYS.has(e.key)) {
        return;
      }

      if (e.key === 'auth_refresh_token' && !e.newValue) {
        window.location.replace(ROUTES.LOGIN);
        return;
      }

      if (e.newValue) {
        if (e.key === 'auth_token' || e.key === 'auth_refresh_token') {
          markTabSessionSynced();
        }
        window.dispatchEvent(new Event(AUTH_SESSION_UPDATED_EVENT));
        if (window.location.pathname === ROUTES.LOGIN) {
          window.location.replace(resolveLandingRoute());
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        {children}
        <AppToaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}
