"use client";

import React from 'react';
import PermissionRoute from '@/features/auth/components/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';

export default function MasterManagementLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PermissionRoute required={PERMISSIONS.MASTERS_VIEW}>
      <div className="w-full flex flex-col pt-3 pb-8">
        <div className="w-full">{children}</div>
      </div>
    </PermissionRoute>
  );
}
