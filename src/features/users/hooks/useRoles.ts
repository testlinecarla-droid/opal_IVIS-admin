import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { roleService } from '@/features/users/api/roles.api';
import { permissionProfileService } from '@/features/users/api/permission-profiles.api';
import { getApiErrorMessage, getLoadApiErrorMessage } from '@/lib/apiResponse';
import { queryKeys } from '@/lib/queryKeys';
import { useDebounce } from '@/hooks/useDebounce';
import {
  toRoleListItem,
  toCreatePermissionProfilePayload,
  toUpdatePermissionProfilePayload,
  toCreateRolePayload,
  toUpdateRolePayload,
} from '../mappers';
import type { RoleFormData, RoleListItem } from '../types';

const PAGE_SIZE = 50;

export function useRoles() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const debouncedSearch = useDebounce(searchQuery, 300);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const listQuery = useQuery({
    queryKey: queryKeys.roles.list(page, debouncedSearch),
    queryFn: () =>
      roleService.getAll({
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch.trim() || undefined,
      }),
    placeholderData: keepPreviousData,
    staleTime: 0,
  });

  const createMutation = useMutation({
    mutationFn: async (form: RoleFormData) => {
      const profile = await permissionProfileService.create(
        toCreatePermissionProfilePayload(form),
      );
      await roleService.create(toCreateRolePayload(form, profile.id));
    },
    onSuccess: () => {
      setMutationError(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.roles.all });
    },
    onError: (err) => {
      setMutationError(getApiErrorMessage(err, 'Failed to create role'));
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({
      id,
      form,
      permissionId,
    }: {
      id: string;
      form: RoleFormData;
      permissionId: string;
    }) => {
      await permissionProfileService.update(
        permissionId,
        toUpdatePermissionProfilePayload(form),
      );
      await roleService.update(id, toUpdateRolePayload(form));
    },
    onSuccess: () => {
      setMutationError(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.roles.all });
    },
    onError: (err) => {
      setMutationError(getApiErrorMessage(err, 'Failed to update role'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => roleService.delete(id),
    onSuccess: () => {
      setMutationError(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.roles.all });
    },
    onError: (err) => {
      setMutationError(getApiErrorMessage(err, 'Failed to delete role'));
    },
  });

  const roles: RoleListItem[] = listQuery.data?.data.map(toRoleListItem) ?? [];
  const roleOptions = listQuery.data?.data.map((r) => r.role_name) ?? [];
  const listError =
    listQuery.error != null
      ? getLoadApiErrorMessage(listQuery.error, 'Failed to load roles')
      : null;

  const createRole = async (form: RoleFormData): Promise<boolean> => {
    setMutationError(null);
    try {
      await createMutation.mutateAsync(form);
      return true;
    } catch {
      return false;
    }
  };

  const updateRole = async (
    id: string,
    form: RoleFormData,
    permissionId: string,
  ): Promise<boolean> => {
    setMutationError(null);
    try {
      await updateMutation.mutateAsync({ id, form, permissionId });
      return true;
    } catch {
      return false;
    }
  };

  const deleteRole = async (id: string): Promise<boolean> => {
    setMutationError(null);
    try {
      await deleteMutation.mutateAsync(id);
      return true;
    } catch {
      return false;
    }
  };

  return {
    roles,
    roleOptions,
    searchQuery,
    setSearchQuery,
    page,
    setPage,
    total: listQuery.data?.meta.total ?? 0,
    isLoading: listQuery.isLoading,
    isSubmitting:
      createMutation.isPending || updateMutation.isPending || deleteMutation.isPending,
    error: mutationError || listError,
    setError: setMutationError,
    fetchRoles: () => listQuery.refetch(),
    refetch: () => listQuery.refetch(),
    createRole,
    updateRole,
    deleteRole,
  };
}
