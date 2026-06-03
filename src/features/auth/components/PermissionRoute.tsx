"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ROUTES } from '@/constants/routes';
import type { Permission } from '@/constants/permissions';
import { usePermissions } from '@/hooks/usePermissions';

interface PermissionRouteProps {
  children: React.ReactNode;
  required: Permission | Permission[];
  match?: 'any' | 'all';
}

const PermissionRoute = ({ children, required, match = 'any' }: PermissionRouteProps) => {
  const router = useRouter();
  const { hasAnyPermission, hasAllPermissions } = usePermissions();
  const [isAllowed, setIsAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    const keys = Array.isArray(required) ? required : [required];
    const allowed = match === 'all' ? hasAllPermissions(...keys) : hasAnyPermission(...keys);
    if (!allowed) {
      router.replace(ROUTES.UNAUTHORIZED);
    } else {
      setIsAllowed(true);
    }
  }, [required, match, hasAnyPermission, hasAllPermissions, router]);

  if (isAllowed === null) {
    return null;
  }

  return <>{children}</>;
};

export default PermissionRoute;
