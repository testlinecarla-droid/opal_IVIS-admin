"use client";

import React, { useEffect, useRef, useState } from 'react';
import { cn } from '@/utils/cn';
import type { OnboardingCentreInfo } from '@/types/auth.interface';

/**
 * Ported 1:1 (colors, spacing, timings) from onboarding-demo.html — the
 * approved design reference for this wizard. Keep this file in sync with
 * that reference rather than drifting the styling independently.
 */

export type OnboardingSyncPhase = 'confirm' | 'syncing' | 'error';

interface OnboardingSyncViewProps {
  isOpen: boolean;
  phase: OnboardingSyncPhase;
  centre?: OnboardingCentreInfo;
  errorMessage?: string;
  /** Transient status line shown mid-sync (e.g. "retrying after an error") —
   * replaces the default subtitle so the user sees something is actively
   * being retried instead of a wizard that looks stuck. */
  statusNotice?: string;
  /** Set true once the real API call has actually resolved successfully. */
  syncResolved?: boolean;
  onConfirm: (selectedSuperAdminIds: string[]) => void;
  onRetry: () => void;
  onCancel: () => void;
  /** Fires once the success screen has been shown and faded out. */
  onSyncedAnimationComplete?: () => void;
}

const SYNC_STEPS = [
  'Checking database connection',
  'Verifying centre & account',
  'Syncing lines, cameras & admin PCs',
  'Syncing roles, users & permissions',
  'Finalizing setup',
];

// Timings match onboarding-demo.html exactly (stepDuration, finishSimulation
// hold, .wizard-container fade transition).
const STEP_INTERVAL_MS = 1200;
const FAST_FORWARD_INTERVAL_MS = 150;
const SUCCESS_HOLD_MS = 1500;
const FADE_OUT_MS = 600;
// The real sync is usually much faster than the full stepper animation —
// enforced as a floor anyway so the wizard always has room to visibly step
// through, instead of skipping steps when the backend responds instantly.
const MIN_SYNCING_DISPLAY_MS = SYNC_STEPS.length * STEP_INTERVAL_MS;

type IconProps = React.SVGProps<SVGSVGElement>;

function CarDiagnosticIcon(props: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
      <circle cx="7" cy="17" r="2" />
      <circle cx="15" cy="17" r="2" />
      <path d="M13 13H9m2-2v4" />
    </svg>
  );
}

function CheckIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden {...props}>
      <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function AlertIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden {...props}>
      <path
        d="M12 8V12M12 16H12.01M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The header brand icon — pulses while working, settles to green once resolved. */
function BrandIcon({ variant }: { variant: 'confirm' | 'syncing' | 'success' }) {
  return (
    <div className="relative mb-6 flex h-20 w-20 items-center justify-center">
      {variant === 'confirm' && (
        <span className="absolute -inset-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 animate-ping pointer-events-none" />
      )}
      {variant === 'syncing' && (
        <span className="absolute -inset-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 animate-ping pointer-events-none" />
      )}
      <div
        className={cn(
          'absolute inset-0 rounded-full border transition-colors duration-300',
          variant === 'confirm' && 'border-[#FEF08A] bg-[#FFFDF2]',
          (variant === 'syncing' || variant === 'success') && 'border-[#A7F3D0] bg-[#ECFDF5]',
        )}
      />
      <CarDiagnosticIcon
        className={cn(
          'relative z-2 h-9.5 w-9.5 transition-colors duration-300',
          variant === 'confirm' && 'text-[#D97706]',
          (variant === 'syncing' || variant === 'success') && 'text-[#10B981]',
        )}
      />
    </div>
  );
}

type StepState = 'pending' | 'active' | 'done';

function StepBadge({ index, state }: { index: number; state: StepState }) {
  return (
    <div
      className={cn(
        'relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold transition-all duration-400',
        state === 'pending' && 'border-2 border-[#94A3B8] bg-white text-[#94A3B8]',
        state === 'active' && 'border-2 border-transparent bg-white',
        state === 'done' && 'border-2 border-[#10B981] bg-[#ECFDF5] text-[#10B981]',
      )}
    >
      {state === 'active' && (
        <span className="absolute inset-0 animate-spin rounded-full border-2 border-[#E2E8F0] border-t-[#1A1A1A]" />
      )}
      {state === 'done' ? <CheckIcon className="h-4 w-4" strokeWidth={3} /> : <span>{index + 1}</span>}
    </div>
  );
}

