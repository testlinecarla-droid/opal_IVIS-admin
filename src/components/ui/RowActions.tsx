import React from 'react';

/**
 * Shared look for icon-only action buttons: a fixed 32px square with an 18px
 * icon (whatever size the caller's svg declares), a soft hover fill and a
 * keyboard focus ring. Use with a tone from ACTION_ICON_TONE.
 */
export const ACTION_ICON_BUTTON =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:h-[18px] [&_svg]:w-[18px]';

/** A step larger (36px button, 20px icon), for lists whose actions need to read at a glance. */
export const ACTION_ICON_BUTTON_LG =
  'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:h-5 [&_svg]:w-5';

export const ACTION_ICON_TONE = {
  default: 'text-slate-500 hover:text-slate-900 hover:bg-slate-100 active:bg-slate-200',
  danger: 'text-rose-500 hover:text-rose-700 hover:bg-rose-50 active:bg-rose-100',
  warning: 'text-amber-600 hover:text-amber-800 hover:bg-amber-50 active:bg-amber-100',
} as const;

interface ActionItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  variant?: 'default' | 'danger';
  disabled?: boolean;
}

interface RowActionsProps {
  actions: ActionItem[];
  size?: 'md' | 'lg';
}

export const RowActions: React.FC<RowActionsProps> = ({ actions, size = 'md' }) => {
  return (
    <div 
      className={`flex items-center justify-start ${size === 'lg' ? 'gap-1.5' : 'gap-1'}`}
      onClick={(e) => e.stopPropagation()}
    >
      {actions.map((act) => (
        <button
          key={act.id}
          onClick={act.disabled ? undefined : act.onClick}
          disabled={act.disabled}
          type="button"
          title={act.label}
          aria-label={act.label}
          className={`${size === 'lg' ? ACTION_ICON_BUTTON_LG : ACTION_ICON_BUTTON} ${
            act.disabled
              ? 'text-slate-300'
              : ACTION_ICON_TONE[act.variant === 'danger' ? 'danger' : 'default']
          }`}
        >
          {act.icon}
        </button>
      ))}
    </div>
  );
};
