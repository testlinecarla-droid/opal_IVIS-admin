"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getToken } from '../utils/storage';
import { ROUTES } from './routes';

interface PrivateRouteProps {
  children: React.ReactNode;
}

const PrivateRoute = ({ children }: PrivateRouteProps) => {
  const router = useRouter();
  const [isAuth, setIsAuth] = useState<boolean | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace(ROUTES.LOGIN);
    } else {
      setIsAuth(true);
    }
  }, [router]);

  if (isAuth === null) {
    return null;
  }

  return <>{children}</>;
};

export default PrivateRoute;
