import { useCallback } from 'react';
import { PERMISSIONS, type Permission } from '../constants/permissions';
import { useAuth } from '@/features/auth/components/AuthProvider';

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

  return {
    isAuthenticated,
    user,
    permissions,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    hasRole,
    canViewDashboard: hasPermission(PERMISSIONS.DASHBOARD_VIEW),
    canViewAppointments: hasPermission(PERMISSIONS.APPOINTMENTS_VIEW),
    canCreateAppointments: hasPermission(PERMISSIONS.APPOINTMENTS_CREATE),
    canEditAppointments: hasPermission(PERMISSIONS.APPOINTMENTS_UPSERT),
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
    canViewUsers: hasPermission(PERMISSIONS.USER_VIEW),
    canCreateUsers: hasPermission(PERMISSIONS.USER_CREATE),
    canEditUsers: hasPermission(PERMISSIONS.USER_EDIT),
    canDeleteUsers: hasPermission(PERMISSIONS.USER_DELETE),
    canViewRoles: hasPermission(PERMISSIONS.PERMISSIONS_VIEW),
    canManageRoles: hasPermission(PERMISSIONS.PERMISSIONS_UPSERT),
    canDeleteRoles: hasPermission(PERMISSIONS.PERMISSIONS_DELETE),
  };
}
