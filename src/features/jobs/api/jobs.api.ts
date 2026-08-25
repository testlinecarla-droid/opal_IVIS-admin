import axiosInstance from '@/lib/axios';
import { ENDPOINTS } from '@/constants/endpoints';
import { unwrapData, unwrapPaginated } from '@/lib/apiResponse';
import type { ApiEnvelope, PaginatedResult } from '@/types/api.types';
import type {
  ApiJob,
  ApiJobProviderEvent,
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

  /**
   * Maps this job onto a Charges-master row — the operator's pricing choice
   * when the vehicle's own type is not configured at the centre. Pass null to
   * clear it. The response carries the re-resolved pricing.
   */
  setCharge: async (id: string, chargeId: string | null): Promise<ApiJob> => {
    const response = await axiosInstance.patch<ApiEnvelope<ApiJob>>(
      ENDPOINTS.JOBS.CHARGE(id),
      { charge_id: chargeId },
    );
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

  /** Provider state for a page of jobs. Jobs with nothing queued are absent. */
  getProviderEvents: async (
    jobIds: string[],
  ): Promise<ApiJobProviderEvent[]> => {
    if (!jobIds.length) return [];
    const response = await axiosInstance.get<ApiEnvelope<ApiJobProviderEvent[]>>(
      ENDPOINTS.JOBS.PROVIDER_EVENTS,
      { params: { jobIds: jobIds.join(',') } },
    );
    return unwrapData(response);
  },

  /** null when nothing was ever queued for the provider — see ApiJobProviderEvent. */
  getProviderEvent: async (id: string): Promise<ApiJobProviderEvent | null> => {
    const response = await axiosInstance.get<ApiEnvelope<ApiJobProviderEvent | null>>(
      ENDPOINTS.JOBS.PROVIDER_EVENT(id),
    );
    return unwrapData(response);
  },

  retryProviderEvent: async (id: string): Promise<ApiJobProviderEvent> => {
    const response = await axiosInstance.post<ApiEnvelope<ApiJobProviderEvent>>(
      ENDPOINTS.JOBS.PROVIDER_EVENT_RETRY(id),
    );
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
