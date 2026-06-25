import React from 'react';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  hideLabel?: boolean;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onChange,
  disabled = false,
  label = 'Active',
  hideLabel = false,
}) => {
  const buttonEl = (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="disabled:cursor-not-allowed focus:outline-none cursor-pointer"
      aria-label={label ? `Toggle ${label}` : 'Toggle'}
    >
      <div
        className={`relative w-16 h-8 rounded-full transition-colors duration-200 ease-in-out ${
          checked ? 'bg-[#1a1a1a]' : 'bg-neutral-300'
        }`}
      >
        {checked && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 w-0.5 h-3.5 bg-white rounded-full opacity-80" />
        )}
        <div
          className={`absolute top-1 w-6 h-6 rounded-full bg-white shadow-sm transition-transform duration-200 ease-in-out ${
            checked ? 'translate-x-8.5' : 'translate-x-1'
          }`}
        />
      </div>
    </button>
  );

  if (hideLabel) {
    return buttonEl;
  }

  return (
    <div className="flex items-center justify-start gap-3 pt-1">
      {label && <span className="text-[15px] font-semibold text-[#344054]">{label}</span>}
      {buttonEl}
    </div>
  );
};
