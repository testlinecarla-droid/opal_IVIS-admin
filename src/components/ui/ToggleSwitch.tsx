import React from 'react';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onChange,
  disabled = false,
  label = 'Active',
}) => {
  const trackColor = disabled
    ? 'bg-neutral-200'
    : checked
      ? 'bg-[#1a1a1a]'
      : 'bg-neutral-300';

  return (
    <div className="flex items-center justify-between pt-1">
      <span className={`text-[13px] font-semibold ${disabled ? 'text-neutral-400' : 'text-[#344054]'}`}>
        {label}
      </span>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="disabled:cursor-not-allowed"
        aria-label={`Toggle ${label}`}
      >
        <div className={`relative w-16 h-8 rounded-full transition-colors duration-200 ease-in-out ${trackColor}`}>
          {checked && !disabled && (
            <span className="absolute left-3 top-1/2 -translate-y-1/2 w-0.5 h-3.5 bg-white rounded-full opacity-80" />
          )}
          <div
            className={`absolute top-1 w-6 h-6 rounded-full shadow-md transition-transform duration-200 ease-in-out ${
              checked ? 'translate-x-8.5' : 'translate-x-1'
            } ${disabled ? 'bg-neutral-400' : 'bg-white'}`}
          />
        </div>
      </button>
    </div>
  );
};
