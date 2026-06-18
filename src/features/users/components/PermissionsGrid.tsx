'use client';

import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { ModuleCrudFlags, RoleAccessMatrix } from '@/constants/roleAccessMatrix';
import {
  isActionAvailable,
  MODULE_PERMISSION_MAP,
  PERMISSION_GRID_MODULES,
  SUBMODULE_MODULES,
} from '@/constants/roleAccessMatrix';

type SubmodulePermissionMap = {
  view: string[];
  create: string[];
  edit: string[];
  submodules: Record<string, { view: string[]; create: string[]; edit: string[] }>;
};

type FlatModulePermissionMap = { view: string[]; create: string[]; edit: string[] };

export function getAccessModulesForPermissions(permissions: string[]): string[] {
  const permSet = new Set(permissions ?? []);
  const labels: string[] = [];

  for (const mod of PERMISSION_GRID_MODULES) {
    const entry = MODULE_PERMISSION_MAP[mod.key];
    if (!entry) continue;

    if (!mod.submodules) {
      const flat = entry as FlatModulePermissionMap;
      if ([...flat.view, ...flat.create, ...flat.edit].some((k) => permSet.has(k))) {
        labels.push(mod.label);
      }
      continue;
    }

    const subEntry = entry as SubmodulePermissionMap;
    const parentKeys = [...subEntry.view, ...subEntry.create, ...subEntry.edit];
    if (parentKeys.some((k) => permSet.has(k))) {
      labels.push(mod.label);
    }

    const grantedSubs: string[] = [];
    for (const sub of mod.submodules) {
      const sm = subEntry.submodules[sub.key];
      if (!sm) continue;
      const subKeys = [...sm.view, ...sm.create, ...sm.edit];
      if (subKeys.some((k) => permSet.has(k))) {
        grantedSubs.push(sub.label);
      }
    }

    if (parentKeys.some((k) => permSet.has(k))) {
      continue;
    }

    if (grantedSubs.length === mod.submodules.length) {
      labels.push(mod.label);
    } else {
      labels.push(...grantedSubs);
    }
  }

  return labels;
}

function moduleHasSubmoduleFlags(
  matrix: RoleAccessMatrix,
  modKey: string,
  submodules: { key: string }[],
): boolean {
  const mod = matrix[modKey as keyof RoleAccessMatrix] as ModuleCrudFlags & {
    submodules?: Record<string, ModuleCrudFlags>;
  };
  if (!mod?.submodules) return false;
  return submodules.some((sub) => {
    const flags = mod.submodules![sub.key];
    return flags?.view || flags?.create || flags?.edit;
  });
}

export interface PermissionsGridProps {
  matrix: RoleAccessMatrix;
  onChange?: (matrix: RoleAccessMatrix) => void;
  disabled?: boolean;
}

