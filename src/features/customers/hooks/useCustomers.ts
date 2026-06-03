import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { customerTransactionService } from '@/features/customers/api/customers.api';
import { getApiErrorMessage, getLoadApiErrorMessage } from '@/lib/apiResponse';
import { queryKeys } from '@/lib/queryKeys';
import { useDebounce } from '@/hooks/useDebounce';
import type {
  CreateTransactionCustomerPayload,
  UpdateTransactionCustomerPayload,
} from '@/types/customer-transaction.interface';
import { toCustomerListItem } from '../mappers';
import type { CustomerListItem } from '../types';

const PAGE_SIZE = 10;

export function useCustomers() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const debouncedSearch = useDebounce(searchQuery, 300);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const listQuery = useQuery({
    queryKey: queryKeys.customers.list(page, debouncedSearch),
    queryFn: () =>
      customerTransactionService.getAll({
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch.trim() || undefined,
        sortBy: 'created_at',
        sortOrder: 'DESC',
      }),
    placeholderData: keepPreviousData,
    staleTime: 0,
  });

  const createMutation = useMutation({
    mutationFn: (payload: CreateTransactionCustomerPayload) =>
      customerTransactionService.create(payload),
    onSuccess: () => {
      setMutationError(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.all });
    },
    onError: (err) => {
      setMutationError(getApiErrorMessage(err, 'Failed to create customer'));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateTransactionCustomerPayload;
    }) => customerTransactionService.update(id, payload),
    onSuccess: () => {
      setMutationError(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.all });
    },
    onError: (err) => {
      setMutationError(getApiErrorMessage(err, 'Failed to update customer'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => customerTransactionService.delete(id),
    onSuccess: () => {
      setMutationError(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.all });
    },
    onError: (err) => {
      setMutationError(getApiErrorMessage(err, 'Failed to delete customer'));
    },
  });

  const items: CustomerListItem[] =
    listQuery.data?.data.map(toCustomerListItem) ?? [];
  const listError =
    listQuery.error != null
      ? getLoadApiErrorMessage(listQuery.error, 'Failed to load customers')
      : null;

  const createCustomer = async (payload: CreateTransactionCustomerPayload) => {
    setMutationError(null);
    try {
      await createMutation.mutateAsync(payload);
      return true;
    } catch {
      return false;
    }
  };

  const updateCustomer = async (id: string, payload: UpdateTransactionCustomerPayload) => {
    setMutationError(null);
    try {
      await updateMutation.mutateAsync({ id, payload });
      return true;
    } catch {
      return false;
    }
  };

  const removeCustomer = async (id: string) => {
    setMutationError(null);
    try {
      await deleteMutation.mutateAsync(id);
      return true;
    } catch {
      return false;
    }
  };

  return {
    items,
    searchQuery,
    setSearchQuery,
    page,
    setPage,
    total: listQuery.data?.meta.total ?? 0,
    totalPages: Math.max(1, listQuery.data?.meta.totalPages ?? 1),
    pageSize: PAGE_SIZE,
    isLoading: listQuery.isLoading,
    error: mutationError || listError,
    isSubmitting:
      createMutation.isPending || updateMutation.isPending || deleteMutation.isPending,
    fetchList: () => listQuery.refetch(),
    refetch: () => listQuery.refetch(),
    createCustomer,
    updateCustomer,
    removeCustomer,
  };
}
