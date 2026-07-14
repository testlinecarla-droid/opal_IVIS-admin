'use client';

import { useEffect, useMemo, useState } from 'react';
import { formatDateShort } from '@/utils/format';
import type { ApiAuditLog, AuditAction } from '@/types/audit-log.interface';
import { cn } from '@/utils/cn';
import { masterService } from '@/features/masters/api/masters.api';
import { StatusBadge } from '@/components/ui/StatusBadge';

const ACTION_STYLES: Record<AuditAction, string> = {
  CREATE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  UPDATE: 'bg-sky-50 text-sky-700 border-sky-200',
  DELETE: 'bg-rose-50 text-rose-700 border-rose-200',
  RESTORE: 'bg-amber-50 text-amber-800 border-amber-200',
  LOGIN: 'bg-violet-50 text-violet-700 border-violet-200',
  LOGOUT: 'bg-slate-100 text-slate-600 border-slate-200',
};

/** Form-aligned fields per entity (same labels as create/edit drawers). */
const ENTITY_FIELD_CONFIG: Record<
  string,
  Array<{ key: string; label: string; kind?: 'status' | 'category' | 'boolean' }>
> = {
  Vehicle: [
    { key: 'name', label: 'Vehicle Model' },
    { key: 'code', label: 'Vehicle Code' },
    { key: 'vin_no', label: 'VIN No/Chasis No' },
    { key: 'vehicle_type', label: 'Vehicle Type' },
    { key: 'charge_category_id', label: 'Vehicle Category', kind: 'category' },
    { key: 'status', label: 'Status', kind: 'status' },
    { key: 'is_deleted', label: 'Deleted', kind: 'boolean' },
  ],
};

type DiffRow = {
  key: string;
  label: string;
  before: unknown;
  after: unknown;
  changed: boolean;
  kind?: 'status' | 'category' | 'boolean';
};

function valuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a == null && b == null) return true;
  if (typeof a === 'object' || typeof b === 'object') {
    return JSON.stringify(a) === JSON.stringify(b);
  }
  return String(a) === String(b);
}

function buildDiffRows(
  entityType: string | null | undefined,
  action: AuditAction,
  before?: Record<string, unknown> | null,
  after?: Record<string, unknown> | null,
): DiffRow[] {
  const config = entityType ? ENTITY_FIELD_CONFIG[entityType] : undefined;

  if (config) {
    const rows = config.map((field) => {
      const beforeVal = before?.[field.key];
      const afterVal = after?.[field.key];
      return {
        key: field.key,
        label: field.label,
        before: beforeVal,
        after: afterVal,
        changed: !valuesEqual(beforeVal, afterVal),
        kind: field.kind,
      };
    });

    // Soft-delete noise: only show Deleted when it actually changed.
    // Create: hide Deleted unless somehow true.
    if (action === 'CREATE') {
      return rows.filter((r) => r.key !== 'is_deleted');
    }
    if (action === 'UPDATE') {
      return rows.filter((r) => r.changed && r.key !== 'is_deleted');
    }
    if (action === 'DELETE' || action === 'RESTORE') {
      return rows.filter((r) => r.changed);
    }
    return rows.filter((r) => r.changed || action === 'CREATE');
  }

  // Generic fallback for entities without a form map
  const keys = new Set([
    ...Object.keys(before ?? {}),
    ...Object.keys(after ?? {}),
  ]);
  const hidden = new Set([
    'id',
    'created_by',
    'created_at',
    'updated_at',
    'password',
  ]);

  return Array.from(keys)
    .filter((key) => !hidden.has(key))
    .sort((a, b) => a.localeCompare(b))
    .map((key) => {
      const beforeVal = before?.[key];
      const afterVal = after?.[key];
      return {
        key,
        label: key
          .replace(/_/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase()),
        before: beforeVal,
        after: afterVal,
        changed: !valuesEqual(beforeVal, afterVal),
      };
    })
    .filter((r) => action === 'CREATE' || r.changed);
}

function ActionBadge({ action }: { action: AuditAction }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide',
        ACTION_STYLES[action] ?? 'bg-slate-100 text-slate-600 border-slate-200',
      )}
    >
      {action}
    </span>
  );
}

function MetaItem({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
        {label}
      </div>
      <div className="mt-1 text-[14px] font-medium text-[#101828] wrap-break-word">
        {children}
      </div>
    </div>
  );
}

