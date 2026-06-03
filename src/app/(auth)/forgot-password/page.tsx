"use client";

import PublicRoute from '@/features/auth/components/PublicRoute';
import ForgotPasswordPage from '@/features/auth/components/ForgotPasswordPage';

export default function ForgotPasswordRoutePage() {
  return (
    <PublicRoute>
      <ForgotPasswordPage />
    </PublicRoute>
  );
}
