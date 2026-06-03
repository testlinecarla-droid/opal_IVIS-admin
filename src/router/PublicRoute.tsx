"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthRouteFallback } from '../components/ui/AuthRouteFallback';
import { getToken } from '../utils/storage';
import { ROUTES } from './routes';

interface PublicRouteProps {
  children: React.ReactNode;
}

type PublicAuthState = 'checking' | 'guest' | 'redirecting';

function resolveInitialPublicState(): PublicAuthState {
  if (typeof window === 'undefined') {
    return 'checking';
  }
  return getToken() ? 'redirecting' : 'guest';
}

const PublicRoute = ({ children }: PublicRouteProps) => {
  const router = useRouter();
  const [authState, setAuthState] = useState<PublicAuthState>(resolveInitialPublicState);

  useEffect(() => {
    const token = getToken();
    if (token) {
      setAuthState('redirecting');
      router.replace(ROUTES.DASHBOARD);
      return;
    }
    setAuthState('guest');
  }, [router]);

  if (authState === 'checking') {
    return <AuthRouteFallback />;
  }

  if (authState === 'redirecting') {
    return <AuthRouteFallback message="Redirecting..." />;
  }

  return <>{children}</>;
};

export default PublicRoute;
