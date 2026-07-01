import axiosInstance from '@/lib/axios';
import { ENDPOINTS } from '@/constants/endpoints';
import { unwrapPaginated } from '@/lib/apiResponse';
import type { ApiEnvelope, PaginatedResult } from '@/types/api.types';
import type {
  ApiAppointment,
  AppointmentListParams,
} from '@/types/appointment.interface';

export const appointmentService = {
  getAll: async (params?: AppointmentListParams): Promise<PaginatedResult<ApiAppointment>> => {
    const response = await axiosInstance.get<ApiEnvelope<ApiAppointment[]>>(
      ENDPOINTS.APPOINTMENTS.BASE,
      { params },
    );
    return unwrapPaginated(response);
  },

  delete: async (id: string): Promise<void> => {
    await axiosInstance.delete(ENDPOINTS.APPOINTMENTS.BY_ID(id));
  },
};
