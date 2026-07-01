import axiosInstance from '@/lib/axios';
import { ENDPOINTS } from '@/constants/endpoints';
import { unwrapData, unwrapPaginated } from '@/lib/apiResponse';
import type { ApiEnvelope, PaginatedResult } from '@/types/api.types';
import type {
  ApiAppointment,
  AppointmentListParams,
  CreateAppointmentPayload,
  PlateLookupResult,
  UpdateAppointmentPayload,
} from '@/types/appointment.interface';
import type { ApiJob } from '@/types/job.interface';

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

  plateLookup: async (plate: string): Promise<PlateLookupResult | null> => {
    const response = await axiosInstance.get<ApiEnvelope<PlateLookupResult | null>>(
      ENDPOINTS.APPOINTMENTS.PLATE_LOOKUP,
      { params: { plate } },
    );
    return unwrapData(response);
  },

  convertToJob: async (appointmentId: string): Promise<ApiJob> => {
    const response = await axiosInstance.post<ApiEnvelope<ApiJob>>(
      ENDPOINTS.JOBS.FROM_APPOINTMENT(appointmentId),
    );
    return unwrapData(response);
  },

  delete: async (id: string): Promise<void> => {
    await axiosInstance.delete(ENDPOINTS.APPOINTMENTS.BY_ID(id));
  },
};
