'use client';

import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { getLoadApiErrorMessage } from '@/lib/apiResponse';
import { useAuth } from '@/features/auth/components/AuthProvider';
import { useMasterLookups } from '@/hooks/useMasterLookups';
import { MasterLookupKey } from '@/enum/common.enum';
import { onlineAppointmentService } from '../api/online-appointments.api';
import { toOnlineAppointmentListItem } from '../mappers';
import type { OnlineAppointmentListItem } from '../types';

const CENTER_LOOKUP = [MasterLookupKey.Center] as const;

/**
 * Upper bound on a range. The provider has no multi-day endpoint, so each day
 * costs one request; this stops a typo like 2020-01-01 from firing thousands.
 */
const MAX_RANGE_DAYS = 31;

/**
 * Every YYYY-MM-DD from `from` to `to` inclusive, capped at MAX_RANGE_DAYS.
 * Returns [] when the range is inverted or either end is missing, which keeps
 * the query disabled rather than firing a nonsense request.
 */
function daysBetween(from: string, to: string): string[] {
  if (!from || !to || to < from) return [];
  const out: string[] = [];
  const cursor = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  while (cursor <= end && out.length < MAX_RANGE_DAYS) {
    out.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return out;
}

/** Today as YYYY-MM-DD in Oman local time, independent of browser timezone. */
function todayInOman(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Muscat',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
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
 * The list is not paginated or server-searched — the provider returns a single
 * branch-day, so filtering happens client-side over an already-small set.
 */
export function useOnlineAppointments() {
  const { user } = useAuth();
  const isSuperAdmin = user?.access_scope === 'global';
  const userCenterId = user?.center_id;

  const { centres } = useMasterLookups({ include: CENTER_LOOKUP });
  const [centreId, setCentreId] = useState<string>('');
  // A date RANGE. The provider serves one branch-day per call, so a range is
  // fetched day by day and merged — see the query below.
  const today = todayInOman();
  const [dateFrom, setDateFrom] = useState<string>(today);
  const [dateTo, setDateTo] = useState<string>(today);
  const [search, setSearch] = useState('');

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

  const days = useMemo(() => daysBetween(dateFrom, dateTo), [dateFrom, dateTo]);

  const listQuery = useQuery({
    queryKey: queryKeys.onlineAppointments.list(centreId, days.join(',')),
    queryFn: async () => {
      // One request per day, in parallel. The range is capped at MAX_RANGE_DAYS
      // so a mis-typed year cannot fan out into hundreds of calls.
      const results = await Promise.all(
        days.map((day) => onlineAppointmentService.getByCentre(centreId, day)),
      );
      return {
        branch_code: results[0]?.branch_code ?? null,
        appointments: results.flatMap((r) => r.appointments ?? []),
      };
    },
    enabled: Boolean(centreId) && days.length > 0,
    placeholderData: keepPreviousData,
    // The provider's state moves during the working day (CONFIRMED →
    // CHECKED_IN → IN_PROGRESS → COMPLETED), so a cached view goes stale fast.
    staleTime: 30 * 1000,
    refetchOnMount: 'always',
  });

  const branchStatusQuery = useQuery({
    queryKey: queryKeys.onlineAppointments.branchStatus(centreId),
    queryFn: () => onlineAppointmentService.getBranchStatus(centreId),
    enabled: Boolean(centreId),
    staleTime: 60 * 1000,
  });

  const allItems: OnlineAppointmentListItem[] = useMemo(
    () => (listQuery.data?.appointments ?? []).map(toOnlineAppointmentListItem),
    [listQuery.data],
  );

  const items = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return allItems;
    return allItems.filter((item) =>
      [item.plateNumber, item.customerName, item.bookingId, item.vehicle]
        .join(' ')
        .toLowerCase()
        .includes(term),
    );
  }, [allItems, search]);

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
    selectedCentreLabel: selectedCentre?.name ?? 'Select centre',
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    today,
    /** Both ends in one update, so the query key changes once per selection. */
    setDateRange: (nextFrom: string, nextTo: string) => {
      setDateFrom(nextFrom);
      setDateTo(nextTo);
    },
    dayCount: days.length,
    maxRangeDays: MAX_RANGE_DAYS,
    search,
    setSearch,
    items,
    total: allItems.length,
    branchCode: listQuery.data?.branch_code ?? null,
    branchStatus: branchStatusQuery.data ?? null,
    isUnlinked,
    isLoading: listQuery.isLoading,
    isFetching: listQuery.isFetching,
    error,
    refetch: listQuery.refetch,
  };
}
