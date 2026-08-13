'use client';

import { Building2, ShieldCheck, User, type LucideIcon } from 'lucide-react';
import React from 'react';
import type { AccessScope } from '@/types/role.interface';

export interface RoleScopeValue {
  access_scope: AccessScope;
  is_center_admin: boolean;
}

interface AccessScopeSelectorProps {
  value: RoleScopeValue;
  onChange: (next: RoleScopeValue) => void;
  /** Show the Super Admin (global) option. Hidden for centre-scoped actors. */
  allowGlobal?: boolean;
}

type RoleType = 'super_admin' | 'centre_admin' | 'centre_user';

const OPTIONS: {
  type: RoleType;
  title: string;
  desc: string;
  // Same icon per tier as the Roles table, so the two read as one vocabulary.
  Icon: LucideIcon;
  value: RoleScopeValue;
}[] = [
    {
      type: 'super_admin',
      title: 'Super Admin',
      desc: 'All centres and modules',
      Icon: ShieldCheck,
      value: { access_scope: 'global', is_center_admin: false },
    },
    {
      type: 'centre_admin',
      title: 'Centre Admin',
      desc: 'Manages one assigned centre',
      Icon: Building2,
      value: { access_scope: 'centre', is_center_admin: true },
    },
    {
      type: 'centre_user',
      title: 'Centre User',
      desc: 'Operates within one centre',
      Icon: User,
      value: { access_scope: 'centre', is_center_admin: false },
    },
  ];

function resolveType(value: RoleScopeValue): RoleType {
  if (value.access_scope === 'global') return 'super_admin';
  return value.is_center_admin ? 'centre_admin' : 'centre_user';
}

/**
 * Role type picker. Two orthogonal fields (access_scope + is_center_admin) are
 * presented as their three meaningful combinations — Super Admin, Centre Admin,
 * Centre User — so the choice is unambiguous and mutually exclusive.
 */
export const AccessScopeSelector: React.FC<AccessScopeSelectorProps> = ({
  value,
  onChange,
  allowGlobal = true,
}) => {
  const current = resolveType(value);
  const options = allowGlobal ? OPTIONS : OPTIONS.filter((o) => o.type !== 'super_admin');
  return (
    <div>
      <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Role Type</label>
      <div className={`grid gap-2 ${allowGlobal ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {options.map((opt) => {
          const active = current === opt.type;
          return (
            <button
              key={opt.type}
              type="button"
              onClick={() => onChange(opt.value)}
              className={`flex flex-col items-start rounded-lg border px-3 py-2.5 text-left transition-all cursor-pointer ${active
                  ? 'border-[#101828] bg-[#101828]/4 ring-1 ring-[#101828]'
                  : 'border-slate-200 hover:border-slate-300'
                }`}
            >
              <span className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-800">
                <opt.Icon
                  className={`w-4 h-4 ${active ? 'text-[#101828]' : 'text-slate-400'}`}
                  aria-hidden
                />
                {opt.title}
              </span>
              <span className="text-[11.5px] leading-tight text-slate-500 mt-0.5">{opt.desc}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
