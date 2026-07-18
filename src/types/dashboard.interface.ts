export interface DashboardKpiMetric {
  today: number;
  yesterday: number;
  change_percent: number | null;
}

export interface DashboardOverview {
  centre_id: string;
  kpis: {
    vehicles_today: DashboardKpiMetric;
    pass: DashboardKpiMetric;
    fail: DashboardKpiMetric;
    in_progress: DashboardKpiMetric;
  };
  lines: Array<{
    id: string;
    name: string;
    in_progress: number;
  }>;
  cameras: {
    active: number;
    total: number;
  };
}
