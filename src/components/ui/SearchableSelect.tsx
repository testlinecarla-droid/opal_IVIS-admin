'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { cn } from '@/utils/cn';

export interface SearchableSelectOption {
  label: string;
  value: string;
}

export interface SearchableSelectProps {
  label: string;
  options: SearchableSelectOption[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  buttonClassName?: string;
  error?: boolean;
  searchPlaceholder?: string;
  /** Debounce delay (ms) before the typed query filters the list / fires onSearch. */
  debounceMs?: number;
  /**
   * When true, typing a query with no exact match shows an inline
   * "+ Add '<query>'" row — clicking it calls onChange(query) directly, same
   * as picking a real option. No separate mode, no Enter-to-confirm.
   */
  allowCreate?: boolean;
  createLabel?: (query: string) => string;
  /**
   * When provided, typing drives a real (debounced) server search instead of
   * client-side filtering of `options` — called with the trimmed query and
   * expected to resolve the matching options. An empty query re-resolves
   * with '' (implementers typically return their default/preloaded list).
   * While a search is in flight the dropdown shows a loading state.
   */
  onSearch?: (query: string) => Promise<SearchableSelectOption[]>;
  /**
   * When false, the menu renders inline (absolute) instead of a body portal.
   * Use inside drawers/modals so the search input can receive focus/typing.
   */
  portal?: boolean;
}

/**
 * Like CustomSelect, but opens with a search box. Without `onSearch`, typing
 * filters the `options` list client-side (debounced). With `onSearch`,
 * typing debounces into a real async search call instead — `options` is only
 * used as the initial/empty-query list. Selection happens by clicking a row —
 * either a real option, or (when allowCreate is set) a "+ Add" row for the
 * typed query when nothing matches exactly.
 */
export function SearchableSelect({
  label,
  options,
  value,
  onChange,
  disabled = false,
  buttonClassName,
  error = false,
  searchPlaceholder = 'Search...',
  debounceMs = 300,
  allowCreate = false,
  createLabel = (query) => `+ Add "${query}"`,
  onSearch,
  portal = true,
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const [remoteOptions, setRemoteOptions] = useState<SearchableSelectOption[]>(options);
  const [isSearching, setIsSearching] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchSeq = useRef(0);

  const updatePosition = () => {
    if (!portal) {
      setDropdownStyle({
        position: 'absolute',
        top: 'calc(100% + 6px)',
        left: 0,
        width: '100%',
        zIndex: 50,
      });
      return;
    }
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
    if (isOpen) {
      updatePosition();
      setQuery('');
      setDebouncedQuery('');
      setRemoteOptions(options);
      // Focus the search box once the portal has mounted.
      const id = setTimeout(() => searchInputRef.current?.focus(), 0);
      return () => clearTimeout(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    const id = setTimeout(() => setDebouncedQuery(query.trim().toLowerCase()), debounceMs);
    return () => clearTimeout(id);
  }, [query, debounceMs]);

  // Server search — fires once the debounced query settles. A sequence
  // number guards against an older, slower request overwriting a newer one.
  useEffect(() => {
    if (!onSearch || !isOpen) return;
    const seq = ++searchSeq.current;
    setIsSearching(true);
    onSearch(debouncedQuery)
      .then((results) => {
        if (searchSeq.current === seq) setRemoteOptions(results);
      })
      .catch(() => {
        if (searchSeq.current === seq) setRemoteOptions([]);
      })
      .finally(() => {
        if (searchSeq.current === seq) setIsSearching(false);
      });
  }, [onSearch, debouncedQuery, isOpen]);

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

  useEffect(() => {
    if (!isOpen) return;
    const handler = () => updatePosition();
    window.addEventListener('scroll', handler, true);
    window.addEventListener('resize', handler);
    return () => {
      window.removeEventListener('scroll', handler, true);
      window.removeEventListener('resize', handler);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const selectedOption = options.find((opt) => opt.value === value);

  const filteredOptions = useMemo(() => {
    if (onSearch) return remoteOptions;
    if (!debouncedQuery) return options;
    return options.filter((opt) => opt.label.toLowerCase().includes(debouncedQuery));
  }, [onSearch, remoteOptions, options, debouncedQuery]);

  const trimmedQuery = query.trim();
  const hasExactMatch = useMemo(() => {
    const needle = trimmedQuery.toLowerCase();
    if (!needle) return false;
    const pool = onSearch
      ? [...options, ...remoteOptions]
      : options;
    return pool.some((opt) => opt.label.toLowerCase() === needle);
  }, [trimmedQuery, onSearch, options, remoteOptions]);

  // Offer "+ Add" as soon as the typed value is new (don't wait on search).
  const showCreateRow =
    allowCreate && trimmedQuery.length > 0 && !hasExactMatch;

  const selectValue = (nextValue: string) => {
    onChange(nextValue);
    setIsOpen(false);
  };

  const dropdown = isOpen && !disabled ? (
    <div
      ref={dropdownRef}
      data-select-dropdown=""
      style={dropdownStyle}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="bg-white border border-neutral-200 rounded-lg shadow-lg animate-fadeInMenu text-left overflow-hidden"
    >
      <div className="p-1.5 border-b border-neutral-100">
        <input
          ref={searchInputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key !== 'Enter') return;
            e.preventDefault();
            if (showCreateRow) {
              selectValue(trimmedQuery);
              return;
            }
            const exact = filteredOptions.find(
              (opt) => opt.label.toLowerCase() === trimmedQuery.toLowerCase(),
            );
            if (exact) selectValue(exact.value);
            else if (filteredOptions.length === 1) selectValue(filteredOptions[0].value);
          }}
          placeholder={searchPlaceholder}
          className="w-full bg-neutral-50 border border-neutral-200 rounded-md px-2.5 py-1.5 text-sm text-[#101828] placeholder:text-neutral-400 focus:outline-none focus:ring-1 focus:ring-neutral-300"
        />
      </div>
      <div className="py-1.5 max-h-52 overflow-y-auto">
        {filteredOptions.map((opt) => {
          const isSelected = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                selectValue(opt.value);
              }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                selectValue(opt.value);
              }}
              className={cn(
                'flex items-center justify-between w-full px-4 py-2.5 text-sm font-semibold cursor-pointer transition-colors text-left',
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
        })}
        {showCreateRow && (
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              selectValue(trimmedQuery);
            }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              selectValue(trimmedQuery);
            }}
            className="flex items-center w-full px-4 py-2.5 text-sm font-semibold cursor-pointer transition-colors text-left text-emerald-700 hover:bg-emerald-50"
          >
            {createLabel(trimmedQuery)}
          </button>
        )}
        {isSearching && (
          <div className="px-4 py-3.5 text-sm font-medium text-neutral-400 text-center">
            Searching...
          </div>
        )}
        {!isSearching && filteredOptions.length === 0 && !showCreateRow && (
          <div className="px-4 py-3.5 text-sm font-medium text-neutral-400 text-center">
            No matches
          </div>
        )}
      </div>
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
        <span className={cn('truncate', !selectedOption && !value && 'font-normal text-slate-400')}>
          {selectedOption ? selectedOption.label : value || label}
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

      {portal
        ? typeof window !== 'undefined' && ReactDOM.createPortal(dropdown, document.body)
        : dropdown}
    </div>
  );
}
