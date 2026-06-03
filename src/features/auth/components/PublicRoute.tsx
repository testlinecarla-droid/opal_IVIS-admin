"use client";

import { useEffect, useRef } from 'react';
import { AuthRouteFallback } from '@/components/ui/AuthRouteFallback';
import { useAuth } from '@/features/auth/components/AuthProvider';
import { redirectAfterLogin } from '@/utils/authRedirect';

interface PublicRouteProps {
  children: React.ReactNode;
}

const PublicRoute = ({ children }: PublicRouteProps) => {
  const { status } = useAuth();
  const redirectStarted = useRef(false);

  useEffect(() => {
    if (status !== 'authenticated' || redirectStarted.current) {
      return;
    }
    redirectStarted.current = true;
    redirectAfterLogin();
  }, [status]);

  if (status === 'loading') {
    return <AuthRouteFallback message="Checking session..." />;
  }

  if (status === 'authenticated') {
    return <AuthRouteFallback message="Redirecting to dashboard..." />;
  }

  return <>{children}</>;
};

export default PublicRoute;
