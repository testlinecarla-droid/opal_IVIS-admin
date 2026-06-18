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

const FALLBACK_STATS: DashboardStatCard[] = [
  { title: 'Vehicles Today', value: '184', subText: 'yesterday-130', trend: '+12%', showTrendIcon: true },
  { title: 'Pass', value: '184', subText: 'yesterday-130', trend: '+12%', showTrendIcon: true },
  { title: 'Fail', value: '184', subText: 'yesterday-130', trend: '+12%', showTrendIcon: true },
  { title: 'In-Progress', value: '184', subText: 'yesterday-130', trend: '+12%', showTrendIcon: true },
];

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

  return {
    stats: statsQuery.data ?? FALLBACK_STATS,
    isLoading: statsQuery.isLoading,
    refetch: () => statsQuery.refetch(),
  };
}
