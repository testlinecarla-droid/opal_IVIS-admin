export interface DashboardKpiMetric {
  today: number;
  yesterday: number;
  change_percent: number | null;
}

export interface DashboardInProgressJob {
  job_id: string;
  plate_number: string;
  customer_name: string | null;
  line_name: string | null;
  started_at: string | null;
}

export interface DashboardSystemHealth {
  database_connected: boolean;
  anpr_cameras_active: number;
  anpr_cameras_total: number;
  last_anpr_capture_at: string | null;
  last_appointment_at: string | null;
  appointments_today: number;
  jobs_today: number;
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
  in_progress_jobs: DashboardInProgressJob[];
  system_health: DashboardSystemHealth;
}
