"use client";

import PublicRoute from '@/features/auth/components/PublicRoute';
import LoginPage from '@/features/auth/components/LoginPage';

export default function LoginRoutePage() {
  return (
    <PublicRoute>
      <LoginPage />
    </PublicRoute>
  );
}
