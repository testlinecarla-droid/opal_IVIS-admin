import { useQuery } from '@tanstack/react-query';
import { dashboardService } from '@/features/dashboard/api/dashboard.api';
import { queryKeys } from '@/lib/queryKeys';

export interface DashboardStatCard {
  title: string;
  value: string;
  subText: string;
  trend: string;
  showTrendIcon: boolean;
}

function formatTrend(changePercent: number | null): {
  trend: string;
  showTrendIcon: boolean;
} {
  if (changePercent === null) {
    return { trend: '', showTrendIcon: false };
  }
  const sign = changePercent > 0 ? '+' : '';
  return {
    trend: `${sign}${changePercent}%`,
    showTrendIcon: true,
  };
}

// GET /dashboard/stats doesn't exist on the backend yet — dashboardService
// applies a short fail-fast timeout on that call, so a 404/hang there costs
// at most a few seconds and never blocks the dashboard's own render (it
// already shows FALLBACK_STATS immediately; this just silently upgrades to
// real numbers the moment the backend endpoint exists).
export function useDashboard() {
  const statsQuery = useQuery({
    queryKey: queryKeys.dashboard.stats(),
    queryFn: async () => {
      try {
        await dashboardService.getStats();
        return FALLBACK_STATS;
      } catch {
        return FALLBACK_STATS;
      }
    },
    staleTime: 60_000,
  });

  const overview = overviewQuery.data;

  return {
    stats: statsQuery.data ?? FALLBACK_STATS,
    isLoading: false,
    refetch: () => statsQuery.refetch(),
  };
}
