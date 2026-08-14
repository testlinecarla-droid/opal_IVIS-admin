'use client';

import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { getLoadApiErrorMessage } from '@/lib/apiResponse';
import { useAuth } from '@/features/auth/components/AuthProvider';
import { useMasterLookups } from '@/hooks/useMasterLookups';
import { useDebounce } from '@/hooks/useDebounce';
import { MasterLookupKey } from '@/enum/common.enum';
import { onlineAppointmentService } from '../api/online-appointments.api';
import { toOnlineAppointmentListItem } from '../mappers';
import type { OnlineAppointmentListItem } from '../types';

const CENTER_LOOKUP = [MasterLookupKey.Center] as const;

const PAGE_SIZE = 10;

/**
 * How far back the default view reaches. This screen is a record of every
 * booking ingested, not a live worklist, so defaulting to today alone hid
 * everything the moment the date rolled over — yesterday's bookings are still
 * the ones an operator is most likely looking for.
 */
const DEFAULT_HISTORY_DAYS = 30;

/** YYYY-MM-DD in Oman local time, `offset` days from today. */
function omanDate(offset = 0): string {
  const base = new Date();
  base.setUTCDate(base.getUTCDate() + offset);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Muscat',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(base);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/**
 * Live bookings for one centre-day, read straight from the provider.
 *
 * Centre scoping follows the dashboard: a super admin (global access scope)
 * chooses any centre, everyone else is pinned to their assigned centre and
 * never sees a picker. The centre is what selects the provider branch, so this
 * is also how the branch filter is applied.
 *
 * Read from the local mirror the ingest maintains, not live from the provider:
 * this is a record of every booking seen, so it spans dates the provider would
 * no longer return, and search/paging happen in SQL.
 */
export function useOnlineAppointments() {
  const { user } = useAuth();
  const isSuperAdmin = user?.access_scope === 'global';
  const userCenterId = user?.center_id;

  const { centres } = useMasterLookups({ include: CENTER_LOOKUP });
  const [centreId, setCentreId] = useState<string>('');
  // Defaults to the last 30 days through the end of the ingest window, so the
  // screen opens on real history rather than an empty today. Served from the
  // local mirror, so the span costs one query regardless of its length.
  const today = omanDate();
  const defaultFrom = omanDate(-DEFAULT_HISTORY_DAYS);
  const defaultTo = omanDate(7);
  const [dateFrom, setDateFrom] = useState<string>(defaultFrom);
  const [dateTo, setDateTo] = useState<string>(defaultTo);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const availableCentres = useMemo(
    () =>
      isSuperAdmin
        ? centres
        : userCenterId
          ? centres.filter((c) => c.id === userCenterId)
          : [],
    [centres, isSuperAdmin, userCenterId],
  );

  useEffect(() => {
    if (!availableCentres.length) return;

    // A centre-scoped user is pinned to their own centre and cannot change it.
    if (!isSuperAdmin && userCenterId) {
      setCentreId(userCenterId);
      return;
    }

    if (!centreId || !availableCentres.some((c) => c.id === centreId)) {
      setCentreId(availableCentres[0].id);
    }
  }, [availableCentres, centreId, isSuperAdmin, userCenterId]);

  const debouncedSearch = useDebounce(search, 300);

  // Reset to the first page whenever the filters change, so a narrowed result
  // set cannot leave the user stranded on a page that no longer exists.
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, dateFrom, dateTo, centreId]);

  const listQuery = useQuery({
    queryKey: queryKeys.onlineAppointments.list(centreId, {
      dateFrom,
      dateTo,
      search: debouncedSearch,
      page,
    }),
    queryFn: () =>
      onlineAppointmentService.getByCentre(centreId, {
        date_from: dateFrom,
        date_to: dateTo,
        search: debouncedSearch.trim() || undefined,
        page,
        limit: PAGE_SIZE,
      }),
    enabled: Boolean(centreId),
    placeholderData: keepPreviousData,
    // The provider's state moves during the working day, and the mirror is
    // refreshed every minute, so a short stale window keeps the view current
    // without refetching on every render.
    staleTime: 30 * 1000,
    refetchOnMount: 'always',
  });

  const branchStatusQuery = useQuery({
    queryKey: queryKeys.onlineAppointments.branchStatus(centreId),
    queryFn: () => onlineAppointmentService.getBranchStatus(centreId),
    enabled: Boolean(centreId),
    staleTime: 60 * 1000,
  });

  const items: OnlineAppointmentListItem[] = useMemo(
    () => (listQuery.data?.appointments ?? []).map(toOnlineAppointmentListItem),
    [listQuery.data],
  );

  // A centre that is not linked yet is a configuration state, not a failure —
  // the screen shows a "link this centre" prompt rather than an error toast.
  const isUnlinked = branchStatusQuery.data?.linked === false;

  const error =
    listQuery.error != null && !isUnlinked
      ? getLoadApiErrorMessage(
          listQuery.error,
          'Failed to load online appointments',
        )
      : null;

  const selectedCentre = availableCentres.find((c) => c.id === centreId);

  return {
    isSuperAdmin,
    centres: availableCentres,
    centreId,
    setCentreId,
    selectedCentreLabel: selectedCentre?.centre_name ?? 'Select centre',
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    today,
    defaultFrom,
    defaultTo,
    /** Both ends in one update, so the query key changes once per selection. */
    setDateRange: (nextFrom: string, nextTo: string) => {
      setDateFrom(nextFrom);
      setDateTo(nextTo);
    },
    search,
    setSearch,
    items,
    page,
    setPage,
    pageSize: PAGE_SIZE,
    total: listQuery.data?.total ?? 0,
    totalPages: Math.max(1, listQuery.data?.meta?.totalPages ?? 1),
    branchCode: listQuery.data?.branch_code ?? null,
    branchStatus: branchStatusQuery.data ?? null,
    isUnlinked,
    isLoading: listQuery.isLoading,
    isFetching: listQuery.isFetching,
    error,
    /** Pulls the provider, then re-reads the mirror. */
    refetch: async () => {
      if (centreId) await onlineAppointmentService.refresh(centreId);
      return listQuery.refetch();
    },
  };
}
