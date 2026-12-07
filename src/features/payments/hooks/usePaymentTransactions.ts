import { useCallback, useEffect, useState } from 'react';
import { paymentTransactionService } from '@/features/payments/api/payments.api';
import { getApiErrorMessage, getLoadApiErrorMessage } from '@/lib/apiResponse';
import { useDebounce } from '@/hooks/useDebounce';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import type {
  ApiPaymentTransaction,
  CreatePaymentTransactionPayload,
} from '@/types/payment-transaction.interface';
import { PAYMENT_SORT_FIELDS, toPaymentTransactionListItem } from '../mappers';
import type { TableSort } from '@/types/ui.interfaces';
import type { PaymentTransactionListItem } from '../types';

const DEFAULT_PAGE_SIZE = 10;

export function usePaymentTransactions() {
  const [items, setItems] = useState<PaymentTransactionListItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  // null = the default order, newest first.
  const [sort, setSortState] = useState<TableSort | null>(null);
  const [pageSize, setPageSizeState] = useState(DEFAULT_PAGE_SIZE);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const debouncedSearch = useDebounce(searchQuery, 300);

  /** `silent` skips the loading state — see useAppointments.fetchList. */
  const fetchList = useCallback(async (options?: { silent?: boolean }) => {
    if (!options?.silent) setIsLoading(true);
    setError(null);
    try {
      const sortBy = sort ? PAYMENT_SORT_FIELDS[sort.key] : undefined;
      const result = await paymentTransactionService.getAll({
        page,
        limit: pageSize,
        search: debouncedSearch.trim() || undefined,
        sortBy: sortBy ?? 'created_at',
        sortOrder: sortBy && sort?.direction === 'asc' ? 'ASC' : 'DESC',
      });
      setItems(result.data.map(toPaymentTransactionListItem));
      setTotal(result.meta.total);
      setTotalPages(Math.max(1, result.meta.totalPages));
    } catch (err) {
      setError(getLoadApiErrorMessage(err, 'Failed to load payments'));
      setItems([]);
    } finally {
      if (!options?.silent) setIsLoading(false);
    }
  }, [page, pageSize, sort, debouncedSearch]);

  const refreshQuietly = useCallback(
    () => fetchList({ silent: true }),
    [fetchList],
  );

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  // Coming back to the tab re-reads the list — see useRefetchOnFocus.
  useRefetchOnFocus(refreshQuietly);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  // A new order or page size makes the current page number meaningless.
  const setSort = (next: TableSort | null) => {
    setSortState(next);
    setPage(1);
  };
  const setPageSize = (size: number) => {
    setPageSizeState(size);
    setPage(1);
  };

  const createPayment = async (
    payload: CreatePaymentTransactionPayload,
  ): Promise<ApiPaymentTransaction | null> => {
    setIsSubmitting(true);
    setError(null);
    try {
      const created = await paymentTransactionService.create(payload);
      await fetchList();
      return created;
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create payment'));
      return null;
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    items,
    searchQuery,
    setSearchQuery,
    page,
    setPage,
    total,
    totalPages,
    pageSize,
    setPageSize,
    sort,
    setSort,
    isLoading,
    error,
    isSubmitting,
    fetchList,
    createPayment,
  };
}
