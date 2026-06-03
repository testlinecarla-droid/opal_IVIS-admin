"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AuthRouteFallback } from '@/components/ui/AuthRouteFallback';
import { useAuth } from '@/features/auth/components/AuthProvider';
import { ROUTES } from '@/constants/routes';

interface PrivateRouteProps {
  children: React.ReactNode;
}

const PrivateRoute = ({ children }: PrivateRouteProps) => {
  const router = useRouter();
  const { status } = useAuth();

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace(ROUTES.LOGIN);
    }
  }, [status, router]);

  if (status === 'loading') {
    return <AuthRouteFallback message="Verifying session..." />;
  }

  if (status === 'unauthenticated') {
    return <AuthRouteFallback message="Redirecting to sign in..." />;
  }

  return <>{children}</>;
};

export default PrivateRoute;
