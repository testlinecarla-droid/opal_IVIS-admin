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
import { ONLINE_APPOINTMENT_SORT_FIELDS, toOnlineAppointmentListItem } from '../mappers';
import type { TableSort } from '@/types/ui.interfaces';
import type { OnlineAppointmentListItem } from '../types';

const CENTER_LOOKUP = [MasterLookupKey.Center] as const;

const DEFAULT_PAGE_SIZE = 10;

/**
 * No date is sent until the operator picks one.
 *
 * The screen opens on the current day, and the backend already defaults to
 * today when the range is absent — so sending a computed default range would
 * only be this client restating a decision the server owns, and would bake a
 * browser-derived date into every request. An empty string here means "no
 * filter", which is also what the Clear affordance returns to.
 */
const NO_DATE_FILTER = '';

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
  // Unfiltered on open — see NO_DATE_FILTER. The backend resolves an absent
  // range to today, so the first paint is the current day's bookings without
  // this client having to ask for them by date.
  const today = omanDate();
  const defaultFrom = NO_DATE_FILTER;
  const defaultTo = NO_DATE_FILTER;
  const [dateFrom, setDateFrom] = useState<string>(NO_DATE_FILTER);
  const [dateTo, setDateTo] = useState<string>(NO_DATE_FILTER);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  // null = the backend's default order (booking date, newest first).
  const [sort, setSortState] = useState<TableSort | null>(null);
  const [pageSize, setPageSizeState] = useState(DEFAULT_PAGE_SIZE);
  // A new order or page size makes the current page number meaningless.
  // Reset in the same update so only one request goes out.
  const setSort = (next: TableSort | null) => {
    setSortState(next);
    setPage(1);
  };
  const setPageSize = (size: number) => {
    setPageSizeState(size);
    setPage(1);
  };
  const sortBy = sort ? ONLINE_APPOINTMENT_SORT_FIELDS[sort.key] : undefined;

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
      limit: pageSize,
      sort,
    }),
    queryFn: () =>
      onlineAppointmentService.getByCentre(centreId, {
        // Omitted entirely when unfiltered rather than sent empty: the backend
        // distinguishes "no range given" (→ today) from a range, and axios
        // drops undefined params, so the query string carries no date at all
        // until the operator picks one.
        ...(dateFrom ? { date_from: dateFrom } : {}),
        ...(dateTo ? { date_to: dateTo } : {}),
        search: debouncedSearch.trim() || undefined,
        page,
        limit: pageSize,
        // Sent only once the operator picks a column, so the default order
        // stays the backend's own.
        ...(sortBy
          ? { sortBy, sortOrder: sort?.direction === 'asc' ? ('ASC' as const) : ('DESC' as const) }
          : {}),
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
    pageSize,
    setPageSize,
    sort,
    setSort,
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