function FieldValue({
  value,
  kind,
  categoryLabels,
  emphasize,
  strikethrough,
}: {
  value: unknown;
  kind?: DiffRow['kind'];
  categoryLabels: Record<string, string>;
  emphasize?: boolean;
  strikethrough?: boolean;
}) {
  if (value === null || value === undefined || value === '') {
    return <span className="text-slate-400">—</span>;
  }

  if (kind === 'boolean' || typeof value === 'boolean') {
    const yes = value === true || value === 'true';
    return <span>{yes ? 'Yes' : 'No'}</span>;
  }

  if (kind === 'status') {
    return <StatusBadge status={String(value)} />;
  }

  if (kind === 'category') {
    const id = String(value);
    const label = categoryLabels[id];
    return <span>{label || id}</span>;
  }

  const str = String(value);
  if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
    return <span>{formatDateShort(str)}</span>;
  }

  return (
    <span
      className={cn(
        emphasize && 'font-medium',
        strikethrough && 'line-through decoration-rose-300 text-rose-700',
      )}
    >
      {str}
    </span>
  );
}

export function AuditLogDetailsPanel({ log }: { log: ApiAuditLog }) {
  const [categoryLabels, setCategoryLabels] = useState<Record<string, string>>(
    {},
  );

  const rows = useMemo(
    () => buildDiffRows(log.entity_type, log.action, log.before, log.after),
    [log.entity_type, log.action, log.before, log.after],
  );

  useEffect(() => {
    if (log.entity_type !== 'Vehicle') return;

    let cancelled = false;
    void (async () => {
      try {
        const result = await masterService.chargeCategories.getAll({
          nonPaginated: true,
        });
        if (cancelled) return;
        const map: Record<string, string> = {};
        for (const cat of result.data) {
          const label = cat.engine_capacity
            ? `${cat.vehicle_weight} – ${cat.engine_capacity}`
            : cat.vehicle_weight;
          map[cat.id] = label;
        }
        setCategoryLabels(map);
      } catch {
        // Keep raw IDs if lookup fails.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [log.entity_type]);

  const changedCount = rows.filter((r) => r.changed).length;
  const hasSnapshot = rows.length > 0;
  const isCreate = log.action === 'CREATE';

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-xl border border-slate-200 bg-[#F9FAFB] p-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <MetaItem label="Performed by">
            {log.user_name || 'System'}
          </MetaItem>
          <MetaItem label="Action">
            <div className="flex flex-wrap items-center gap-2">
              <span>{log.description}</span>
              <ActionBadge action={log.action} />
            </div>
          </MetaItem>
          {log.entity_type && (
            <MetaItem label="Entity">{log.entity_type}</MetaItem>
          )}
          <MetaItem label="Date & time">
            {formatDateShort(log.created_at)}
          </MetaItem>
        </div>
      </div>

      {hasSnapshot ? (
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
            <div>
              <h4 className="text-[14px] font-semibold text-[#101828]">
                {isCreate ? 'Vehicle details' : 'Changes'}
              </h4>
              <p className="text-[12px] text-slate-500">
                {isCreate
                  ? 'Fields from the Add Vehicle form'
                  : changedCount > 0
                    ? `${changedCount} field${changedCount === 1 ? '' : 's'} changed`
                    : 'No field differences'}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[360px] text-left text-[13px]">
              <thead className="bg-[#F9FAFB] text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Field</th>
                  {!isCreate && (
                    <th className="px-4 py-2.5 font-semibold">Before</th>
                  )}
                  <th className="px-4 py-2.5 font-semibold">
                    {isCreate ? 'Value' : 'After'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.key}
                    className={cn(
                      'border-t border-slate-100',
                      row.changed && !isCreate ? 'bg-amber-50/60' : 'bg-white',
                    )}
                  >
                    <td className="px-4 py-3 font-medium text-slate-700 align-middle">
                      {row.label}
                      {row.changed && !isCreate && (
                        <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                          Changed
                        </span>
                      )}
                    </td>
                    {!isCreate && (
                      <td className="px-4 py-3 align-middle">
                        <FieldValue
                          value={row.before}
                          kind={row.kind}
                          categoryLabels={categoryLabels}
                          strikethrough={row.changed}
                        />
                      </td>
                    )}
                    <td className="px-4 py-3 align-middle">
                      <FieldValue
                        value={row.after}
                        kind={row.kind}
                        categoryLabels={categoryLabels}
                        emphasize={row.changed && !isCreate}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-[13px] text-slate-500">
          No before/after details for this action.
        </div>
      )}
    </div>
  );
}
