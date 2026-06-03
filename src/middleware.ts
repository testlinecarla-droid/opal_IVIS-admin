import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Next.js entry — must live at `src/middleware.ts` (not under `middlewares/`).
 *
 * JWT session is in localStorage; auth is enforced client-side (PrivateRoute / PublicRoute).
 * Extend here when moving to httpOnly cookies (redirect unauthenticated users, etc.).
 */
const PUBLIC_PATH_PREFIXES = [
  '/login',
  '/forgot-password',
  '/unauthorized-access',
] as const;

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  // Cookie-based auth checks go here later; for now pass through to client guards.
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'],
};
