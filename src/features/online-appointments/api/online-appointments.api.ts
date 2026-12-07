import axiosInstance from '@/lib/axios';
import { ENDPOINTS } from '@/constants/endpoints';
import { unwrapData } from '@/lib/apiResponse';
import type { ApiEnvelope } from '@/types/api.types';
import type {
  ApiBranchOption,
  ApiBranchStatus,
  ApiBranchVerification,
  ApiOnlineAppointmentList,
  ApiOnlineBooking,
  ApiProviderEvent,
  LinkBranchPayload,
} from '../types';

export const onlineAppointmentService = {
  /**
   * One centre's bookings for a day. Not paginated — the provider returns a
   * single branch-day, which is a working day's worth of rows.
   */
  /**
   * One centre's bookings over a date range. Served from the backend's local
   * mirror, so a range of any length is a single request — the provider itself
   * has no range endpoint and would cost one call per day.
   */
  getByCentre: async (
    centreId: string,
    params: {
      date_from?: string;
      date_to?: string;
      search?: string;
      page?: number;
      limit?: number;
      sortBy?: string;
      sortOrder?: 'ASC' | 'DESC';
    } = {},
  ): Promise<ApiOnlineAppointmentList> => {
    const response = await axiosInstance.get<
      ApiEnvelope<ApiOnlineAppointmentList>
    >(ENDPOINTS.ONLINE_APPOINTMENTS.BY_CENTRE(centreId), { params });
    return unwrapData(response);
  },

  /** Pulls the provider now, then the caller re-reads the mirror. */
  refresh: async (centreId: string): Promise<void> => {
    await axiosInstance.post(
      ENDPOINTS.ONLINE_APPOINTMENTS.REFRESH(centreId),
      {},
    );
  },

  /** Booking numbers are globally unique, so no centre is needed here. */
  getByBookingId: async (bookingId: string): Promise<ApiOnlineBooking> => {
    const response = await axiosInstance.get<ApiEnvelope<ApiOnlineBooking>>(
      ENDPOINTS.ONLINE_APPOINTMENTS.BY_BOOKING_ID(bookingId),
    );
    return unwrapData(response);
  },

  /**
   * Events pushed to the provider for one booking, newest first. An empty
   * array is the normal answer for a booking whose vehicle has not arrived.
   */
  getEvents: async (bookingId: string): Promise<ApiProviderEvent[]> => {
    const response = await axiosInstance.get<ApiEnvelope<ApiProviderEvent[]>>(
      ENDPOINTS.ONLINE_APPOINTMENTS.EVENTS(bookingId),
    );
    return unwrapData(response) ?? [];
  },

  /**
   * The lane lookup. Resolves to null when the plate has no live booking —
   * the normal answer for a walk-in, not an error.
   */
  getByPlate: async (
    centreId: string,
    plateNumber: string,
    plateType = 'PRIVATE',
    date?: string,
  ): Promise<ApiOnlineBooking | null> => {
    const response = await axiosInstance.get<
      ApiEnvelope<ApiOnlineBooking | null>
    >(ENDPOINTS.ONLINE_APPOINTMENTS.BY_PLATE(centreId, plateNumber), {
      params: { plate_type: plateType, ...(date ? { date } : {}) },
    });
    return unwrapData(response);
  },

  /**
   * Live branch directory for the picker. Unavailable branches are returned
   * annotated (already taken, or a live queue) rather than filtered out.
   */
  listBranches: async (centreId?: string): Promise<ApiBranchOption[]> => {
    const response = await axiosInstance.get<ApiEnvelope<ApiBranchOption[]>>(
      ENDPOINTS.CENTRES.BRANCHES,
      { params: centreId ? { centreId } : undefined },
    );
    return unwrapData(response);
  },

  unlinkBranch: async (centreId: string): Promise<void> => {
    await axiosInstance.delete(ENDPOINTS.CENTRES.LINK_BRANCH(centreId));
  },

  /** Link state for a centre, plus any drift against the provider. */
  getBranchStatus: async (centreId: string): Promise<ApiBranchStatus> => {
    const response = await axiosInstance.get<ApiEnvelope<ApiBranchStatus>>(
      ENDPOINTS.CENTRES.BRANCH_STATUS(centreId),
    );
    return unwrapData(response);
  },

  /** Read-only preview of a branch and its lane mapping. Persists nothing. */
  verifyBranch: async (
    centreId: string,
    payload: LinkBranchPayload,
  ): Promise<ApiBranchVerification> => {
    const response = await axiosInstance.post<
      ApiEnvelope<ApiBranchVerification>
    >(ENDPOINTS.CENTRES.VERIFY_BRANCH(centreId), payload);
    return unwrapData(response);
  },

  linkBranch: async (
    centreId: string,
    payload: LinkBranchPayload,
  ): Promise<ApiBranchVerification> => {
    const response = await axiosInstance.post<
      ApiEnvelope<ApiBranchVerification>
    >(ENDPOINTS.CENTRES.LINK_BRANCH(centreId), payload);
    return unwrapData(response);
  },
};