/** Vertical timeline stepper — connecting line centered on the badges via calc(). */
function OnboardingStepper({ stepIndex, doneAll }: { stepIndex: number; doneAll: boolean }) {
  const percent = doneAll ? 100 : Math.min((stepIndex / (SYNC_STEPS.length - 1)) * 100, 100);

  return (
    <div className="relative mb-10 flex flex-col gap-7 pl-3">
      <div className="absolute bottom-4.5 left-[28.5px] top-4.5 z-1 w-0.75 bg-[#F1F5F9]">
        <div
          className="absolute inset-x-0 top-0 w-full bg-[#10B981] transition-[height] duration-500 ease-out"
          style={{ height: `${percent}%` }}
        />
      </div>

      {SYNC_STEPS.map((label, idx) => {
        const state: StepState = idx < stepIndex || doneAll ? 'done' : idx === stepIndex ? 'active' : 'pending';
        return (
          <div key={label} className="relative z-2 flex items-center gap-5">
            <StepBadge index={idx} state={state} />
            <span
              className={cn(
                'text-[14.5px] font-medium transition-colors duration-300',
                state === 'pending' && 'text-[#64748B] opacity-50',
                state === 'active' && 'font-semibold text-[#0F172A]',
                state === 'done' && 'text-[#64748B] line-through decoration-[#94A3B8]',
              )}
            >
              {label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export const OnboardingSyncView: React.FC<OnboardingSyncViewProps> = ({
  isOpen,
  phase,
  centre,
  errorMessage,
  statusNotice,
  syncResolved = false,
  onConfirm,
  onRetry,
  onCancel,
  onSyncedAnimationComplete,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [doneAll, setDoneAll] = useState(false);
  const [displaySyncResolved, setDisplaySyncResolved] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const [selectedSuperAdminIds, setSelectedSuperAdminIds] = useState<string[]>([]);
  const syncStartRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  // Reset the whole wizard whenever we leave the syncing phase / modal closes.
  useEffect(() => {
    if (isOpen && phase === 'syncing') {
      if (syncStartRef.current === null) syncStartRef.current = Date.now();
      return;
    }
    syncStartRef.current = null;
    completedRef.current = false;
    setStepIndex(0);
    setDoneAll(false);
    setDisplaySyncResolved(false);
    setFadingOut(false);
  }, [isOpen, phase]);

  // Selection is per centre — reset it whenever the confirm screen is shown
  // for a (potentially different) centre rather than carrying over a stale
  // pick from a prior attempt.
  useEffect(() => {
    if (phase === 'confirm') setSelectedSuperAdminIds([]);
  }, [phase, centre?.id]);

  const toggleSuperAdmin = (id: string) => {
    setSelectedSuperAdminIds((prev) =>
      prev.includes(id) ? prev.filter((existing) => existing !== id) : [...prev, id],
    );
  };

  // Natural pacing: one step every STEP_INTERVAL_MS, holding on the last
  // step until the real result actually comes in.
  useEffect(() => {
    if (phase !== 'syncing' || displaySyncResolved) return;
    if (stepIndex >= SYNC_STEPS.length - 1) return;
    const timer = setTimeout(() => setStepIndex((i) => i + 1), STEP_INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [phase, stepIndex, displaySyncResolved]);

  // The real sync often finishes well inside MIN_SYNCING_DISPLAY_MS — hold
  // off surfacing "resolved" until that floor has elapsed, so the wizard
  // always has room to visibly step through instead of jumping to done.
  useEffect(() => {
    if (!syncResolved || phase !== 'syncing') return;
    const elapsed = Date.now() - (syncStartRef.current ?? Date.now());
    const remaining = Math.max(MIN_SYNCING_DISPLAY_MS - elapsed, 0);
    const timer = setTimeout(() => setDisplaySyncResolved(true), remaining);
    return () => clearTimeout(timer);
  }, [syncResolved, phase]);

  // Fast-forward any steps still pending once resolved, then flip doneAll —
  // the success overlay only ever appears once every step is genuinely done.
  useEffect(() => {
    if (!displaySyncResolved || doneAll) return;
    const timer = setInterval(() => {
      setStepIndex((i) => {
        if (i >= SYNC_STEPS.length - 1) {
          clearInterval(timer);
          setDoneAll(true);
          return i;
        }
        return i + 1;
      });
    }, FAST_FORWARD_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [displaySyncResolved, doneAll]);

  // Hold the success screen, then fade the whole card, then hand back to
  // the parent to redirect — a deliberate hand-off, not an instant cut.
  useEffect(() => {
    if (!doneAll || completedRef.current) return;
    completedRef.current = true;
    const holdTimer = setTimeout(() => {
      setFadingOut(true);
      const fadeTimer = setTimeout(() => {
        onSyncedAnimationComplete?.();
      }, FADE_OUT_MS);
      return () => clearTimeout(fadeTimer);
    }, SUCCESS_HOLD_MS);
    return () => clearTimeout(holdTimer);
  }, [doneAll, onSyncedAnimationComplete]);

  if (!isOpen) return null;

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-50 p-6 md:p-12 overflow-y-auto transition-all ease-out duration-500',
        fadingOut ? 'opacity-0 scale-[0.97] pointer-events-none' : 'opacity-100 scale-100',
      )}
      style={{ transitionDuration: `${FADE_OUT_MS}ms` }}
    >
      {/* Mesh Grid Backdrop */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-size-[4rem_4rem] mask-[radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] opacity-60 pointer-events-none z-0" />

      {/* Main Stepper Card */}
      <div
        className="relative w-full max-w-140 rounded-3xl max-[480px]:rounded-[18px] border border-[#F1F5F9] bg-white p-12 max-[480px]:p-8 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.08)] z-10 overflow-hidden"
      >
        {phase === 'confirm' && (
          <>
            <div className="mb-6 flex flex-col items-center text-center">
              <BrandIcon variant="confirm" />
              <h1 className="mb-1.5 text-[20px] font-bold leading-[1.3] text-[#0F172A]">
                New device setup detected
              </h1>
              <p className="text-sm leading-relaxed text-[#64748B]">
                Logging in will set up this device and download this centre&apos;s data. Continue?
              </p>
            </div>

            {/* Target Station Card - Green Themed */}
            <div className="mb-8 w-full rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-left">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#059669]">
                Target Station
              </div>
              <div className="mt-1 text-[15px] font-bold text-[#064E3B]">
                {centre?.name}
              </div>
              <div className="mt-0.5 text-xs text-[#047857]">
                Code: <span className="font-semibold text-[#064E3B]">{centre?.code}</span>
              </div>
            </div>

            {centre?.centreAdminRoleExists === false && (
              <div className="mb-4 w-full rounded-2xl border border-[#FFFAEB] bg-[#FEF0C7] p-4 text-left">
                <div className="text-xs font-semibold leading-relaxed text-[#B54708]">
                  No centre-admin role is configured for this centre yet. Any Super Admin
                  selected below won&apos;t be granted access until one is set up centrally.
                </div>
              </div>
            )}

            {centre?.availableSuperAdmins && centre.availableSuperAdmins.length > 0 && (
                <div className="mb-8 w-full text-left">
                  <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                    Grant Super Admin access (optional)
                  </div>
                  <div className="max-h-40 overflow-y-auto rounded-2xl border border-[#E2E8F0] p-1.5">
                    {centre.availableSuperAdmins.map((admin) => {
                      const isSelected = selectedSuperAdminIds.includes(admin.id);
                      return (
                        <label
                          key={admin.id}
                          className="-mx-1 flex cursor-pointer items-center gap-3.5 rounded-xl px-3 py-2 transition-all hover:bg-slate-50"
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSuperAdmin(admin.id)}
                            className="sr-only"
                          />
                          <div
                            className={cn(
                              'flex h-4.5 w-4.5 flex-none items-center justify-center rounded-[5px] border border-[#CBD5E1] bg-white transition-all',
                              isSelected && 'border-[#1A1A1A] bg-[#1A1A1A]',
                            )}
                          >
                            {isSelected && (
                              <CheckIcon className="h-2.5 w-2.5 text-white" strokeWidth={3.5} />
                            )}
                          </div>
                          <span className="truncate text-[13px] font-medium text-[#334155]">
                            {admin.user_name} <span className="text-[#94A3B8]">({admin.email})</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
            )}

            <div className="mt-8 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={onCancel}
                className="w-40 rounded-xl border border-[#f87171] bg-[#fee2e2] px-5 py-2.5 text-[13.5px] font-semibold text-[#dc2626] transition-all hover:bg-[#fca5a5] active:scale-[0.98]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onConfirm(selectedSuperAdminIds)}
                className="w-45 rounded-xl bg-[#1A1A1A] px-5 py-2.5 text-[13.5px] font-semibold text-white shadow-[0_4px_12px_rgba(0,0,0,0.05)] transition-all hover:bg-[#2E2E2E] active:scale-[0.98]"
              >
                Confirm &amp; Set Up
              </button>
            </div>
          </>
        )}

        {phase === 'syncing' && (
          <>
            <div className="mb-10 flex flex-col items-center text-center">
              <BrandIcon variant={displaySyncResolved ? 'success' : 'syncing'} />
              <h1 className="mb-1.5 text-[20px] font-bold leading-[1.3] text-[#0F172A]">
                Configuring {centre?.name ?? 'this device'}
              </h1>
              <p
                className={cn(
                  'text-sm leading-relaxed',
                  statusNotice ? 'font-medium text-[#B54708]' : 'text-[#64748B]',
                )}
              >
                {statusNotice || 'Registering device node, configuring local registers, and caching roles.'}
              </p>
            </div>

            <OnboardingStepper stepIndex={stepIndex} doneAll={doneAll} />

            <div
              className={cn(
                'absolute inset-0 z-15 flex flex-col items-center justify-center rounded-3xl max-[480px]:rounded-[18px] bg-white p-10 text-center transition-opacity duration-500 ease-out',
                doneAll ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0',
              )}
            >
              <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full border border-[#A7F3D0] bg-[#ECFDF5] text-[#10B981] shadow-[0_10px_20px_-5px_rgba(16,185,129,0.15)]">
                <CheckIcon className="h-9 w-9" strokeWidth={3} />
              </div>
              <h2 className="mb-2 text-[22px] font-extrabold text-[#0F172A]">Setup Completed!</h2>
              <p className="text-sm leading-relaxed text-[#64748B]">
                All system configurations have been successfully loaded for{' '}
                {centre?.name ?? 'this centre'}.
              </p>
              <div className="mt-4 rounded-full bg-[#F1F5F9] px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                Redirecting to Dashboard...
              </div>
            </div>
          </>
        )}

        {phase === 'error' && (
          <>
            <div className="mb-10 flex flex-col items-center text-center">
              <div className="relative mb-6 flex h-20 w-20 items-center justify-center">
                <span className="absolute inset-0 rounded-full bg-amber-400 opacity-75 animate-ping" />
                <div className="absolute inset-0 rounded-full border border-[#FFFAEB] bg-[#FEF0C7]" />
                <AlertIcon className="relative z-2 h-8 w-8 text-[#DC6803]" />
              </div>
              <h1 className="mb-1.5 text-[20px] font-bold leading-[1.3] text-[#0F172A]">
                Setup couldn&apos;t be completed
              </h1>
              <p className="text-sm leading-relaxed text-[#64748B]">
                {errorMessage || 'Something went wrong while setting up this device. Please try again.'}
              </p>
            </div>
            <div className="mt-8 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={onCancel}
                className="w-40 rounded-xl border border-[#f87171] bg-[#fee2e2] px-5 py-2.5 text-[13.5px] font-semibold text-[#dc2626] transition-all hover:bg-[#fca5a5] active:scale-[0.98]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onRetry}
                className="w-40 rounded-xl bg-[#1A1A1A] px-5 py-2.5 text-[13.5px] font-semibold text-white shadow-[0_4px_12px_rgba(0,0,0,0.05)] transition-all hover:bg-[#2E2E2E] active:scale-[0.98]"
              >
                Retry
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default OnboardingSyncView;
