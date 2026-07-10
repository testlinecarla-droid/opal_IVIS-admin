"use client";

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthRouteFallback } from '@/components/ui/AuthRouteFallback';
import { ROUTES } from '@/constants/routes';
import { applyAuthSession } from '@/utils/authSession';
import { markImpersonationTab } from '@/utils/storage';
import type { LoginResponse } from '@/types/auth.interface';

export const IMPERSONATION_READY_MESSAGE = 'IVIS_IMPERSONATION_READY';
export const IMPERSONATION_TOKENS_MESSAGE = 'IVIS_IMPERSONATION_TOKENS';

interface ImpersonationTokensPayload {
  type: typeof IMPERSONATION_TOKENS_MESSAGE;
  data: LoginResponse;
}

const HANDOFF_TIMEOUT_MS = 5000;

/**
 * Landing page for the new tab opened by "Login as" (Super Admin
 * impersonation). This tab starts with no session at all — it marks itself
 * as an impersonation tab (so every storage.ts read/write for its lifetime
 * goes to this tab's own sessionStorage, never the opener's localStorage),
 * then waits for the opener to postMessage the target user's tokens.
 */
export function ImpersonateSessionPage() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const handledRef = useRef(false);

  useEffect(() => {
    if (!window.opener) {
      setFailed(true);
      return;
    }

    markImpersonationTab();

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.opener) {
        return;
      }
      const payload = event.data as Partial<ImpersonationTokensPayload> | undefined;
      if (payload?.type !== IMPERSONATION_TOKENS_MESSAGE || !payload.data) {
        return;
      }
      handledRef.current = true;
      applyAuthSession(payload.data, true);
      router.replace(ROUTES.USERS_MANAGEMENT);
    };

    window.addEventListener('message', onMessage);
    window.opener.postMessage({ type: IMPERSONATION_READY_MESSAGE }, window.location.origin);

    const timeout = window.setTimeout(() => {
      if (!handledRef.current) {
        setFailed(true);
      }
    }, HANDOFF_TIMEOUT_MS);

    return () => {
      window.removeEventListener('message', onMessage);
      window.clearTimeout(timeout);
    };
  }, [router]);

  if (failed) {
    return (
      <AuthRouteFallback message="Couldn't start this session. Close this tab and try 'Login as' again." />
    );
  }

  return <AuthRouteFallback message="Setting up session..." />;
}
