"use client";

import PermissionRoute from '@/features/auth/components/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import PaymentsPage from '@/features/payments/components/PaymentsPage';

export default function PaymentsRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.PAYMENTS_VIEW}>
      <PaymentsPage />
    </PermissionRoute>
  );
}
