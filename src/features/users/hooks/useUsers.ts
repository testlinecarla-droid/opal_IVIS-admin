import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { userService } from '@/features/users/api/users.api';
import { getApiErrorMessage, getLoadApiErrorMessage } from '@/lib/apiResponse';
import { queryKeys } from '@/lib/queryKeys';
import { useDebounce } from '@/hooks/useDebounce';
import { toUserListItem, toCreatePayload, toUpdatePayload } from '../mappers';
import type { UserFormData, UserListItem } from '../types';

const PAGE_SIZE = 10;

export function useUsers() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const debouncedSearch = useDebounce(searchQuery, 300);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const listQuery = useQuery({
    queryKey: queryKeys.users.list(page, debouncedSearch),
    queryFn: () =>
      userService.getAll({
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch.trim() || undefined,
      }),
    placeholderData: keepPreviousData,
    staleTime: 0,
  });

  const createMutation = useMutation({
    mutationFn: ({ form, roleId }: { form: UserFormData; roleId: string }) =>
      userService.create(toCreatePayload(form, roleId)),
    onSuccess: () => {
      setMutationError(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
    },
    onError: (err) => {
      setMutationError(getApiErrorMessage(err, 'Failed to create user'));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      form,
      roleId,
    }: {
      id: string;
      form: UserFormData;
      roleId?: string;
    }) => userService.update(id, toUpdatePayload(form, roleId)),
    onSuccess: () => {
      setMutationError(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
    },
    onError: (err) => {
      setMutationError(getApiErrorMessage(err, 'Failed to update user'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => userService.delete(id),
    onSuccess: () => {
      setMutationError(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
    },
    onError: (err) => {
      setMutationError(getApiErrorMessage(err, 'Failed to delete user'));
    },
  });

  const users: UserListItem[] = listQuery.data?.data.map(toUserListItem) ?? [];
  const listError =
    listQuery.error != null
      ? getLoadApiErrorMessage(listQuery.error, 'Failed to load users')
      : null;

  const createUser = async (form: UserFormData, roleId: string): Promise<boolean> => {
    setMutationError(null);
    try {
      await createMutation.mutateAsync({ form, roleId });
      return true;
    } catch {
      return false;
    }
  };

  const updateUser = async (
    id: string,
    form: UserFormData,
    roleId?: string,
  ): Promise<boolean> => {
    setMutationError(null);
    try {
      await updateMutation.mutateAsync({ id, form, roleId });
      return true;
    } catch {
      return false;
    }
  };

  const deleteUser = async (id: string): Promise<boolean> => {
    setMutationError(null);
    try {
      await deleteMutation.mutateAsync(id);
      return true;
    } catch {
      return false;
    }
  };

  return {
    users,
    searchQuery,
    setSearchQuery,
    page,
    setPage,
    total: listQuery.data?.meta.total ?? 0,
    totalPages: listQuery.data?.meta.totalPages ?? 0,
    pageSize: PAGE_SIZE,
    isLoading: listQuery.isLoading,
    isSubmitting:
      createMutation.isPending || updateMutation.isPending || deleteMutation.isPending,
    error: mutationError || listError,
    setError: setMutationError,
    fetchUsers: () => listQuery.refetch(),
    refetch: () => listQuery.refetch(),
    createUser,
    updateUser,
    deleteUser,
  };
}
