"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AuthRouteFallback } from '@/components/ui/AuthRouteFallback';
import { useAuth } from '@/features/auth/components/AuthProvider';
import { ROUTES } from '@/constants/routes';
import { getRefreshToken, getToken } from '@/utils/storage';

interface PrivateRouteProps {
  children: React.ReactNode;
}

const PrivateRoute = ({ children }: PrivateRouteProps) => {
  const router = useRouter();
  const { status, bootstrap } = useAuth();

  useEffect(() => {
    if (status === 'unauthenticated') {
      if (getToken() && getRefreshToken()) {
        void bootstrap();
        return;
      }
      router.replace(ROUTES.LOGIN);
    }
  }, [status, router, bootstrap]);

  if (status === 'loading') {
    return <AuthRouteFallback message="Verifying session..." />;
  }

  if (status === 'unauthenticated') {
    return <AuthRouteFallback message="Redirecting to sign in..." />;
  }

  return <>{children}</>;
};

export default PrivateRoute;
