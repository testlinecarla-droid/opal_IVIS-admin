import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';
import { useDebounce } from '@/hooks/useDebounce';
import { ANPR_CAPTURE_SORT_FIELDS, toAnprCaptureListItem } from '../mappers';
import type { TableSort } from '@/types/ui.interfaces';
import type { AnprCaptureListItem } from '../types';
import { anprCaptureService } from '@/features/anpr/api/anpr.api';
import { useAnprLiveStream } from './useAnprLiveStream';
import { getApiErrorMessage, getLoadApiErrorMessage } from '@/lib/apiResponse';
import type { CreateAnprCapturePayload, UpdateAnprCapturePayload } from '@/types/anpr-capture.interface';

export function useAnprCaptures(options: { enabled?: boolean } = {}) {
  const { enabled = true } = options;
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  // null = the default order, newest capture first.
  const [sort, setSortState] = useState<TableSort | null>(null);
  const debouncedSearch = useDebounce(searchQuery, 300);

  useEffect(() => { setPage(1) }, [debouncedSearch]);

  // A new order makes the current page number meaningless — start over.
  const setSort = (next: TableSort | null) => {
    setSortState(next);
    setPage(1);
  };
  const sortBy = sort ? ANPR_CAPTURE_SORT_FIELDS[sort.key] : undefined;

  const [pageSize, setPageSizeState] = useState(10);
  // Page 3 of 10-row pages is not page 3 of 50-row pages — start over.
  const setPageSize = (size: number) => {
    setPageSizeState(size);
    setPage(1);
  };

  const listQuery = useQuery({
    queryKey: queryKeys.anprCaptures.list(page, debouncedSearch, sort, pageSize),
    queryFn: () =>
      anprCaptureService.getAll({
        page,
        limit: pageSize,
        search: debouncedSearch.trim() || undefined,
        sortBy: sortBy ?? 'capture_time',
        sortOrder: sortBy && sort?.direction === 'asc' ? 'ASC' : 'DESC',
      }),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 0,
    refetchOnMount: 'always',
    // Polling fallback in case the live socket is unavailable.
    refetchInterval: 5000,
  });

  const { isLive } = useAnprLiveStream(enabled);

  const createMutation = useMutation({
    mutationFn: (payload: CreateAnprCapturePayload) => anprCaptureService.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.anprCaptures.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.ropVerifications.all });
    },
  });

  const validateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
      media,
    }: {
      id: string;
      payload?: UpdateAnprCapturePayload;
      media?: {
        plate?: File | null;
        scene?: File | null;
        removePlate?: boolean;
        removeScene?: boolean;
      };
    }) => anprCaptureService.validate(id, payload, media),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.anprCaptures.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.appointments.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.ropVerifications.all });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => anprCaptureService.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.anprCaptures.all });
    },
  });

  const uploadImagesMutation = useMutation({
    mutationFn: ({
      id,
      images,
      skipAudit,
    }: {
      id: string;
      images: { plate?: File | null; scene?: File | null };
      skipAudit?: boolean;
    }) => anprCaptureService.uploadImages(id, images, { skipAudit }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.anprCaptures.all });
    },
  });

  const removeImagesMutation = useMutation({
    mutationFn: ({
      id,
      targets,
    }: {
      id: string;
      targets: { plate?: boolean; scene?: boolean };
    }) => anprCaptureService.removeImages(id, targets),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.anprCaptures.all });
    },
  });

  const items: AnprCaptureListItem[] = listQuery.data?.data.map(toAnprCaptureListItem) ?? [];

  const createCapture = async (payload: CreateAnprCapturePayload) => {
    try {
      return await createMutation.mutateAsync(payload);
    } catch {
      return null;
    }
  };

  const removeCapture = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
      return true;
    } catch {
      return false;
    }
  };

  const validateCapture = async (
    id: string,
    payload?: UpdateAnprCapturePayload,
    media?: {
      plate?: File | null;
      scene?: File | null;
      removePlate?: boolean;
      removeScene?: boolean;
    },
  ) => {
    try {
      return await validateMutation.mutateAsync({ id, payload, media });
    } catch {
      return null;
    }
  };

  const uploadCaptureImages = async (
    id: string,
    images: { plate?: File | null; scene?: File | null },
    options?: { skipAudit?: boolean },
  ) => {
    try {
      return await uploadImagesMutation.mutateAsync({ id, images, skipAudit: options?.skipAudit });
    } catch {
      return null;
    }
  };

  const removeCaptureImages = async (
    id: string,
    targets: { plate?: boolean; scene?: boolean },
  ) => {
    try {
      return await removeImagesMutation.mutateAsync({ id, targets });
    } catch {
      return null;
    }
  };

  const error =
    listQuery.error != null
      ? getLoadApiErrorMessage(listQuery.error, 'Failed to load ANPR captures')
      : createMutation.error != null
        ? getApiErrorMessage(createMutation.error, 'Failed to create ANPR capture')
        : validateMutation.error != null
          ? getApiErrorMessage(validateMutation.error, 'Failed to validate capture')
          : deleteMutation.error != null
            ? getApiErrorMessage(deleteMutation.error, 'Failed to delete capture')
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
    isLive,
    error,
    isSubmitting:
      createMutation.isPending ||
      validateMutation.isPending ||
      deleteMutation.isPending ||
      uploadImagesMutation.isPending ||
      removeImagesMutation.isPending,
    refetch: listQuery.refetch,
    createCapture,
    validateCapture,
    removeCapture,
    uploadCaptureImages,
    removeCaptureImages,
  };
}
