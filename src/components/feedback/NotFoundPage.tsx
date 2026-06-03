"use client";

import Link from 'next/link';
import { ROUTES } from '@/constants/routes';

const NotFoundPage = () => {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F6F8F9]">
      <div className="text-center px-6">
        <h1 className="text-6xl font-bold text-[#101828]">404</h1>
        <p className="mt-4 text-xl text-slate-500">Page not found</p>
        <p className="mt-2 text-sm text-slate-400">
          The page you requested does not exist or you may not have access.
        </p>
        <Link
          href={ROUTES.DASHBOARD}
          className="mt-6 inline-block rounded-xl bg-[#101828] px-6 py-3 text-white font-semibold hover:bg-neutral-800 transition-colors"
        >
          Go to dashboard
        </Link>
      </div>
    </div>
  );
};

export default NotFoundPage;
