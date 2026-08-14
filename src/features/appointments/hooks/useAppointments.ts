import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { appointmentService } from '@/features/appointments/api/appointments.api';
import { getApiErrorMessage, getLoadApiErrorMessage } from '@/lib/apiResponse';
import { useDebounce } from '@/hooks/useDebounce';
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

  const fetchList = useCallback(async () => {
    setIsLoading(true);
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
      setError(getLoadApiErrorMessage(err, 'Failed to load appointments'));
      setCalendarItems([]);
      setListRows([]);
    } finally {
      setIsLoading(false);
    }
  }, [page, debouncedSearch, bookingType]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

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

  const createAppointment = async (payload: CreateAppointmentPayload) => {
    setIsSubmitting(true);
    setError(null);
    try {
      await appointmentService.create(payload);
      await fetchList();
      return true;
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to create appointment');
      setError(msg);
      toast.error(msg);
      return false;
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
    assignment: { line_id: string; assigned_user_id: string },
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
  };
}
