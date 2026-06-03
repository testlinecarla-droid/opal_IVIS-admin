"use client";

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AuthRouteFallback } from '@/components/ui/AuthRouteFallback';
import { ROUTES } from '@/constants/routes';
import type { Permission } from '@/constants/permissions';
import { useAuth } from '@/features/auth/components/AuthProvider';
import { usePermissions } from '@/hooks/usePermissions';
import { resolveLandingRoute } from '@/utils/landingRoute';

interface PermissionRouteProps {
  children: React.ReactNode;
  required: Permission | Permission[];
  match?: 'any' | 'all';
}

const PermissionRoute = ({ children, required, match = 'any' }: PermissionRouteProps) => {
  const router = useRouter();
  const pathname = usePathname();
  const { status } = useAuth();
  const { hasAnyPermission, hasAllPermissions } = usePermissions();
  const [isAllowed, setIsAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    if (status === 'loading') {
      return;
    }
    if (status === 'unauthenticated') {
      return;
    }

    const keys = Array.isArray(required) ? required : [required];
    const allowed = match === 'all' ? hasAllPermissions(...keys) : hasAnyPermission(...keys);
    if (allowed) {
      setIsAllowed(true);
      return;
    }

    const landing = resolveLandingRoute();
    if (landing !== ROUTES.UNAUTHORIZED && landing !== pathname) {
      window.location.replace(landing);
      return;
    }

    router.replace(ROUTES.UNAUTHORIZED);
  }, [required, match, hasAnyPermission, hasAllPermissions, router, status, pathname]);

  if (status === 'loading' || isAllowed === null) {
    return <AuthRouteFallback message="Checking access..." />;
  }

  if (!isAllowed) {
    return <AuthRouteFallback message="Redirecting..." />;
  }

  return <>{children}</>;
};

export default PermissionRoute;
