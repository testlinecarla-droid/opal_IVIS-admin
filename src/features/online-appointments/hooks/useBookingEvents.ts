'use client';

import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { onlineAppointmentService } from '../api/online-appointments.api';
import type { ApiProviderEvent } from '../types';

/**
 * Events IVIS has pushed to the provider for one booking, newest first.
 *
 * Only fetched while a booking is actually open — the drawer mounts this per
 * selection, and a list of fifty bookings must not fan out into fifty event
 * requests on render.
 *
 * Kept deliberately short-lived: an event moves from Pending to Accepted to
 * Processed within a couple of minutes of a submit, and this panel is where an
 * operator watches that happen. A long stale window would show them a settled
 * "Pending" and invite a pointless second push.
 */
export function useBookingEvents(bookingId: string | null) {
  const query = useQuery({
    queryKey: queryKeys.onlineAppointments.events(bookingId ?? ''),
    queryFn: () => onlineAppointmentService.getEvents(bookingId!),
    enabled: Boolean(bookingId),
    staleTime: 15 * 1000,
  });

  const events: ApiProviderEvent[] = query.data ?? [];

  return {
    events,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}
