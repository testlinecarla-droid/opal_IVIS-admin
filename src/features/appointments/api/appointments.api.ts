import axiosInstance from '@/lib/axios';
import { ENDPOINTS } from '@/constants/endpoints';
import { unwrapData, unwrapPaginated } from '@/lib/apiResponse';
import type { ApiEnvelope, PaginatedResult } from '@/types/api.types';
import type {
  ApiAppointment,
  AppointmentListParams,
  CreateAppointmentPayload,
  PlateEligibility,
  PlateLookupResult,
  UpdateAppointmentPayload,
} from '@/types/appointment.interface';
import type { ApiJob } from '@/types/job.interface';
import type { ApiLineUser } from '@/features/appointments/types';

export const appointmentService = {
  getAll: async (params?: AppointmentListParams): Promise<PaginatedResult<ApiAppointment>> => {
    const response = await axiosInstance.get<ApiEnvelope<ApiAppointment[]>>(
      ENDPOINTS.APPOINTMENTS.BASE,
      { params },
    );
    return unwrapPaginated(response);
  },

  create: async (payload: CreateAppointmentPayload): Promise<ApiAppointment> => {
    const response = await axiosInstance.post<ApiEnvelope<ApiAppointment>>(
      ENDPOINTS.APPOINTMENTS.BASE,
      payload,
    );
    return unwrapData(response);
  },

  update: async (id: string, payload: UpdateAppointmentPayload): Promise<ApiAppointment> => {
    const response = await axiosInstance.patch<ApiEnvelope<ApiAppointment>>(
      ENDPOINTS.APPOINTMENTS.BY_ID(id),
      payload,
    );
    return unwrapData(response);
  },

  /**
   * Cancels an appointment that has not yet become a job. The API refuses a
   * converted one, so the caller must surface the error rather than assume it
   * worked.
   */
  cancel: async (id: string, reason?: string): Promise<ApiAppointment> => {
    const response = await axiosInstance.post<ApiEnvelope<ApiAppointment>>(
      ENDPOINTS.APPOINTMENTS.CANCEL(id),
      { reason },
    );
    return unwrapData(response);
  },

  plateEligibility: async (plate: string): Promise<PlateEligibility | null> => {
    const response = await axiosInstance.get<ApiEnvelope<PlateEligibility | null>>(
      ENDPOINTS.APPOINTMENTS.PLATE_ELIGIBILITY,
      { params: { plate } },
    );
    return unwrapData(response);
  },

  plateLookup: async (plate: string): Promise<PlateLookupResult | null> => {
    const response = await axiosInstance.get<ApiEnvelope<PlateLookupResult | null>>(
      ENDPOINTS.APPOINTMENTS.PLATE_LOOKUP,
      { params: { plate } },
    );
    return unwrapData(response);
  },

  /** Both fields are required: a job runs on a line and belongs to someone. */
  convertToJob: async (
    appointmentId: string,
    assignment: { line_id: string; assigned_user_id: string; rop_required?: boolean },
  ): Promise<ApiJob> => {
    const response = await axiosInstance.post<ApiEnvelope<ApiJob>>(
      ENDPOINTS.JOBS.FROM_APPOINTMENT(appointmentId),
      assignment,
    );
    return unwrapData(response);
  },

  /** Users assignable to a line, for the convert flow's assignee picker. */
  getLineUsers: async (lineId: string): Promise<ApiLineUser[]> => {
    const response = await axiosInstance.get<ApiEnvelope<ApiLineUser[]>>(
      ENDPOINTS.LINES.USERS(lineId),
    );
    return unwrapData(response);
  },

  delete: async (id: string): Promise<void> => {
    await axiosInstance.delete(ENDPOINTS.APPOINTMENTS.BY_ID(id));
  },
};
