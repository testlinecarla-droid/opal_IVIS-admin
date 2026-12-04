'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';

/**
 * Puts text on the clipboard; resolves true only when it actually got there.
 *
 * navigator.clipboard exists only in a secure context (https / localhost), so
 * on the client's LAN (plain http) the legacy execCommand path is the one that
 * runs. That path needs a selectable textarea that can take focus — and the
 * drawers/modals trap focus, so the textarea is placed next to the button
 * (inside the dialog), not at the end of <body> where focus cannot reach it.
 */
export async function copyToClipboard(text: string, anchor?: HTMLElement | null): Promise<boolean> {
  if (typeof window !== 'undefined' && window.isSecureContext && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Permission denied — fall through to the legacy path.
    }
  }

  const host = anchor?.parentElement ?? document.body;
  const scratch = document.createElement('textarea');
  scratch.value = text;
  scratch.setAttribute('readonly', '');
  // Off-screen but still rendered and focusable (display:none / opacity tricks
  // can make selection fail in some browsers).
  scratch.style.position = 'fixed';
  scratch.style.top = '0';
  scratch.style.left = '-9999px';
  scratch.style.fontSize = '12pt';
  host.appendChild(scratch);
  const previouslyFocused = document.activeElement as HTMLElement | null;
  let ok: boolean;
  try {
    scratch.focus();
    scratch.select();
    scratch.setSelectionRange(0, text.length);
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  } finally {
    host.removeChild(scratch);
    previouslyFocused?.focus?.();
  }
  return ok;
}

interface CopyButtonProps {
  /** The text put on the clipboard. Nothing renders when this is empty. */
  value?: string | null;
  /** Names the thing being copied in the tooltip, e.g. "Plate number". */
  label?: string;
  className?: string;
}

/**
 * Copies a single displayed value to the clipboard.
 *
 * Sits beside read-only detail values — plate numbers, VINs, Mulkiya IDs,
 * booking references — which operators otherwise retype into ROP or the
 * provider's portal, where one transposed digit files an inspection against
 * the wrong vehicle.
 *
 * Renders nothing without a value, so a row showing an em dash does not offer
 * a button that would copy nothing.
 */
export const CopyButton: React.FC<CopyButtonProps> = ({
  value,
  label,
  className = '',
}) => {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const text = value?.toString().trim();
  if (!text) return null;

  const copy = async (anchor: HTMLElement) => {
    const ok = await copyToClipboard(text, anchor);
    if (ok) {
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1500);
      toast.success(label ? `${label} copied` : 'Copied to clipboard');
    } else {
      toast.error('Could not copy — select the text and press Ctrl+C.');
    }
  };

  const title = copied
    ? 'Copied'
    : label
      ? `Copy ${label.toLowerCase()}`
      : 'Copy';

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        void copy(e.currentTarget);
      }}
      title={title}
      aria-label={title}
      className={`shrink-0 rounded p-0.5 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 ${
        copied
          ? 'text-emerald-600'
          : 'text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100'
      } ${className}`}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
    </button>
  );
};

export default CopyButton;
