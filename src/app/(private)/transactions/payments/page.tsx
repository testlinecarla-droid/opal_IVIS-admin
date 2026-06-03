"use client";

import PermissionRoute from '@/router/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import PaymentsPage from '@/views/payments/PaymentsPage';

export default function PaymentsRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.PAYMENTS_VIEW}>
      <PaymentsPage />
    </PermissionRoute>
  );
}
