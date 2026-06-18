import React from 'react';
import { cn } from '@/utils/cn';

export type ConfirmationModalVariant = 'danger' | 'warning';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  isSubmitting?: boolean;
  variant?: ConfirmationModalVariant;
}

const variantStyles: Record<
  ConfirmationModalVariant,
  {
    iconBg: string;
    iconRing: string;
    iconOuterGlow: string;
    iconStroke: string;
    confirmButton: string;
    defaultConfirmText: string;
  }
> = {
  danger: {
    iconBg: '#FEE4E2',
    iconRing: '#FEF3F2',
    iconOuterGlow: '#FEF3F2',
    iconStroke: '#D92D20',
    confirmButton:
      'bg-[#fee2e2] hover:bg-[#fca5a5] border border-[#f87171] text-[#dc2626]',
    defaultConfirmText: 'Yes, Delete',
  },
  warning: {
    iconBg: '#FEF0C7',
    iconRing: '#FFFAEB',
    iconOuterGlow: '#FFFAEB',
    iconStroke: '#DC6803',
    confirmButton:
      'bg-[#fef3c7] hover:bg-[#fde68a] border border-[#fbbf24] text-[#b45309]',
    defaultConfirmText: 'Yes, Suspend',
  },
};

function ConfirmationModalIcon({ variant }: { variant: ConfirmationModalVariant }) {
  const styles = variantStyles[variant];

  return (
    <div className="relative shrink-0 w-20 h-20 flex items-center justify-center">
      <div
        className="absolute w-20 h-20 rounded-full"
        style={{ backgroundColor: styles.iconOuterGlow, opacity: 0.5 }}
      />
      <div
        className="absolute w-[3.625rem] h-[3.625rem] rounded-full"
        style={{ backgroundColor: styles.iconRing }}
      />
      <div
        className="relative z-10 flex items-center justify-center w-12 h-12 rounded-full"
        style={{ backgroundColor: styles.iconBg }}
      >
        {variant === 'danger' ? (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path
              d="M12 8V12M12 16H12.01M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z"
              stroke={styles.iconStroke}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path
              d="M12 8.25V12.75M12 16.25H12.01M10.29 3.86L1.82 18C1.64538 18.3024 1.55299 18.6453 1.552 19C1.55101 19.3547 1.64148 19.6981 1.81445 20.0015C1.98742 20.3049 2.23673 20.5568 2.53773 20.7305C2.83873 20.9042 3.18084 21.003 3.53 21H20.47C20.8192 21.003 21.1613 20.9042 21.4623 20.7305C21.7633 20.5568 22.0126 20.3049 22.1856 20.0015C22.3585 19.6981 22.449 19.3547 22.448 19C22.447 18.6453 22.3546 18.3024 22.18 18L13.71 3.86C13.5318 3.56611 13.2807 3.32312 12.9812 3.15448C12.6817 2.98585 12.3438 2.89725 12 2.89725C11.6562 2.89725 11.3183 2.98585 11.0188 3.15448C10.7193 3.32312 10.4682 3.56611 10.29 3.86Z"
              stroke={styles.iconStroke}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>
    </div>
  );
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText,
  cancelText = 'Cancel',
  isSubmitting = false,
  variant = 'danger',
}) => {
  if (!isOpen) return null;

  const styles = variantStyles[variant];
  const resolvedConfirmText = confirmText ?? styles.defaultConfirmText;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 backdrop-blur-[2px]">
      <div className="bg-white rounded-2xl w-120 p-6 shadow-2xl border border-neutral-100 max-h-[90vh] overflow-y-auto">
        <div className="mb-4">
          <ConfirmationModalIcon variant={variant} />
          <h3 className="mt-4 text-[18px] font-bold text-slate-900">{title}</h3>
        </div>
        <p className="text-[14px] text-slate-500 mb-6 leading-relaxed">{message}</p>
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-6 py-2.5 border border-slate-300 hover:bg-slate-50 font-semibold text-[14px] text-slate-700 rounded-lg transition-all cursor-pointer disabled:opacity-60"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className={cn(
              'px-6 py-2.5 font-semibold text-[14px] rounded-lg transition-all cursor-pointer disabled:opacity-60',
              styles.confirmButton,
            )}
          >
            {isSubmitting ? 'Processing...' : resolvedConfirmText}
          </button>
        </div>
      </div>
    </div>
  );
};
