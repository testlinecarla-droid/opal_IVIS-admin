"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AuthRouteFallback } from '@/components/ui/AuthRouteFallback';
import { useAuth } from '@/features/auth/components/AuthProvider';
import { ROUTES } from '@/constants/routes';
import { resolveLandingRoute } from '@/utils/landingRoute';

export default function RootPage() {
  const router = useRouter();
  const { status } = useAuth();

  useEffect(() => {
    if (status === 'loading') {
      return;
    }
    router.replace(
      status === 'authenticated' ? resolveLandingRoute() : ROUTES.LOGIN,
    );
  }, [status, router]);

  return <AuthRouteFallback message="Starting application..." />;
}
