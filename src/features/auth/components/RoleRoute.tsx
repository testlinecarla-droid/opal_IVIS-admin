"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ROUTES } from '@/constants/routes';

interface RoleRouteProps {
  children: React.ReactNode;
  allowedRoles: string[];
  userRole?: string;
}

const RoleRoute = ({ children, allowedRoles, userRole }: RoleRouteProps) => {
  const router = useRouter();
  const [isAllowed, setIsAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    if (!userRole || !allowedRoles.includes(userRole)) {
      router.replace(ROUTES.UNAUTHORIZED);
    } else {
      setIsAllowed(true);
    }
  }, [userRole, allowedRoles, router]);

  if (isAllowed === null) {
    return null;
  }

  return <>{children}</>;
};

export default RoleRoute;
