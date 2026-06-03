"use client";

import PrivateRoute from '@/router/PrivateRoute';
import MainLayout from '@/components/layout/MainLayout';

export default function PrivateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PrivateRoute>
      <MainLayout>{children}</MainLayout>
    </PrivateRoute>
  );
}
