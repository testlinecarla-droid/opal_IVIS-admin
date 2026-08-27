'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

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

  const copy = async () => {
    try {
      // navigator.clipboard needs a secure context; fall back so the button
      // still works when the panel is opened over plain http on the LAN.
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const scratch = document.createElement('textarea');
        scratch.value = text;
        scratch.setAttribute('readonly', '');
        scratch.style.position = 'fixed';
        scratch.style.opacity = '0';
        document.body.appendChild(scratch);
        scratch.select();
        document.execCommand('copy');
        document.body.removeChild(scratch);
      }
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard denied by the browser — say nothing rather than throw a
      // toast at someone who can simply select the text instead.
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
        void copy();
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