export const PermissionsGrid: React.FC<PermissionsGridProps> = ({
  matrix,
  onChange,
  disabled = false,
}) => {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const next: Record<string, boolean> = {};
    for (const row of PERMISSION_GRID_MODULES) {
      if (row.submodules && moduleHasSubmoduleFlags(matrix, row.key, row.submodules)) {
        next[row.key] = true;
      }
    }
    setExpanded((prev) => ({ ...prev, ...next }));
  }, [matrix]);

  const toggleExpand = (key: string) => setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));

  const isSubmoduleModule = (key: string): key is (typeof SUBMODULE_MODULES)[number] =>
    SUBMODULE_MODULES.includes(key as (typeof SUBMODULE_MODULES)[number]);

  const getFlags = (modKey: string, subKey?: string): ModuleCrudFlags => {
    const mod = matrix[modKey as keyof RoleAccessMatrix] as ModuleCrudFlags & {
      submodules?: Record<string, ModuleCrudFlags>;
    };
    if (subKey) return mod?.submodules?.[subKey] ?? { create: false, edit: false, view: false };
    return { create: mod?.create ?? false, edit: mod?.edit ?? false, view: mod?.view ?? false };
  };

  const setFlags = (
    modKey: string,
    subKey: string | undefined,
    action: keyof ModuleCrudFlags,
    value: boolean,
  ) => {
    if (disabled || !onChange) return;

    const next = JSON.parse(JSON.stringify(matrix)) as RoleAccessMatrix;
    const mod = next[modKey as keyof RoleAccessMatrix] as ModuleCrudFlags & {
      submodules?: Record<string, ModuleCrudFlags>;
    };

    if (subKey) {
      if (mod.submodules) {
        mod.submodules[subKey] = { ...mod.submodules[subKey], [action]: value };
      }
      const subs = Object.values(mod.submodules ?? {});
      mod.view = subs.some((s) => s.view);
      mod.create = subs.some((s) => s.create);
      mod.edit = subs.some((s) => s.edit);
    } else {
      (mod as Record<string, unknown>)[action] = value;
      if (mod.submodules) {
        for (const [subKeyName, sub] of Object.entries(mod.submodules)) {
          if (isActionAvailable(modKey, action, subKeyName)) {
            sub[action] = value;
          }
        }
      }
    }

    onChange(next);
  };

  const getApplicableSubmodules = (modKey: string, action: keyof ModuleCrudFlags) => {
    const mod = matrix[modKey as keyof RoleAccessMatrix] as ModuleCrudFlags & {
      submodules?: Record<string, ModuleCrudFlags>;
    };
    if (!mod?.submodules) return [];
    return Object.entries(mod.submodules).filter(([subKey]) =>
      isActionAvailable(modKey, action, subKey),
    );
  };

  const getParentCheckboxState = (
    modKey: string,
    action: keyof ModuleCrudFlags,
  ): 'all' | 'some' | 'none' => {
    const mod = matrix[modKey as keyof RoleAccessMatrix] as ModuleCrudFlags & {
      submodules?: Record<string, ModuleCrudFlags>;
    };
    if (!mod?.submodules) return mod?.[action] ? 'all' : 'none';

    const applicable = getApplicableSubmodules(modKey, action);
    if (applicable.length === 0) return mod?.[action] ? 'all' : 'none';

    const count = applicable.filter(([, flags]) => flags[action]).length;
    if (count === 0) return 'none';
    if (count === applicable.length) return 'all';
    return 'some';
  };

  const checkboxClass = `w-4 h-4 text-[#101828] border-slate-300 rounded focus:ring-[#101828] transition-all ${
    disabled ? 'pointer-events-none' : 'cursor-pointer'
  }`;

  const renderCell = (modKey: string, subKey: string | undefined, action: keyof ModuleCrudFlags) => {
    if (!isActionAvailable(modKey, action, subKey)) {
      return <span className="text-slate-300 select-none" aria-hidden="true">—</span>;
    }

    const isParentCol = !subKey && isSubmoduleModule(modKey);
    const state = isParentCol ? getParentCheckboxState(modKey, action) : null;
    const indeterminate = state === 'some';
    const flags = getFlags(modKey, subKey);
    const checked = isParentCol ? state !== 'none' : flags[action];

    return (
      <input
        type="checkbox"
        ref={(el) => {
          if (el) el.indeterminate = indeterminate;
        }}
        checked={checked}
        onChange={
          disabled
            ? undefined
            : () => setFlags(modKey, subKey, action, isParentCol ? state !== 'all' : !checked)
        }
        readOnly={disabled}
        tabIndex={disabled ? -1 : undefined}
        className={checkboxClass}
      />
    );
  };

  return (
    <div className="w-full mt-4 border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      <table className="w-full border-collapse bg-white">
        <thead>
          <tr className="bg-slate-50 border-b border-slate-200">
            <th className="py-3 px-4 text-left font-bold text-slate-600 text-[13px]">Module</th>
            <th className="py-3 px-4 text-center font-bold text-slate-600 text-[13px] w-24">Create</th>
            <th className="py-3 px-4 text-center font-bold text-slate-600 text-[13px] w-24">Edit</th>
            <th className="py-3 px-4 text-center font-bold text-slate-600 text-[13px] w-24">View</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {PERMISSION_GRID_MODULES.map((row) => {
            const hasSubmodules = row.submodules !== null;
            const isOpen = expanded[row.key] ?? false;

            return (
              <React.Fragment key={row.key}>
                <tr className="hover:bg-slate-50/50 transition-colors text-[13.5px] text-slate-700">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5">
                      {hasSubmodules && (
                        <button
                          type="button"
                          onClick={() => toggleExpand(row.key)}
                          className="text-slate-400 hover:text-slate-700 transition-colors"
                          tabIndex={disabled ? -1 : undefined}
                          aria-expanded={isOpen}
                          aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${row.label}`}
                        >
                          {isOpen ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                      <span className="font-semibold text-slate-800">{row.label}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-center">{renderCell(row.key, undefined, 'create')}</td>
                  <td className="py-3 px-4 text-center">{renderCell(row.key, undefined, 'edit')}</td>
                  <td className="py-3 px-4 text-center">{renderCell(row.key, undefined, 'view')}</td>
                </tr>

                {hasSubmodules &&
                  isOpen &&
                  row.submodules!.map((sub) => (
                    <tr
                      key={sub.key}
                      className="bg-slate-50/40 hover:bg-slate-50 transition-colors text-[13px] text-slate-600"
                    >
                      <td className="py-2 pl-10 pr-4">
                        <span className="text-slate-600">{sub.label}</span>
                      </td>
                      <td className="py-2 px-4 text-center">{renderCell(row.key, sub.key, 'create')}</td>
                      <td className="py-2 px-4 text-center">{renderCell(row.key, sub.key, 'edit')}</td>
                      <td className="py-2 px-4 text-center">{renderCell(row.key, sub.key, 'view')}</td>
                    </tr>
                  ))}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
