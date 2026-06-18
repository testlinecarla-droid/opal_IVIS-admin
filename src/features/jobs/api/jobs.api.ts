import axiosInstance from '@/lib/axios';
import { ENDPOINTS } from '@/constants/endpoints';
import { unwrapData, unwrapPaginated } from '@/lib/apiResponse';
import type { ApiEnvelope, PaginatedResult } from '@/types/api.types';
import type {
  ApiJob,
  CreateWalkInJobPayload,
  JobListParams,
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

  create: async (data: CreateWalkInJobPayload): Promise<ApiJob> => {
    const response = await axiosInstance.post<ApiEnvelope<ApiJob>>(ENDPOINTS.JOBS.BASE, data);
    return unwrapData(response);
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

  uploadImages: async (jobId: string, files: File[]): Promise<void> => {
    if (!files.length) return;

    const formData = new FormData();
    files.forEach((file) => {
      formData.append('images', file, file.name);
    });

    await axiosInstance.post(ENDPOINTS.JOBS.IMAGES(jobId), formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};
