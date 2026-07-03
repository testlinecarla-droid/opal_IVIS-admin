import axiosInstance from '@/lib/axios';
import { ENDPOINTS } from '@/constants/endpoints';
import { unwrapData } from '@/lib/apiResponse';
import type { ApiEnvelope } from '@/types/api.types';
import type { ApiConfiguration, UpsertConfigurationPayload } from '@/features/configuration/types';

export const configurationService = {
  getByCentre: async (centreId: string): Promise<ApiConfiguration> => {
    const response = await axiosInstance.get<ApiEnvelope<ApiConfiguration>>(
      ENDPOINTS.CONFIGURATION.BY_CENTRE(centreId),
    );
    return unwrapData(response);
  },

  upsert: async (payload: UpsertConfigurationPayload): Promise<ApiConfiguration> => {
    const response = await axiosInstance.put<ApiEnvelope<ApiConfiguration>>(
      ENDPOINTS.CONFIGURATION.BASE,
      payload,
    );
    return unwrapData(response);
  },
};
