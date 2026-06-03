"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getToken } from '../utils/storage';
import { ROUTES } from './routes';

interface PublicRouteProps {
  children: React.ReactNode;
}

const PublicRoute = ({ children }: PublicRouteProps) => {
  const router = useRouter();
  const [isGuest, setIsGuest] = useState<boolean | null>(null);

  useEffect(() => {
    const token = getToken();
    if (token) {
      router.replace(ROUTES.DASHBOARD);
    } else {
      setIsGuest(true);
    }
  }, [router]);

  if (isGuest === null) {
    return null;
  }

  return <>{children}</>;
};

export default PublicRoute;
