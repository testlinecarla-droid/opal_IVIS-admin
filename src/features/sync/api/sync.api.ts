import axiosInstance from '@/lib/axios';
import { ENDPOINTS } from '@/constants/endpoints';
import { unwrapData } from '@/lib/apiResponse';
import type { ApiEnvelope } from '@/types/api.types';
import type { ApiSyncStatus, ApiSyncTriggerResult } from '@/features/sync/types';

export const syncService = {
  trigger: async (): Promise<ApiSyncTriggerResult> => {
    const response = await axiosInstance.post<ApiEnvelope<ApiSyncTriggerResult>>(
      ENDPOINTS.SYNC.TRIGGER,
    );
    return unwrapData(response);
  },

  getStatus: async (): Promise<ApiSyncStatus> => {
    const response = await axiosInstance.get<ApiEnvelope<ApiSyncStatus>>(
      ENDPOINTS.SYNC.STATUS,
    );
    return unwrapData(response);
  },
};
