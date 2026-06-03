"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AuthRouteFallback } from '@/components/ui/AuthRouteFallback';
import { useAuth } from '@/features/auth/components/AuthProvider';
import { resolveLandingRoute } from '@/utils/landingRoute';

interface PublicRouteProps {
  children: React.ReactNode;
}

const PublicRoute = ({ children }: PublicRouteProps) => {
  const router = useRouter();
  const { status } = useAuth();

  useEffect(() => {
    if (status === 'authenticated') {
      router.replace(resolveLandingRoute());
    }
  }, [status, router]);

  if (status === 'loading') {
    return <AuthRouteFallback message="Checking session..." />;
  }

  if (status === 'authenticated') {
    return <AuthRouteFallback message="Redirecting to dashboard..." />;
  }

  return <>{children}</>;
};

export default PublicRoute;
