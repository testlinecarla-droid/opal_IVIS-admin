import { useCallback, useEffect, useState } from 'react';
import { dashboardService } from '../../../api/services/dashboard.service';
import type { DashboardStats } from '../../../interfaces/dashboard.interface';

export interface DashboardStatCard {
  title: string;
  value: string;
  subText: string;
  trend: string;
  showTrendIcon: boolean;
}

const FALLBACK_STATS: DashboardStatCard[] = [
  { title: 'Vehicles Today', value: '184', subText: 'yesterday-130', trend: '+12%', showTrendIcon: true },
  { title: 'Pass', value: '142', subText: 'yesterday-130', trend: '+12%', showTrendIcon: true },
  { title: 'Fail', value: '28', subText: 'yesterday-22', trend: '+5%', showTrendIcon: true },
  { title: 'In-Progress', value: '14', subText: 'active now', trend: '', showTrendIcon: false },
  { title: 'Camera Status', value: '10/15', subText: 'Active', trend: '', showTrendIcon: false },
];

function statsFromApi(data: DashboardStats): DashboardStatCard[] {
  return [
    {
      title: 'Total Users',
      value: String(data.totalUsers),
      subText: `${data.activeUsers} active`,
      trend: data.growth >= 0 ? `+${data.growth}%` : `${data.growth}%`,
      showTrendIcon: true,
    },
    {
      title: 'Revenue',
      value: String(data.revenue),
      subText: 'period total',
      trend: data.growth >= 0 ? `+${data.growth}%` : `${data.growth}%`,
      showTrendIcon: true,
    },
    {
      title: 'Active Users',
      value: String(data.activeUsers),
      subText: 'currently active',
      trend: '',
      showTrendIcon: false,
    },
    {
      title: 'Growth',
      value: `${data.growth}%`,
      subText: 'vs prior period',
      trend: '',
      showTrendIcon: false,
    },
    {
      title: 'System',
      value: 'Online',
      subText: 'API connected',
      trend: '',
      showTrendIcon: false,
    },
  ];
}

export function useDashboard() {
  const [stats, setStats] = useState<DashboardStatCard[]>(FALLBACK_STATS);
  const [isLoading, setIsLoading] = useState(true);

  const fetchStats = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await dashboardService.getStats();
      setStats(statsFromApi(data));
    } catch {
      setStats(FALLBACK_STATS);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  return {
    stats,
    isLoading,
    refetch: fetchStats,
  };
}
