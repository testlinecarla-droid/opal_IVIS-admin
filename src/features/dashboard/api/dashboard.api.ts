import axiosInstance from '@/lib/axios';
import { ENDPOINTS } from '@/constants/endpoints';
import { unwrapData } from '@/lib/apiResponse';
import type { ApiEnvelope } from '@/types/api.types';
import type { DashboardOverview } from '@/types/dashboard.interface';

export type { DashboardOverview };

export const dashboardService = {
  getOverview: async (centreId: string): Promise<DashboardOverview> => {
    const response = await axiosInstance.get<ApiEnvelope<DashboardOverview>>(
      ENDPOINTS.DASHBOARD.OVERVIEW,
      { params: { centre_id: centreId } },
    );
    return unwrapData(response);
  },
};
