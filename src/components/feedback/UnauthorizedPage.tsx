"use client";

import { redirectAfterLogin } from '@/utils/authRedirect';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/features/auth/components/AuthProvider';

const UnauthorizedPage = () => {
  const { status } = useAuth();

  const handleGoHome = () => {
    if (status === 'authenticated') {
      redirectAfterLogin();
      return;
    }
    window.location.href = ROUTES.LOGIN;
  };

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-center">
        <h1 className="text-6xl font-bold text-red-300">403</h1>
        <p className="mt-4 text-xl text-gray-500">
          You don&apos;t have permission to access this page
        </p>
        <button
          type="button"
          onClick={handleGoHome}
          className="mt-6 inline-block rounded-lg bg-indigo-600 px-6 py-3 text-white hover:bg-indigo-700 transition-colors"
        >
          {status === 'authenticated' ? 'Go to your home page' : 'Sign in'}
        </button>
      </div>
    </div>
  );
};

export default UnauthorizedPage;
