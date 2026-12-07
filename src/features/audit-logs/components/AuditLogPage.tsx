'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye } from 'lucide-react';

import { DataTable } from '@/components/ui/DataTable';
import type { TableSort } from '@/types/ui.interfaces';
import { AUDIT_LOG_SORT_FIELDS } from '../mappers';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { RowActions } from '@/components/ui/RowActions';
import { useDebounce } from '@/hooks/useDebounce';
import { formatDateShort } from '@/utils/format';
import { toastLoadApiError } from '@/utils/apiErrorToast';

import type { ColumnDef } from '@/types/ui.interfaces';
import type { ApiAuditLog } from '@/types/audit-log.interface';
import { AUDIT_ACTION_OPTIONS } from '@/types/audit-log.interface';
import { auditLogService } from '../api/audit-logs.api';
import { AuditLogDetailsPanel } from './AuditLogDetailsPanel';
import {
  AuditLogListFilters,
  type AuditLogToolbarFilters,
} from './AuditLogListFilters';

function entityLabel(row: ApiAuditLog): string {
  if (!row.entity_type) return '—';
  return row.entity_type;
}

export default function AuditLogPage() {
  const [rows, setRows] = useState<ApiAuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  // null = the default order, newest first.
  const [sort, setSort] = useState<TableSort | null>(null);
  const [totalRows, setTotalRows] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [selected, setSelected] = useState<ApiAuditLog | null>(null);
  const [filters, setFilters] = useState<AuditLogToolbarFilters>({
    action: '',
    dateFrom: '',
    dateTo: '',
  });

  const fetchLogs = useCallback(async () => {
    setIsLoading(true);
    try {
      const sortBy = sort ? AUDIT_LOG_SORT_FIELDS[sort.key] : undefined;
      const result = await auditLogService.getAll({
        page,
        limit,
        search: debouncedSearch.trim() || undefined,
        action: filters.action || undefined,
        dateFrom: filters.dateFrom || undefined,
        dateTo: filters.dateTo || undefined,
        sortBy: sortBy ?? 'created_at',
        sortOrder: sortBy && sort?.direction === 'asc' ? 'ASC' : 'DESC',
      });
      setRows(result.data);
      setTotalRows(result.meta.total);
      setTotalPages(result.meta.totalPages);
    } catch (error) {
      toastLoadApiError(error, 'Failed to load audit logs');
      setRows([]);
      setTotalRows(0);
      setTotalPages(0);
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, sort, debouncedSearch, filters]);

  useEffect(() => {
    void fetchLogs();
  }, [fetchLogs]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, filters.action, filters.dateFrom, filters.dateTo]);

  const columns: ColumnDef<ApiAuditLog>[] = useMemo(
    () => [
      {
        accessorKey: 'user_name',
        header: 'Performed by',
        cell: ({ row }) => row.user_name || 'System',
      },
      {
        accessorKey: 'description',
        header: 'Action',
        cell: ({ row }) => row.description,
      },
      {
        accessorKey: 'entity_type',
        header: 'Entity',
        cell: ({ row }) => (
          <span className="text-sm text-[#344054]">{entityLabel(row)}</span>
        ),
      },
      {
        accessorKey: 'created_at',
        header: 'Date & Time',
        cell: ({ row }) => formatDateShort(row.created_at),
      },
      {
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'view',
                label: 'View details',
                icon: <Eye size={16} />,
                onClick: () => setSelected(row),
              },
            ]}
          />
        ),
      },
    ],
    [],
  );

  return (
    <div className="flex flex-col gap-4">
      <DataTable
        data={rows}
        columns={columns}
        loading={isLoading}
        searchPlaceholder="Search performed by, action, entity…"
        animatedSearchHints={[
          'Search by performed by…',
          'Search by action…',
          'Search by entity…',
        ]}
        searchValue={search}
        onSearchChange={setSearch}
        serverSidePagination
        totalRows={totalRows}
        totalPages={totalPages}
        currentPage={page}
        onPageChange={setPage}
        pageSize={limit}
        // Reset the page in the same update, so only one request goes out.
        onPageSizeChange={(size) => {
          setLimit(size);
          setPage(1);
        }}
        sortValue={sort}
        onSortChange={(next) => {
          setSort(next);
          setPage(1);
        }}
        onRowClick={setSelected}
        rightElement={
          <AuditLogListFilters
            actionOptions={AUDIT_ACTION_OPTIONS}
            filters={filters}
            onChange={setFilters}
          />
        }
      />

      <SideDrawer
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title="Audit log details"
        description={selected?.description}
        size="md"
        bodyClassName="pt-6"
      >
        {selected ? <AuditLogDetailsPanel log={selected} /> : null}
      </SideDrawer>
    </div>
  );
}
