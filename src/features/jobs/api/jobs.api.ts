import axiosInstance from '@/lib/axios';
import { ENDPOINTS } from '@/constants/endpoints';
import { unwrapData, unwrapPaginated } from '@/lib/apiResponse';
import type { ApiEnvelope, PaginatedResult } from '@/types/api.types';
import type {
  ApiJob,
  ApiJobImage,
  JobListParams,
  JobPricing,
  UpdateJobPayload,
} from '@/types/job.interface';

export const jobService = {
  getAll: async (params?: JobListParams): Promise<PaginatedResult<ApiJob>> => {
    const response = await axiosInstance.get<ApiEnvelope<ApiJob[]>>(ENDPOINTS.JOBS.BASE, {
      params,
    });
    return unwrapPaginated(response);
  },

  getById: async (id: string): Promise<ApiJob> => {
    const response = await axiosInstance.get<ApiEnvelope<ApiJob>>(ENDPOINTS.JOBS.BY_ID(id));
    return unwrapData(response);
  },

  createFromAppointment: async (appointmentId: string): Promise<ApiJob> => {
    const response = await axiosInstance.post<ApiEnvelope<ApiJob>>(
      ENDPOINTS.JOBS.FROM_APPOINTMENT(appointmentId),
    );
    return unwrapData(response);
  },

  getPricing: async (id: string): Promise<JobPricing> => {
    const response = await axiosInstance.get<ApiEnvelope<JobPricing>>(ENDPOINTS.JOBS.PRICING(id));
    return unwrapData(response);
  },

  start: async (id: string): Promise<ApiJob> => {
    const response = await axiosInstance.post<ApiEnvelope<ApiJob>>(ENDPOINTS.JOBS.START(id));
    return unwrapData(response);
  },

  submit: async (id: string): Promise<ApiJob> => {
    const response = await axiosInstance.post<ApiEnvelope<ApiJob>>(ENDPOINTS.JOBS.SUBMIT(id));
    return unwrapData(response);
  },

  redo: async (id: string): Promise<ApiJob> => {
    const response = await axiosInstance.post<ApiEnvelope<ApiJob>>(ENDPOINTS.JOBS.REDO(id));
    return unwrapData(response);
  },

  getInFile: async (id: string): Promise<string> => {
    const response = await axiosInstance.get<ApiEnvelope<string>>(ENDPOINTS.JOBS.IN_FILE(id));
    return unwrapData(response);
  },

  getOutFile: async (id: string): Promise<string> => {
    const response = await axiosInstance.get<ApiEnvelope<string>>(ENDPOINTS.JOBS.OUT_FILE(id));
    return unwrapData(response);
  },

  uploadImage: async (
    id: string,
    file: File,
    source: 'UPLOAD' | 'CAPTURE',
  ): Promise<ApiJobImage> => {
    const formData = new FormData();
    formData.append('image', file, file.name);
    formData.append('source', source);
    const response = await axiosInstance.post<ApiEnvelope<ApiJobImage>>(
      ENDPOINTS.JOBS.IMAGES(id),
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return unwrapData(response);
  },

  deleteImage: async (id: string, imageId: string): Promise<void> => {
    await axiosInstance.delete(ENDPOINTS.JOBS.IMAGE_BY_ID(id, imageId));
  },

  update: async (id: string, data: UpdateJobPayload): Promise<ApiJob> => {
    const response = await axiosInstance.patch<ApiEnvelope<ApiJob>>(
      ENDPOINTS.JOBS.BY_ID(id),
      data,
    );
    return unwrapData(response);
  },

  delete: async (id: string): Promise<void> => {
    await axiosInstance.delete(ENDPOINTS.JOBS.BY_ID(id));
  },
};
