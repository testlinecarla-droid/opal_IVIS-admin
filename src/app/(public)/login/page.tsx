"use client";

import PublicRoute from '@/router/PublicRoute';
import LoginPage from '@/views/auth/LoginPage';

export default function LoginRoutePage() {
  return (
    <PublicRoute>
      <LoginPage />
    </PublicRoute>
  );
}
