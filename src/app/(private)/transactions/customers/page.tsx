"use client";

import PermissionRoute from '@/router/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import CustomersPage from '@/views/customers/CustomersPage';

export default function CustomersRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.CUSTOMERS_VIEW}>
      <CustomersPage />
    </PermissionRoute>
  );
}
