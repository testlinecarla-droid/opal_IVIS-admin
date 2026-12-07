import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ropVerificationService } from '@/features/rop/api/rop.api';
import { queryKeys } from '@/lib/queryKeys';
import { getLoadApiErrorMessage } from '@/lib/apiResponse';
import { useDebounce } from '@/hooks/useDebounce';
import { ROP_VERIFICATION_SORT_FIELDS, toRopVerificationListItem } from '../mappers';
import type { TableSort } from '@/types/ui.interfaces';
import type { RopVerificationListItem } from '../types';
import { useEffect, useState } from 'react';

const DEFAULT_PAGE_SIZE = 10;

interface UseRopVerificationsOptions {
  enabled?: boolean;
}

export function useRopVerifications(options: UseRopVerificationsOptions = {}) {
  const { enabled = true } = options;
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  // null = the default order, newest first.
  const [sort, setSortState] = useState<TableSort | null>(null);
  const debouncedSearch = useDebounce(searchQuery, 300);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  // A new order makes the current page number meaningless — start over.
  const setSort = (next: TableSort | null) => {
    setSortState(next);
    setPage(1);
  };
  const sortBy = sort ? ROP_VERIFICATION_SORT_FIELDS[sort.key] : undefined;

  const [pageSize, setPageSizeState] = useState(DEFAULT_PAGE_SIZE);
  // Page 3 of 10-row pages is not page 3 of 50-row pages — start over.
  const setPageSize = (size: number) => {
    setPageSizeState(size);
    setPage(1);
  };

  const listQuery = useQuery({
    queryKey: queryKeys.ropVerifications.list(page, debouncedSearch, sort, pageSize),
    queryFn: () =>
      ropVerificationService.getAll({
        page,
        limit: pageSize,
        search: debouncedSearch.trim() || undefined,
        sortBy: sortBy ?? 'created_at',
        sortOrder: sortBy && sort?.direction === 'asc' ? 'ASC' : 'DESC',
      }),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const items: RopVerificationListItem[] =
    listQuery.data?.data.map(toRopVerificationListItem) ?? [];

  const error =
    listQuery.error != null
      ? getLoadApiErrorMessage(listQuery.error, 'Failed to load ROP verifications')
      : null;

  return {
    items,
    searchQuery,
    setSearchQuery,
    page,
    setPage,
    sort,
    setSort,
    total: listQuery.data?.meta.total ?? 0,
    totalPages: Math.max(1, listQuery.data?.meta.totalPages ?? 1),
    pageSize,
    setPageSize,
    isLoading: listQuery.isLoading,
    isFetching: listQuery.isFetching,
    error,
    refetch: listQuery.refetch,
  };
}
