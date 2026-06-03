import axiosInstance from '../axios.instance';
import { ENDPOINTS } from '../endpoints';
import { unwrapData } from '../apiResponse';
import type { ApiEnvelope } from '../../types/api.types';
import type { DashboardStats, RevenueData } from '../../interfaces/dashboard.interface';

export type { DashboardStats, RevenueData };

export const dashboardService = {
  getStats: async (): Promise<DashboardStats> => {
    const response = await axiosInstance.get<ApiEnvelope<DashboardStats>>(
      ENDPOINTS.DASHBOARD.STATS,
    );
    return unwrapData(response);
  },

  getRevenue: async (params?: { year?: number }): Promise<RevenueData[]> => {
    const response = await axiosInstance.get<ApiEnvelope<RevenueData[]>>(
      ENDPOINTS.DASHBOARD.REVENUE,
      { params },
    );
    return unwrapData(response);
  },
};
