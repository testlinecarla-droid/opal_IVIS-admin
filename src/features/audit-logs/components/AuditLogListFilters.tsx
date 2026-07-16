'use client';

import { FilterDropdown } from '@/components/ui/FilterDropdown';
import type { FilterField } from '@/types/ui.interfaces';
import type { AuditAction } from '@/types/audit-log.interface';

export type AuditLogToolbarFilters = {
  action: AuditAction | '';
  dateFrom: string;
  dateTo: string;
};

type AuditLogListFiltersProps = {
  actionOptions: Array<{ label: string; value: AuditAction }>;
  filters: AuditLogToolbarFilters;
  onChange: (next: AuditLogToolbarFilters) => void;
};

/**
 * Action + date-range controls for audit log lists (server-side filters).
 */
export function AuditLogListFilters({
  actionOptions,
  filters,
  onChange,
}: AuditLogListFiltersProps) {
  const filterFields: FilterField[] = [
    {
      id: 'action',
      label: 'Action',
      type: 'select',
      selectType: 'single',
      options: actionOptions.map((o) => ({ label: o.label, value: o.value })),
      value: filters.action ? [filters.action] : [],
    },
  ];

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <FilterDropdown
        key={filters.action || 'all'}
        fields={filterFields}
        align="right"
        onChange={(selected) => {
          const nextAction = (selected.action?.[0] as AuditAction | undefined) ?? '';
          onChange({ ...filters, action: nextAction });
        }}
      />
      <label className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#475467]">
        <span className="whitespace-nowrap">From</span>
        <input
          type="date"
          value={filters.dateFrom}
          onChange={(e) => onChange({ ...filters, dateFrom: e.target.value })}
          className="px-2.5 py-2 text-[13px] bg-white border border-neutral-200 rounded-lg text-[#1f2937] focus:outline-none focus:border-neutral-400 shadow-sm"
        />
      </label>
      <label className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#475467]">
        <span className="whitespace-nowrap">To</span>
        <input
          type="date"
          value={filters.dateTo}
          min={filters.dateFrom || undefined}
          onChange={(e) => onChange({ ...filters, dateTo: e.target.value })}
          className="px-2.5 py-2 text-[13px] bg-white border border-neutral-200 rounded-lg text-[#1f2937] focus:outline-none focus:border-neutral-400 shadow-sm"
        />
      </label>
      {(filters.action || filters.dateFrom || filters.dateTo) && (
        <button
          type="button"
          onClick={() => onChange({ action: '', dateFrom: '', dateTo: '' })}
          className="px-2.5 py-2 text-[12.5px] font-semibold text-[#475467] hover:text-[#1f2937] hover:bg-neutral-50 border border-neutral-200 rounded-lg transition-all cursor-pointer"
        >
          Clear
        </button>
      )}
    </div>
  );
}
