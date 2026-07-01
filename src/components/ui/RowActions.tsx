import React from 'react';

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
}

export const RowActions: React.FC<RowActionsProps> = ({ actions }) => {
  return (
    <div 
      className="flex items-center justify-start gap-1.5" 
      onClick={(e) => e.stopPropagation()}
    >
      {actions.map((act) => (
        <button
          key={act.id}
          onClick={act.disabled ? undefined : act.onClick}
          disabled={act.disabled}
          title={act.label}
          className={`p-1.5 rounded-lg transition-all duration-150 flex items-center justify-center ${
            act.disabled
              ? 'text-slate-300 opacity-50 cursor-not-allowed'
              : act.variant === 'danger'
                ? 'text-rose-500 hover:bg-rose-50 active:bg-rose-100 cursor-pointer'
                : 'text-slate-500 hover:bg-neutral-100 active:bg-neutral-200 cursor-pointer'
          }`}
        >
          {act.icon}
        </button>
      ))}
    </div>
  );
};
