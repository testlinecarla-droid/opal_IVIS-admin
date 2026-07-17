import { useQuery } from '@tanstack/react-query';
import { dashboardService } from '@/features/dashboard/api/dashboard.api';
import { queryKeys } from '@/lib/queryKeys';
import type { DashboardOverview } from '@/types/dashboard.interface';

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

function toStatCards(overview: DashboardOverview): DashboardStatCard[] {
  const entries: Array<{
    title: string;
    metric: DashboardOverview['kpis'][keyof DashboardOverview['kpis']];
  }> = [
    { title: 'Vehicles Today', metric: overview.kpis.vehicles_today },
    { title: 'Pass', metric: overview.kpis.pass },
    { title: 'Fail', metric: overview.kpis.fail },
    { title: 'In-Progress', metric: overview.kpis.in_progress },
  ];

  return entries.map(({ title, metric }) => {
    const { trend, showTrendIcon } = formatTrend(metric.change_percent);
    return {
      title,
      value: String(metric.today),
      subText: `yesterday-${metric.yesterday}`,
      trend,
      showTrendIcon,
    };
  });
}

export function useDashboard(centreId: string | null) {
  const overviewQuery = useQuery({
    queryKey: queryKeys.dashboard.overview(centreId ?? ''),
    queryFn: () => dashboardService.getOverview(centreId!),
    enabled: Boolean(centreId),
    staleTime: 0,
  });

  const overview = overviewQuery.data;

  return {
    stats: overview ? toStatCards(overview) : [],
    lines: overview?.lines ?? [],
    cameras: overview?.cameras ?? { active: 0, total: 0 },
    isLoading: overviewQuery.isLoading || overviewQuery.isFetching,
    isError: overviewQuery.isError,
    refetch: () => overviewQuery.refetch(),
  };
}
