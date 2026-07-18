import axiosInstance from '@/lib/axios';
import { ENDPOINTS } from '@/constants/endpoints';
import { unwrapData } from '@/lib/apiResponse';
import type { ApiEnvelope } from '@/types/api.types';
import type { DashboardOverview } from '@/types/dashboard.interface';

export type { DashboardOverview };

// Short fail-fast timeout — this endpoint doesn't exist on the backend yet
// (404) and its result is non-critical (dashboard falls back to placeholder
// stats), so a slow/hanging response shouldn't hold up the dashboard load.
// Once the backend ships the real endpoint this starts working automatically.
const STATS_TIMEOUT_MS = 3000;

// Short fail-fast timeout — this endpoint doesn't exist on the backend yet
// (404) and its result is non-critical (dashboard falls back to placeholder
// stats), so a slow/hanging response shouldn't hold up the dashboard load.
// Once the backend ships the real endpoint this starts working automatically.
const STATS_TIMEOUT_MS = 3000;

export const dashboardService = {
  getStats: async (): Promise<DashboardStats> => {
    const response = await axiosInstance.get<ApiEnvelope<DashboardStats>>(
      ENDPOINTS.DASHBOARD.STATS,
      { timeout: STATS_TIMEOUT_MS },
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
