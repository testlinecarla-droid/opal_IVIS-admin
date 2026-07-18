"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { ROUTES } from '@/constants/routes';
import { authService } from '@/features/auth/api/auth.api';
import { useAuth } from '@/features/auth/components/AuthProvider';
import { redirectAfterLogin } from '@/utils/authRedirect';
import { getApiErrorMessage, isEndpointUnavailableError } from '@/lib/apiResponse';
import { isEmail, isRequired } from '@/utils/validators';
import { staticAssetUrl } from '@/utils/staticAsset';
import OnboardingSyncView, {
  type OnboardingSyncPhase,
} from '@/features/auth/components/OnboardingSyncView';
import type { LoginPayload, OnboardingCentreInfo } from '@/types/auth.interface';

import opalImg from '@/assets/images/opal_img.svg';
import loginRightBg from '@/assets/images/login_right_background.svg';

const OPAL_LOGO_URL = staticAssetUrl(opalImg);
const LOGIN_BG_URL = staticAssetUrl(loginRightBg);

const RETRY_INTERVAL_MS = 2000;
const RETRY_TIMEOUT_MS = 2 * 60 * 1000;
// Repeated actual errors (not the expected "still in progress" wait) are
// capped separately and much lower — no point silently spinning for the
// full 2-minute timeout when the same request keeps failing outright.
const MAX_ERROR_RETRIES = 6;
const REDIRECT_AFTER_FAILURE_MS = 4000;

function getHttpStatus(err: unknown): number | undefined {
  return err && typeof err === 'object' && 'response' in err
    ? (err as { response?: { status?: number } }).response?.status
    : undefined;
}

function resolveLoginErrorMessage(err: unknown): string {
  if (getHttpStatus(err) === 401) return 'Invalid email or password';
  if (isEndpointUnavailableError(err)) {
    return 'Cannot reach the server. Please check your connection or try again shortly.';
  }
  return getApiErrorMessage(err, 'An error occurred. Please try again.');
}

// 401/403 are definitive — retrying won't change the outcome. Everything
// else (network blips, 503 CENTRAL_DB_UNAVAILABLE, a transient 500 from a
// crashed sync) is treated as transient: keep the loading state alive and
// retry quietly rather than flashing an error at the user mid-setup.
function isTerminalLoginError(err: unknown): boolean {
  const status = getHttpStatus(err);
  return status === 401 || status === 403;
}

const TIMEOUT_MESSAGE =
  "This is taking longer than expected. Please contact your administrator if this continues.";

const REPEATED_ERROR_MESSAGE =
  "We're sorry — centre onboarding is running into a repeated error. Please contact your administrator for further setup assistance.";

