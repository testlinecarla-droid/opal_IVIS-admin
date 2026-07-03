'use client';

import React from 'react';
import type { AccessScope } from '@/types/role.interface';

interface AccessScopeSelectorProps {
  value: AccessScope;
  onChange: (scope: AccessScope) => void;
}

const OPTIONS: { value: AccessScope; title: string; desc: string }[] = [
  { value: 'centre', title: 'Centre Admin', desc: 'Access limited to one assigned centre' },
  { value: 'global', title: 'Super Admin', desc: 'Access to all centres and modules' },
];

/**
 * Mutually-exclusive role data-access scope picker. A role is either a Super
 * Admin (global — all centres) or a Centre Admin (centre — single centre),
 * never both.
 */
export const AccessScopeSelector: React.FC<AccessScopeSelectorProps> = ({ value, onChange }) => (
  <div>
    <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Access Scope</label>
    <div className="grid grid-cols-2 gap-2">
      {OPTIONS.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`flex flex-col items-start rounded-lg border px-3 py-2.5 text-left transition-all cursor-pointer ${
              active
                ? 'border-[#101828] bg-[#101828]/[0.04] ring-1 ring-[#101828]'
                : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <span className="text-[13px] font-semibold text-slate-800">{opt.title}</span>
            <span className="text-[11.5px] leading-tight text-slate-500 mt-0.5">{opt.desc}</span>
          </button>
        );
      })}
    </div>
  </div>
);
