import { useCallback, useEffect, useState } from 'react';
import { appointmentService } from '@/features/appointments/api/appointments.api';
import { getApiErrorMessage, getLoadApiErrorMessage } from '@/lib/apiResponse';
import { useDebounce } from '@/hooks/useDebounce';
import type {
  CreateAppointmentPayload,
  UpdateAppointmentPayload,
} from '@/types/appointment.interface';
import type { ApiAppointment } from '@/types/appointment.interface';
import { toAppointmentCalendarItem, toAppointmentListRow } from '../mappers';
import type { AppointmentCalendarItem, AppointmentListRow } from '../types';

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

  const createAppointment = async (
    payload: CreateAppointmentPayload,
  ): Promise<{ data: ApiAppointment | null; error: unknown }> => {
    setIsSubmitting(true);
    setError(null);
    try {
      const created = await appointmentService.create(payload);
      await fetchList();
      return { data: created, error: null };
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create appointment'));
      return { data: null, error: err };
    } finally {
      setIsSubmitting(false);
    }
  };

  const getById = async (id: string): Promise<ApiAppointment | null> => {
    try {
      return await appointmentService.getById(id);
    } catch (err) {
      setError(getLoadApiErrorMessage(err, 'Failed to load appointment'));
      return null;
    }
  };

  const updateAppointment = async (id: string, payload: UpdateAppointmentPayload) => {
    setIsSubmitting(true);
    try {
      const updated = await appointmentService.update(id, payload);
      await fetchList();
      return updated;
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update appointment'));
      return null;
    } finally {
      setIsSubmitting(false);
    }
  };

  const deleteAppointment = async (id: string) => {
    setIsSubmitting(true);
    try {
      await appointmentService.delete(id);
      await fetchList();
      return true;
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete appointment'));
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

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
    createAppointment,
    getById,
    updateAppointment,
    deleteAppointment,
  };
}
