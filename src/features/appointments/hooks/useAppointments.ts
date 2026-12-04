import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { appointmentService } from '@/features/appointments/api/appointments.api';
import { getApiErrorMessage, getLoadApiErrorMessage } from '@/lib/apiResponse';
import { useDebounce } from '@/hooks/useDebounce';
import { useRefetchOnFocus, usePollWhileVisible } from '@/hooks/useRefetchOnFocus';
import { toAppointmentCalendarItem, toAppointmentListRow } from '../mappers';
import type { AppointmentCalendarItem, AppointmentListRow } from '../types';
import type {
  CreateAppointmentPayload,
  UpdateAppointmentPayload,
} from '@/types/appointment.interface';

const PAGE_SIZE = 50;

export function useAppointments(bookingType?: 'Walk-in' | 'Online') {
  const [calendarItems, setCalendarItems] = useState<AppointmentCalendarItem[]>([]);
  const [listRows, setListRows] = useState<AppointmentListRow[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const debouncedSearch = useDebounce(searchQuery, 300);

  /**
   * `silent` skips the loading state, for refreshes the operator did not ask
   * for — the visibility poll and the tab-focus refetch. Flipping isLoading on
   * those blanks the table and replays its skeleton every few seconds, which
   * reads as the page breaking rather than as data arriving. An explicit action
   * (search, paging, a mutation) still shows the spinner, because there the
   * operator is waiting on a result.
   */
  const fetchList = useCallback(async (options?: { silent?: boolean }) => {
    if (!options?.silent) setIsLoading(true);
    setError(null);
    try {
      const filters = bookingType
        ? JSON.stringify([
            {
              type: 'filter',
              filterType: 'PrimitiveField',
              field: 'booking_type',
              operator: 'EQUALS',
              value: bookingType,
            },
          ])
        : undefined;
      const result = await appointmentService.getAll({
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch.trim() || undefined,
        sortBy: 'appointment_at',
        sortOrder: 'DESC',
        filters,
      });
      setCalendarItems(result.data.map(toAppointmentCalendarItem));
      setListRows(result.data.map((row, i) => toAppointmentListRow(row, i)));
      setTotalPages(Math.max(1, result.meta.totalPages));
    } catch (err) {
      // A failed background refresh keeps the rows already on screen: the
      // operator is mid-task, and emptying the queue under them because one
      // poll timed out is worse than showing data a few seconds old.
      setError(getLoadApiErrorMessage(err, 'Failed to load appointments'));
      if (!options?.silent) {
        setCalendarItems([]);
        setListRows([]);
      }
    } finally {
      if (!options?.silent) setIsLoading(false);
    }
  }, [page, debouncedSearch, bookingType]);

  const refreshQuietly = useCallback(
    () => fetchList({ silent: true }),
    [fetchList],
  );

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  // Coming back to the tab re-reads the list — see useRefetchOnFocus.
  useRefetchOnFocus(refreshQuietly);

  // A queued appointment becomes convertible on its own, seconds after the car
  // is read at the lane: capture -> ROP fetch -> "Ready to Convert". An
  // operator watching the queue for that should not have to refresh to see it.
  usePollWhileVisible(refreshQuietly, 15_000);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, bookingType]);

  const deleteAppointment = async (id: string) => {
    setIsSubmitting(true);
    try {
      await appointmentService.delete(id);
      await fetchList();
      return true;
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to delete appointment');
      setError(msg);
      toast.error(msg);
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * `refresh: false` leaves the list alone.
   *
   * A walk-in that is about to be converted would otherwise appear in the queue
   * as "Ready to Convert" for the moment between the two calls — a state it is
   * only ever in because of the order we do the work in, not because anything
   * is waiting.
   */
  const createAppointment = async (
    payload: CreateAppointmentPayload,
    options?: { refresh?: boolean },
  ) => {
    setIsSubmitting(true);
    setError(null);
    try {
      // The created row is returned, not just a flag: a lane-first walk-in is
      // converted straight after this and needs the appointment's id.
      const created = await appointmentService.create(payload);
      if (options?.refresh !== false) await fetchList();
      return created;
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to create appointment');
      setError(msg);
      toast.error(msg);
      return null;
    } finally {
      setIsSubmitting(false);
    }
  };

  const updateCustomer = async (
    id: string,
    payload: UpdateAppointmentPayload,
  ): Promise<{ ok: boolean; error?: string }> => {
    setIsSubmitting(true);
    setError(null);
    try {
      await appointmentService.update(id, payload);
      await fetchList();
      return { ok: true };
    } catch (err) {
      const message = getApiErrorMessage(err, 'Failed to update customer details');
      setError(message);
      toast.error(message);
      return { ok: false, error: message };
    } finally {
      setIsSubmitting(false);
    }
  };

  const convertToJob = async (
    appointmentId: string,
    assignment: { line_id: string; assigned_user_id: string; rop_required?: boolean },
  ) => {
    setIsSubmitting(true);
    setError(null);
    try {
      const job = await appointmentService.convertToJob(
        appointmentId,
        assignment,
      );
      await fetchList();
      return job;
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to convert appointment to a job');
      setError(msg);
      toast.error(msg);
      return null;
    } finally {
      setIsSubmitting(false);
    }
  };

  const plateLookup = (plate: string) => appointmentService.plateLookup(plate);
  const plateEligibility = (plate: string) =>
    appointmentService.plateEligibility(plate);

  return {
    calendarItems,
    listRows,
    searchQuery,
    setSearchQuery,
    page,
    setPage,
    totalPages,
    pageSize: PAGE_SIZE,
    isLoading,
    error,
    isSubmitting,
    fetchList,
    deleteAppointment,
    createAppointment,
    updateCustomer,
    convertToJob,
    plateLookup,
    plateEligibility,
  };
}
