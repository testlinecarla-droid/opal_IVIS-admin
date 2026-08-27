import { useCallback } from 'react';
import { PERMISSIONS, type Permission } from '../constants/permissions';
import { MODULE_PERMISSION_MAP } from '../constants/roleAccessMatrix';
import { useAuth } from '@/features/auth/components/AuthProvider';

type SubmoduleEntry = { create: string[]; edit: string[]; view: string[] };
type SubmoduleMap = { submodules?: Record<string, SubmoduleEntry> };

/**
 * Permission checks from AuthProvider session (login / refresh / storage).
 */
export function usePermissions() {
  const { status, user, permissions } = useAuth();
  const isAuthenticated = status === 'authenticated';

  const hasPermission = useCallback(
    (permission: Permission): boolean => {
      if (!isAuthenticated) return false;
      return permissions.includes(permission);
    },
    [isAuthenticated, permissions],
  );

  const hasAnyPermission = useCallback(
    (...keys: Permission[]): boolean => {
      if (!isAuthenticated) return false;
      return keys.some((key) => permissions.includes(key));
    },
    [isAuthenticated, permissions],
  );

  const hasAllPermissions = useCallback(
    (...keys: Permission[]): boolean => {
      if (!isAuthenticated) return false;
      return keys.every((key) => permissions.includes(key));
    },
    [isAuthenticated, permissions],
  );

  const hasRole = useCallback(
    (role: string): boolean => {
      if (!user?.role) return false;
      return user.role.trim().toLowerCase() === role.trim().toLowerCase();
    },
    [user],
  );

  /** Check a specific submodule action via MODULE_PERMISSION_MAP. */
  const hasSubmodulePermission = useCallback(
    (module: string, submodule: string, action: 'view' | 'create' | 'edit'): boolean => {
      if (!isAuthenticated) return false;
      const entry = MODULE_PERMISSION_MAP[module] as SubmoduleMap | undefined;
      const subKeys: string[] = entry?.submodules?.[submodule]?.[action] ?? [];
      return subKeys.some((k) => permissions.includes(k as Permission));
    },
    [isAuthenticated, permissions],
  );

  return {
    isAuthenticated,
    user,
    permissions,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    hasRole,
    hasSubmodulePermission,
    canViewDashboard: hasPermission(PERMISSIONS.DASHBOARD_VIEW),
    canViewAppointments: hasPermission(PERMISSIONS.APPOINTMENTS_VIEW),
    canCreateAppointments: hasPermission(PERMISSIONS.APPOINTMENTS_CREATE),
    canEditAppointments: hasPermission(PERMISSIONS.APPOINTMENTS_UPSERT),
    canDeleteAppointments: hasPermission(PERMISSIONS.APPOINTMENTS_DELETE),
    canViewPayments: hasPermission(PERMISSIONS.PAYMENTS_VIEW),
    canCreatePayments: hasPermission(PERMISSIONS.PAYMENTS_CREATE),
    canEditPayments: hasPermission(PERMISSIONS.PAYMENTS_UPSERT),
    canViewJobs: hasPermission(PERMISSIONS.JOBS_VIEW),
    canCreateJobs: hasPermission(PERMISSIONS.JOBS_CREATE),
    canEditJobs: hasPermission(PERMISSIONS.JOBS_UPSERT),
    canViewMasters: hasPermission(PERMISSIONS.MASTERS_VIEW),
    canCreateMasters: hasPermission(PERMISSIONS.MASTERS_CREATE),
    canEditMasters: hasPermission(PERMISSIONS.MASTERS_UPSERT),
    canDeleteMasters: hasPermission(PERMISSIONS.MASTERS_DELETE),
    canViewVehicleRecords: hasPermission(PERMISSIONS.VEHICLE_RECORDS_VIEW),
    canViewCustomers: hasPermission(PERMISSIONS.CUSTOMERS_VIEW),
    canViewRop: hasPermission(PERMISSIONS.ROP_VIEW),
    canViewFileProcessing: hasPermission(PERMISSIONS.FILE_PROCESSING_VIEW),
    canViewReports: hasPermission(PERMISSIONS.REPORTS_VIEW),
    canViewConfiguration: hasPermission(PERMISSIONS.CONFIGURATION_VIEW),
    canViewSync: hasPermission(PERMISSIONS.SYNC_VIEW),
    canTriggerSync: hasPermission(PERMISSIONS.SYNC_TRIGGER),
    canViewUsers: hasPermission(PERMISSIONS.USER_VIEW),
    canCreateUsers: hasPermission(PERMISSIONS.USER_CREATE),
    canEditUsers: hasPermission(PERMISSIONS.USER_EDIT),
    canDeleteUsers: hasPermission(PERMISSIONS.USER_DELETE),
    canImpersonateUsers: hasPermission(PERMISSIONS.USER_IMPERSONATE),
    canViewRoles:   hasPermission(PERMISSIONS.PERMISSIONS_VIEW),
    canManageRoles: hasPermission(PERMISSIONS.PERMISSIONS_UPSERT),
    canDeleteRoles: hasPermission(PERMISSIONS.PERMISSIONS_DELETE),
    // Camera / ANPR submodule (master_management.camera_anpr)
    canViewCameraAnpr:   hasPermission(PERMISSIONS.ANPR_VIEW),
    canCreateCameraAnpr: hasPermission(PERMISSIONS.ANPR_CREATE),
    canEditCameraAnpr:   hasPermission(PERMISSIONS.ANPR_UPSERT),
  };
}
