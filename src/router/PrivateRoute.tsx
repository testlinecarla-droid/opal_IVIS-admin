"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthRouteFallback } from '../components/ui/AuthRouteFallback';
import { getToken } from '../utils/storage';
import { ROUTES } from './routes';

interface PrivateRouteProps {
  children: React.ReactNode;
}

type PrivateAuthState = 'checking' | 'authenticated' | 'redirecting';

function resolveInitialPrivateState(): PrivateAuthState {
  if (typeof window === 'undefined') {
    return 'checking';
  }
  return getToken() ? 'authenticated' : 'redirecting';
}

const PrivateRoute = ({ children }: PrivateRouteProps) => {
  const router = useRouter();
  const [authState, setAuthState] = useState<PrivateAuthState>(resolveInitialPrivateState);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setAuthState('redirecting');
      router.replace(ROUTES.LOGIN);
      return;
    }
    setAuthState('authenticated');
  }, [router]);

  if (authState === 'checking') {
    return <AuthRouteFallback />;
  }

  if (authState === 'redirecting') {
    return <AuthRouteFallback message="Redirecting to sign in..." />;
  }

  return <>{children}</>;
};

export default PrivateRoute;
