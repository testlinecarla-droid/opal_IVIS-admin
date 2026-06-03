"use client";

import PermissionRoute from '@/features/auth/components/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import CustomersPage from '@/features/customers/components/CustomersPage';

export default function CustomersRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.CUSTOMERS_VIEW}>
      <CustomersPage />
    </PermissionRoute>
  );
}
