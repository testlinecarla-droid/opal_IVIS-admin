import { useQuery } from '@tanstack/react-query';
import { dashboardService } from '@/features/dashboard/api/dashboard.api';
import { queryKeys } from '@/lib/queryKeys';
import type { DashboardKpiMetric, DashboardInProgressJob } from '@/types/dashboard.interface';

export interface DashboardStatCard {
  title: string;
  value: string;
  subText: string;
  trend: string;
  trendDirection: 'up' | 'down';
  yesterday: number;
}

// Always derived from today/yesterday directly (not the backend's
// change_percent, which comes back null when yesterday is 0) so the trend
// row — arrow + "Yesterday" — is always shown, never silently blank.
function formatTrend(
  today: number,
  yesterday: number,
  changePercent: number | null,
): { trend: string; trendDirection: 'up' | 'down' } {
  const trendDirection: 'up' | 'down' = today >= yesterday ? 'up' : 'down';
  if (changePercent !== null) {
    const sign = changePercent > 0 ? '+' : '';
    return { trend: `${sign}${changePercent}%`, trendDirection };
  }
  const diff = today - yesterday;
  const sign = diff > 0 ? '+' : diff < 0 ? '-' : '';
  return { trend: `${sign}${Math.abs(diff)}`, trendDirection };
}

function toStatCard(title: string, metric: DashboardKpiMetric): DashboardStatCard {
  const { trend, trendDirection } = formatTrend(
    metric.today,
    metric.yesterday,
    metric.change_percent,
  );
  return {
    title,
    value: String(metric.today),
    subText: `yesterday-${metric.yesterday}`,
    trend,
    trendDirection,
    yesterday: metric.yesterday,
  };
}

const STAT_TITLES = ['Vehicles Today', 'Pass', 'Fail', 'In-Progress'] as const;

// Cards render immediately at 0 rather than waiting on the API — AnimatedNumber
// then counts up from 0 to the real value the moment the response lands.
const PLACEHOLDER_STATS: DashboardStatCard[] = STAT_TITLES.map((title) => ({
  title,
  value: '0',
  subText: '',
  trend: '0',
  trendDirection: 'up' as const,
  yesterday: 0,
}));

export function useDashboard(centreId: string | null) {
  const overviewQuery = useQuery({
    queryKey: queryKeys.dashboard.overview(centreId ?? ''),
    queryFn: () => dashboardService.getOverview(centreId as string),
    enabled: Boolean(centreId),
    staleTime: 60_000,
  });

  const overview = overviewQuery.data;

  const stats: DashboardStatCard[] = overview
    ? [
        toStatCard('Vehicles Today', overview.kpis.vehicles_today),
        toStatCard('Pass', overview.kpis.pass),
        toStatCard('Fail', overview.kpis.fail),
        toStatCard('In-Progress', overview.kpis.in_progress),
      ]
    : PLACEHOLDER_STATS;

  const inProgressJobs: DashboardInProgressJob[] = overview?.in_progress_jobs ?? [];

  return {
    stats,
    lines: overview?.lines ?? [],
    cameras: overview?.cameras ?? { active: 0, total: 0 },
    inProgressJobs,
    systemHealth: overview?.system_health ?? null,
    isLoading: overviewQuery.isLoading,
    refetch: () => overviewQuery.refetch(),
  };
}
