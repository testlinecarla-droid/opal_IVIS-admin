"use client";

import PublicRoute from '@/router/PublicRoute';
import ForgotPasswordPage from '@/views/auth/ForgotPasswordPage';

export default function ForgotPasswordRoutePage() {
  return (
    <PublicRoute>
      <ForgotPasswordPage />
    </PublicRoute>
  );
}