const LoginPage: React.FC = () => {
  const { refreshSession } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Validation state
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Onboarding Sync handshake state
  const [syncPhase, setSyncPhase] = useState<OnboardingSyncPhase | null>(null);
  const [onboardingCentre, setOnboardingCentre] = useState<OnboardingCentreInfo | undefined>(undefined);
  const [syncError, setSyncError] = useState('');
  const [syncResolved, setSyncResolved] = useState(false);
  const [syncRetryNotice, setSyncRetryNotice] = useState('');
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const redirectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPayloadRef = useRef<LoginPayload | null>(null);
  // Consecutive actual-error count across the onboarding handshake — reset on
  // any non-throwing response, capped at MAX_ERROR_RETRIES (see failWithRepeatedErrors).
  const errorRetryCountRef = useRef(0);

  useEffect(() => {
    return () => {
      if (retryTimeoutRef.current) clearTimeout(retryTimeoutRef.current);
      if (redirectTimeoutRef.current) clearTimeout(redirectTimeoutRef.current);
    };
  }, []);

  const clearRetryTimer = () => {
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }
  };

  const clearRedirectTimer = () => {
    if (redirectTimeoutRef.current) {
      clearTimeout(redirectTimeoutRef.current);
      redirectTimeoutRef.current = null;
    }
  };

  const finishSuccess = useCallback(() => {
    refreshSession();
    toast.success('Successfully signed in.');
    // Don't clear syncPhase here — redirectAfterLogin() does a full page
    // navigation that tears down this whole tree anyway. Hiding the overlay
    // first would flash the bare login form for a frame before the browser
    // actually leaves the page.
    redirectAfterLogin();
  }, [refreshSession]);

  const failWithTimeout = useCallback(() => {
    setSyncPhase('error');
    setSyncError(TIMEOUT_MESSAGE);
  }, []);

  const resetSyncState = useCallback(() => {
    clearRetryTimer();
    clearRedirectTimer();
    setSyncPhase(null);
    setSyncResolved(false);
    setSyncError('');
    setSyncRetryNotice('');
    setOnboardingCentre(undefined);
    setPassword('');
    lastPayloadRef.current = null;
    errorRetryCountRef.current = 0;
  }, []);

  // Same failure kept happening MAX_ERROR_RETRIES times in a row — stop
  // silently retrying, tell the user plainly, and hand them back to the
  // plain login form instead of leaving the wizard spinning forever.
  const failWithRepeatedErrors = useCallback(() => {
    clearRetryTimer();
    setSyncPhase('error');
    setSyncError(REPEATED_ERROR_MESSAGE);
    setSyncRetryNotice('');
    redirectTimeoutRef.current = setTimeout(() => {
      resetSyncState();
    }, REDIRECT_AFTER_FAILURE_MS);
  }, [resetSyncState]);

  const pollOnboardingRef = useRef<((payload: LoginPayload, startedAt: number) => void) | null>(null);

  const pollOnboarding = useCallback(
    (payload: LoginPayload, startedAt: number) => {
      retryTimeoutRef.current = setTimeout(async () => {
        const timedOut = Date.now() - startedAt >= RETRY_TIMEOUT_MS;

        try {
          const result = await authService.login(payload, true);
          // The request itself succeeded (whatever the status) — the error
          // streak is over, drop back to the default "still working" copy.
          errorRetryCountRef.current = 0;
          setSyncRetryNotice('');

          if (result.status === 'SUCCESS') {
            setSyncError('');
            setSyncResolved(true);
            return;
          }

          if (result.status === 'CONFIRMATION_REQUIRED') {
            if (payload.confirmOnboarding) {
              // Already confirmed once (e.g. a stale/interrupted sync got
              // reclaimed server-side) — resume automatically, don't ask again.
              if (timedOut) return failWithTimeout();
              pollOnboardingRef.current?.(payload, startedAt);
              return;
            }
            setOnboardingCentre(result.centre);
            setSyncPhase('confirm');
            return;
          }

          // ONBOARDING_IN_PROGRESS — keep waiting.
          setSyncError('');
          if (timedOut) return failWithTimeout();
          pollOnboardingRef.current?.(payload, startedAt);
        } catch (err) {
          if (isTerminalLoginError(err)) {
            setSyncPhase('error');
            setSyncError(resolveLoginErrorMessage(err));
            return;
          }

          errorRetryCountRef.current += 1;
          if (errorRetryCountRef.current >= MAX_ERROR_RETRIES) {
            failWithRepeatedErrors();
            return;
          }
          // Transient error mid-sync — keep the loading state alive, retry
          // quietly, but let the on-screen copy reflect that something is
          // being retried rather than looking stuck.
          setSyncRetryNotice(
            `Resolving a temporary issue… (attempt ${errorRetryCountRef.current}/${MAX_ERROR_RETRIES})`,
          );
          if (timedOut) return failWithTimeout();
          pollOnboardingRef.current?.(payload, startedAt);
        }
      }, RETRY_INTERVAL_MS);
    },
    [failWithTimeout, failWithRepeatedErrors],
  );

  useEffect(() => {
    pollOnboardingRef.current = pollOnboarding;
  }, [pollOnboarding]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError('');
    setPasswordError('');
    setLoginError('');

    let hasError = false;

    if (!isRequired(email)) {
      setEmailError('Email is required');
      hasError = true;
    } else if (!isEmail(email)) {
      setEmailError('Please enter a valid email address');
      hasError = true;
    }

    if (!isRequired(password)) {
      setPasswordError('Password is required');
      hasError = true;
    }

    if (hasError) return;

    setIsLoading(true);

    const payload: LoginPayload = { email: email.trim(), password };

    try {
      const result = await authService.login(payload);

      if (result.status === 'SUCCESS') {
        finishSuccess();
        return;
      }

      if (result.status === 'CONFIRMATION_REQUIRED') {
        lastPayloadRef.current = payload;
        setOnboardingCentre(result.centre);
        setSyncResolved(false);
        setSyncPhase('confirm');
        return;
      }

      // ONBOARDING_IN_PROGRESS — another request already confirmed the sync.
      lastPayloadRef.current = payload;
      errorRetryCountRef.current = 0;
      setSyncRetryNotice('');
      setOnboardingCentre(undefined);
      setSyncResolved(false);
      setSyncPhase('syncing');
      pollOnboarding(payload, Date.now());
    } catch (err: unknown) {
      const msg = resolveLoginErrorMessage(err);
      setLoginError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmOnboarding = async (selectedSuperAdminIds: string[]) => {
    const payload: LoginPayload = {
      email: email.trim(),
      password,
      confirmOnboarding: true,
      selectedSuperAdminIds,
    };
    lastPayloadRef.current = payload;
    errorRetryCountRef.current = 0;
    setSyncError('');
    setSyncRetryNotice('');
    setSyncResolved(false);
    setSyncPhase('syncing');

    try {
      const result = await authService.login(payload, true);
      if (result.status === 'SUCCESS') {
        setSyncResolved(true);
      } else if (result.status === 'CONFIRMATION_REQUIRED') {
        setOnboardingCentre(result.centre);
        setSyncPhase('confirm');
      } else {
        pollOnboarding(payload, Date.now());
      }
    } catch (err) {
      if (isTerminalLoginError(err)) {
        setSyncPhase('error');
        setSyncError(resolveLoginErrorMessage(err));
        return;
      }

      errorRetryCountRef.current += 1;
      if (errorRetryCountRef.current >= MAX_ERROR_RETRIES) {
        failWithRepeatedErrors();
        return;
      }
      // Transient failure on the confirm call itself — keep the loading
      // state alive and retry quietly rather than failing outright.
      setSyncRetryNotice(
        `Resolving a temporary issue… (attempt ${errorRetryCountRef.current}/${MAX_ERROR_RETRIES})`,
      );
      pollOnboarding(payload, Date.now());
    }
  };

  const handleRetrySync = () => {
    const payload = lastPayloadRef.current;
    if (!payload) {
      setSyncPhase(null);
      return;
    }
    clearRedirectTimer();
    errorRetryCountRef.current = 0;
    setSyncError('');
    setSyncRetryNotice('');
    setSyncResolved(false);
    setSyncPhase('syncing');
    pollOnboarding(payload, Date.now());
  };

  const handleCancelSync = () => {
    resetSyncState();
  };

  return (
    <div className="flex min-h-screen bg-white font-sans antialiased overflow-hidden">
      {/* Left Column - Illustration / Banner */}
      <div
        className="flex-none flex flex-col items-center justify-center p-8 bg-neutral-50 relative overflow-hidden select-none border-r border-neutral-100"
        style={{
          width: '50%',
          backgroundImage: LOGIN_BG_URL ? `url(${LOGIN_BG_URL})` : undefined,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <div className="z-10 flex flex-col items-center w-full max-w-115 text-center gap-10">
          <h1 className="text-[28px] md:text-[32px] font-semibold tracking-tight text-neutral-900 leading-tight">
            Smart vehicle testing platform<br />for faster inspections
          </h1>

          {/* Main Opal Centered Card */}
          <div className="w-full max-w-105 aspect-[1.6] flex items-center justify-center transition-all duration-300">
            <img
              src={OPAL_LOGO_URL}
              alt="OPAL Banner"
              className="max-h-40 w-auto object-contain"
            />
          </div>
        </div>
      </div>

      {/* Right Column - Form */}
      <div className="flex-none flex flex-col justify-center items-center py-12 px-6 sm:px-12" style={{ width: '50%' }}>
        <div className="w-full max-w-100">
          {/* Logo */}
          <div className="mb-8 flex justify-center">
            <img src={OPAL_LOGO_URL} alt="OPAL IVPMS Logo" className="h-13 w-auto object-contain" />
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-6">
            {loginError && (
              <div className="rounded-lg bg-red-50 p-3.5 text-sm text-red-600 border border-red-200">
                {loginError}
              </div>
            )}

            <div className="flex flex-col gap-2">
              <label htmlFor="email" className="block text-sm font-medium text-neutral-700">
                Email *
              </label>
              <div>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="  john@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{ paddingLeft: '20px' }}
                  className={`block w-full h-12 rounded-lg border px-4 py-3 text-[15px] text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-1 focus:ring-neutral-950 focus:border-neutral-950 transition-all ${emailError ? 'border-red-500 ring-1 ring-red-500' : 'border-neutral-300'
                    }`}
                />
                {emailError && (
                  <p className="mt-1.5 text-xs text-red-600 font-medium">{emailError}</p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="password" className="block text-sm font-medium text-neutral-700">
                Password *
              </label>
              <div className="relative flex items-center w-full">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="  ••••••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ paddingLeft: '20px', paddingRight: '44px' }}
                  className={`block w-full h-12 rounded-lg border px-4 py-3 text-[15px] text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-1 focus:ring-neutral-950 focus:border-neutral-950 transition-all ${passwordError ? 'border-red-500 ring-1 ring-red-500' : 'border-neutral-300'
                    }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 text-neutral-500 hover:text-neutral-800 transition-colors focus:outline-none flex items-center justify-center cursor-pointer"
                >
                  {showPassword ? (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.863 7.863L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  )}
                </button>
              </div>
              {passwordError && (
                <p className="mt-1.5 text-xs text-red-600 font-medium">{passwordError}</p>
              )}
            </div>

            <div className="flex items-center justify-end text-sm">
              <Link
                href={ROUTES.FORGOT_PASSWORD}
                className="font-medium text-neutral-600 hover:text-neutral-900 transition-colors"
              >
                Forgot Password?
              </Link>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="flex w-full h-12 items-center justify-center rounded-lg bg-[#1A1A1A] px-4 py-3 text-[15px] font-semibold text-white shadow-sm hover:bg-[#2E2E2E] focus:outline-none focus:ring-2 focus:ring-neutral-950 focus:ring-offset-2 transition-all disabled:opacity-75 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Signing in...
                  </span>
                ) : (
                  'Sign in'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      <OnboardingSyncView
        isOpen={syncPhase !== null}
        phase={syncPhase ?? 'confirm'}
        centre={onboardingCentre}
        errorMessage={syncError}
        statusNotice={syncRetryNotice}
        syncResolved={syncResolved}
        onConfirm={handleConfirmOnboarding}
        onRetry={handleRetrySync}
        onCancel={handleCancelSync}
        onSyncedAnimationComplete={finishSuccess}
      />
    </div>
  );
};

export default LoginPage;
