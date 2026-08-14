'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check } from 'lucide-react';

export interface StepperProps {
  /** Step labels, in order. Length decides the number of steps. */
  steps: string[];
  /** 1-based index of the step currently being shown. */
  currentStep: number;
  className?: string;
}

/**
 * Horizontal step indicator: numbered circles joined by connector lines that
 * fill as each step completes, with the number swapping to a tick.
 *
 * Extracted from AppointmentWalkInModal, which had this inline. A second
 * multi-step flow (convert to job) needed the same treatment, and a third
 * would have meant maintaining three copies of the same animation timings.
 */
export const Stepper: React.FC<StepperProps> = ({
  steps,
  currentStep,
  className,
}) => {
  const circleClasses = (step: number) => {
    if (currentStep > step) {
      return 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-600';
    }
    if (currentStep === step) {
      return 'bg-slate-900 text-white shadow-sm ring-2 ring-slate-900';
    }
    return 'bg-slate-200 text-slate-500 ring-2 ring-slate-200';
  };

  const labelClasses = (step: number) => {
    if (currentStep > step) return 'text-emerald-700 font-bold';
    if (currentStep === step) return 'text-slate-800 font-bold';
    return 'text-slate-400 font-semibold';
  };

  return (
    <div
      className={`relative select-none rounded-xl border border-slate-100/80 bg-slate-50/70 p-4 pb-3 ${className ?? ''}`}
    >
      {/* Connector lines sit behind the circles, inset so they meet the edges
          of the first and last rather than running past them. */}
      <div className="absolute top-8 left-[12%] right-[12%] flex h-0.75 overflow-hidden rounded-full bg-slate-200">
        {steps.slice(0, -1).map((_, i) => (
          <div key={i} className="relative h-full flex-1">
            <motion.div
              className="absolute left-0 h-full rounded-full bg-emerald-600"
              initial={false}
              animate={{ width: currentStep > i + 1 ? '100%' : '0%' }}
              transition={{ duration: 0.3, ease: 'easeInOut' }}
            />
          </div>
        ))}
      </div>

      <div className="relative flex justify-between">
        {steps.map((label, i) => {
          const step = i + 1;
          return (
            <div
              key={label}
              className="flex flex-col items-center text-center"
              style={{ width: `${100 / steps.length}%` }}
            >
              <div
                className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white text-xs font-bold transition-all duration-300 ${circleClasses(step)}`}
              >
                <AnimatePresence mode="wait" initial={false}>
                  {currentStep > step ? (
                    <motion.div
                      key="check"
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0, opacity: 0 }}
                      transition={{ duration: 0.18 }}
                    >
                      <Check className="h-4 w-4" strokeWidth={3} />
                    </motion.div>
                  ) : (
                    <motion.span
                      key="number"
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0, opacity: 0 }}
                      transition={{ duration: 0.18 }}
                    >
                      {step}
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
              <span
                className={`mt-1.5 text-[11.5px] transition-colors duration-300 ${labelClasses(step)}`}
              >
                {label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
