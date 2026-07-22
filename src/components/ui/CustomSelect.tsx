'use client';

import React, { useEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { cn } from '@/utils/cn';

export interface CustomSelectOption {
  label: string;
  value: string;
}

export interface CustomSelectProps {
  label: string;
  options: CustomSelectOption[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  buttonClassName?: string;
  error?: boolean;
  /** When true, clicking the already-selected option clears the value. */
  clearable?: boolean;
}

export function CustomSelect({
  label,
  options,
  value,
  onChange,
  disabled = false,
  buttonClassName,
  error = false,
  clearable = false,
}: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Position the portal dropdown relative to the trigger button
  const updatePosition = () => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    setDropdownStyle({
      position: 'fixed',
      top: rect.bottom + 6,
      left: rect.left,
      width: rect.width,
      zIndex: 9999,
      // Drawer/dialog sets body { pointer-events: none }; portaled menus must
      // opt back in or option clicks fall through to the overlay.
      pointerEvents: 'auto',
    });
  };

  useEffect(() => {
    if (isOpen) updatePosition();
  }, [isOpen]);

  // Close on click outside (handles both button and portal dropdown)
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const clickedButton = buttonRef.current?.contains(target);
      const clickedDropdown = dropdownRef.current?.contains(target);
      if (!clickedButton && !clickedDropdown) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Reposition on scroll or resize so dropdown tracks the button
  useEffect(() => {
    if (!isOpen) return;
    const handler = () => updatePosition();
    window.addEventListener('scroll', handler, true);
    window.addEventListener('resize', handler);
    return () => {
      window.removeEventListener('scroll', handler, true);
      window.removeEventListener('resize', handler);
    };
  }, [isOpen]);

  const selectedOption = options.find((opt) => opt.value === value);

  const selectOption = (nextValue: string) => {
    if (clearable && nextValue === value) {
      onChange('');
    } else {
      onChange(nextValue);
    }
    setIsOpen(false);
  };

  const dropdown = isOpen && !disabled ? (
    <div
      ref={dropdownRef}
      data-select-dropdown=""
      style={dropdownStyle}
      // Keep drawer/modal outside-click handlers from treating the portaled
      // menu as a dismiss (options live on document.body, not inside the panel).
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="bg-white border border-neutral-200 rounded-lg shadow-lg py-1.5 animate-fadeInMenu text-left max-h-60 overflow-y-auto"
    >
      {options.length > 0 ? (
        options.map((opt) => {
          const isSelected = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                selectOption(opt.value);
              }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                selectOption(opt.value);
              }}
              className={cn(
                'flex items-center justify-between w-full px-4 py-2.5 text-sm font-semibold cursor-pointer transition-colors text-left first:rounded-t-lg last:rounded-b-lg',
                isSelected
                  ? 'bg-neutral-100 text-[#101828]'
                  : 'text-[#344054] hover:bg-neutral-50',
              )}
            >
              <span>{opt.label}</span>
              {isSelected && (
                <svg
                  className="w-4 h-4 text-neutral-800"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              )}
            </button>
          );
        })
      ) : (
        <div className="px-4 py-3.5 text-sm font-medium text-neutral-400 text-center">
          No data
        </div>
      )}
    </div>
  ) : null;

  return (
    <div className="relative w-full text-left">
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        className={cn(
          'flex items-center justify-between w-full bg-white border text-[#101828] text-sm font-normal rounded-lg px-3.5 py-2.5 hover:bg-neutral-50 transition-all shadow-sm cursor-pointer',
          error ? 'border-red-300 ring-1 ring-red-200' : 'border-[#D0D5DD]',
          buttonClassName,
          disabled && 'bg-neutral-50 text-neutral-400 cursor-not-allowed hover:bg-neutral-50',
        )}
      >
        <span className={cn('truncate', !selectedOption && 'font-normal text-slate-400')}>
          {selectedOption ? selectedOption.label : label}
        </span>
        <svg
          className="w-4 h-4 ml-2 shrink-0 text-gray-500"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {typeof window !== 'undefined' && ReactDOM.createPortal(dropdown, document.body)}
    </div>
  );
}
