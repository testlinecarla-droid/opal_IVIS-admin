import { useState, useEffect, useRef, Fragment, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../utils/cn';
import type { DropdownMenuProps } from '@/types/ui.interfaces';

export function DropdownMenu({
  trigger,
  sections,
  align = 'right',
  placement = 'bottom',
  className,
}: DropdownMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const gap = 6;

    if (placement === 'top') {
      setMenuPosition({
        top: rect.top - gap,
        left: align === 'right' ? rect.right : rect.left,
      });
      return;
    }

    setMenuPosition({
      top: rect.bottom + gap,
      left: align === 'right' ? rect.right : rect.left,
    });
  }, [align, placement]);

  useEffect(() => {
    if (!isOpen) return;

    updatePosition();

    const handleScroll = () => updatePosition();
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', updatePosition);

    return () => {
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [isOpen, updatePosition]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setIsOpen(false);
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }

    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  const handleItemClick = (onClick?: () => void) => {
    if (onClick) onClick();
    setIsOpen(false);
  };

  const menuTransform =
    placement === 'top' && align === 'right'
      ? 'translate(-100%, -100%)'
      : placement === 'top' && align === 'left'
        ? 'translateY(-100%)'
        : placement === 'bottom' && align === 'right'
          ? 'translateX(-100%)'
          : undefined;

  const menu =
    isOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            className={cn(
              'fixed z-[200] w-52 bg-white border border-neutral-200 rounded-xl shadow-lg py-1.5 animate-fadeInMenu text-left',
              className
            )}
            style={{
              top: menuPosition.top,
              left: menuPosition.left,
              transform: menuTransform,
            }}
          >
            {sections.map((section, secIdx) => (
              <Fragment key={secIdx}>
                {section.label && (
                  <div className="px-3.5 pt-2 pb-1 text-[11.5px] font-bold text-neutral-400 uppercase tracking-wider select-none">
                    {section.label}
                  </div>
                )}

                <div className="space-y-0.5">
                  {section.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleItemClick(item.onClick)}
                      className={cn(
                        'w-full text-left px-3.5 py-2 text-[13.5px] font-semibold flex items-center justify-between cursor-pointer transition-colors',
                        item.variant === 'danger'
                          ? 'text-rose-600 hover:bg-rose-50'
                          : 'text-neutral-700 hover:bg-neutral-50'
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        {item.icon && <span className="opacity-60 text-current">{item.icon}</span>}
                        <span>{item.label}</span>
                      </div>

                      {item.selected && (
                        <span className="text-current">
                          <svg
                            className="w-4 h-4 stroke-3"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M5 13l4 4L19 7"
                            />
                          </svg>
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                {secIdx < sections.length - 1 && <div className="h-px bg-neutral-100 my-1.5" />}
              </Fragment>
            ))}
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <div className="relative inline-block text-left" ref={triggerRef}>
        <div onClick={() => setIsOpen(!isOpen)} className="cursor-pointer">
          {trigger}
        </div>
      </div>
      {menu}
    </>
  );
}
