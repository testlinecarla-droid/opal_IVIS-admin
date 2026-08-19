'use client';

import React from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';

export interface SuccessPanelProps {
  title: string;
  message?: React.ReactNode;
  /** Rendered under the message — typically the primary follow-on action. */
  children?: React.ReactNode;
}

/**
 * Terminal success state for a multi-step flow: a tick that pops in, haloed by
 * rings that expand outward once and settle.
 *
 * The rings are decorative but do real work — they draw the eye to the centre
 * of a modal that has just replaced a form, so the outcome registers before the
 * operator starts looking for what to do next.
 */
export const SuccessPanel: React.FC<SuccessPanelProps> = ({
  title,
  message,
  children,
}) => (
  <div className="flex flex-col items-center justify-center space-y-5 py-6 text-center">
    <div className="relative flex h-28 w-28 items-center justify-center">
      {/* Each ring starts at the tick's size and expands, staggered, so they
          read as a single pulse rather than three separate animations. */}
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="absolute rounded-full border border-emerald-200/70"
          initial={{ width: 56, height: 56, opacity: 0 }}
          animate={{
            width: 72 + i * 26,
            height: 72 + i * 26,
            opacity: [0, 0.9, 0.45],
          }}
          transition={{
            duration: 0.55,
            delay: 0.12 + i * 0.09,
            ease: 'easeOut',
          }}
        />
      ))}

      <motion.div
        className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 shadow-lg shadow-emerald-500/30"
        initial={{ scale: 0, rotate: -45 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 14 }}
      >
        <Check className="h-7 w-7 text-white" strokeWidth={3} />
      </motion.div>
    </div>

    <motion.div
      className="space-y-1.5"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.25, duration: 0.3 }}
    >
      <h3 className="text-[19px] font-bold text-slate-900">{title}</h3>
      {message && (
        <div className="mx-auto max-w-md text-[14.5px] leading-relaxed text-slate-500">
          {message}
        </div>
      )}
    </motion.div>

    {children && (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.38, duration: 0.3 }}
      >
        {children}
      </motion.div>
    )}
  </div>
);
