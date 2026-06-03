"use client";

import { useEffect, useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from '@/lib/queryClient';
import { AppToaster } from '@/components/feedback/AppToaster';
import { AuthProvider } from '@/features/auth/components/AuthProvider';
import { resolveLandingRoute } from '@/utils/landingRoute';

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => createQueryClient());

  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'auth_token' && !e.newValue) {
        window.location.href = '/login';
        return;
      }
      if (
        (e.key === 'auth_token' || e.key === 'auth_permissions') &&
        e.newValue &&
        window.location.pathname === '/login'
      ) {
        window.location.href = resolveLandingRoute();
      }
      if (e.key === 'auth_permissions') {
        window.dispatchEvent(new Event('ivis-auth-session-updated'));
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
