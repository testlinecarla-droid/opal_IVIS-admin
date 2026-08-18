import React from 'react';
import { cn } from '@/utils/cn';
import CheckCircle from '@animated-color-icons/lucide-react/CheckCircle';

export type ConfirmationModalVariant = 'danger' | 'warning' | 'info';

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
    iconStroke: string;
    iconBadge: string;
    confirmButton: string;
    defaultConfirmText: string;
  }
> = {
  danger: {
    iconStroke: '#D92D20', // red-600
    iconBadge: 'bg-rose-50 ring-4 ring-rose-100/60',
    confirmButton:
      'bg-rose-600 hover:bg-rose-700 text-white border border-rose-600',
    defaultConfirmText: 'Yes, Delete',
  },
  warning: {
    iconStroke: '#DC6803', // amber-600
    iconBadge: 'bg-amber-50 ring-4 ring-amber-100/60',
    confirmButton:
      'bg-amber-500 hover:bg-amber-600 text-white border border-amber-500',
    defaultConfirmText: 'Yes, Suspend',
  },
  info: {
    iconStroke: '#059669', // emerald-600
    iconBadge: 'bg-emerald-50 ring-4 ring-emerald-100/60',
    confirmButton:
      'bg-[#1c1c1e] hover:bg-black text-white border border-[#1c1c1e]',
    defaultConfirmText: 'Yes, Confirm',
  },
};

/**
 * Renders `**word**` spans in a message as bold, so a call site can emphasize
 * the load-bearing term (a name, a count, "cannot be undone") without every
 * caller having to pass JSX. Odd segments are the delimited ones because the
 * split alternates outside/inside on a single capturing group.
 */
function renderMessage(message: string): React.ReactNode {
  return message.split(/\*\*(.+?)\*\*/g).map((segment, index) =>
    index % 2 === 1 ? (
      <strong key={index} className="font-semibold text-slate-700">
        {segment}
      </strong>
    ) : (
      segment
    ),
  );
}

function ConfirmationModalIcon({ variant }: { variant: ConfirmationModalVariant }) {
  const styles = variantStyles[variant];

  if (variant === 'info') {
    return <CheckCircle size={20} primaryColor={styles.iconStroke} className="flex-none" />;
  }

  if (variant === 'danger') {
    return (
      <svg className="w-5 h-5 flex-none" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M12 8V12M12 16H12.01M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z"
          stroke={styles.iconStroke}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  // warning
  return (
    <svg className="w-5 h-5 flex-none" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 8.25V12.75M12 16.25H12.01M10.29 3.86L1.82 18C1.64538 18.3024 1.55299 18.6453 1.552 19C1.55101 19.3547 1.64148 19.6981 1.81445 20.0015C1.98742 20.3049 2.23673 20.5568 2.53773 20.7305C2.83873 20.9042 3.18084 21.003 3.53 21H20.47C20.8192 21.003 21.1613 20.9042 21.4623 20.7305C21.7633 20.5568 22.0126 20.3049 22.1856 20.0015C22.3585 19.6981 22.449 19.3547 22.448 19C22.447 18.6453 22.3546 18.3024 22.18 18L13.71 3.86C13.5318 3.56611 13.2807 3.32312 12.9812 3.15448C12.6817 2.98585 12.3438 2.89725 12 2.89725C11.6562 2.89725 11.3183 2.98585 11.0188 3.15448C10.7193 3.32312 10.4682 3.56611 10.29 3.86Z"
        stroke={styles.iconStroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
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
      <div className="relative bg-white rounded-xl w-96 p-6 shadow-[4px_4px_0px_0px_#D6D6D6] border border-neutral-200 text-left animate-fadeInFast">
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          aria-label="Close"
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer disabled:opacity-60"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path
              d="M18 6L6 18M6 6l12 12"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <div className="flex items-start gap-3.5 pr-6">
          <span
            className={cn(
              'flex-none grid place-items-center w-10 h-10 rounded-full',
              styles.iconBadge,
            )}
          >
            <ConfirmationModalIcon variant={variant} />
          </span>
          <div className="min-w-0 pt-1.5">
            <h3 className="text-[17px] font-bold text-slate-900">{title}</h3>
            <p className="mt-1.5 text-[13.5px] text-slate-500 leading-relaxed">
              {renderMessage(message)}
            </p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-3 mt-6">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-5 py-2.5 border border-slate-300 hover:bg-slate-50 font-semibold text-[13.5px] text-slate-700 rounded-lg transition-all cursor-pointer disabled:opacity-60"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className={cn(
              'px-5 py-2.5 font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer disabled:opacity-60 shadow-sm',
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
