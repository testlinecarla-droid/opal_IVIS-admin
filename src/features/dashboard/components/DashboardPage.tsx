'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import NoResultFoundImg from '@/assets/images/No-Result-Found.png';
import {
  Car,
  CheckCircle2,
  XCircle,
  Loader2,
  ArrowUp,
  ArrowDown,
  Camera,
  Database,
  ScanLine,
  CalendarClock,
} from 'lucide-react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { cn } from '@/utils/cn';
import { formatTime12h } from '@/utils/format';
import { ROUTES } from '@/constants/routes';
import { MasterLookupKey } from '@/enum/common.enum';
import { useMasterLookups } from '@/hooks/useMasterLookups';
import { useAuth } from '@/features/auth/components/AuthProvider';
import { useDashboard, type DashboardStatCard } from '../hooks/useDashboard';
import type { DashboardInProgressJob } from '@/types/dashboard.interface';

const AnimatedNumber = ({ target }: { target: number }) => {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let startTime: number | null = null;
    const duration = 1500;
    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      setCount(Math.floor(progress * target));
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [target]);
  return <>{count}</>;
};

function relativeTimeFromNow(iso: string | null, emptyLabel = 'No records yet'): string {
  if (!iso) return emptyLabel;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return emptyLabel;
  const diffSec = Math.max(0, Math.round((Date.now() - then) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;
  const diffDay = Math.round(diffHr / 24);
  return `${diffDay}d ago`;
}

const CARD_CLASS =
  'group relative bg-white rounded-[16px] overflow-hidden flex h-full min-h-[112px] w-full flex-col cursor-pointer border transition-all duration-200 ease-out shadow-[0_1px_4px_rgba(0,0,0,0.06)] hover:shadow-[0_12px_28px_-8px_rgba(15,23,42,0.18)] hover:-translate-y-0.5';

interface StatCardTheme {
  border: string;
  hoverBorder: string;
  hoverRing: string;
  badgeBg: string;
  badgeBorder: string;
  badgeIcon: string;
  icon: React.ComponentType<{ className?: string }>;
}

const STAT_CARD_COLORS: Record<string, StatCardTheme> = {
  'Vehicles Today': {
    border: 'border-blue-200',
    hoverBorder: 'hover:border-blue-400',
    hoverRing: 'hover:ring-2 hover:ring-blue-100',
    badgeBg: 'bg-blue-50',
    badgeBorder: 'border border-blue-200',
    badgeIcon: 'text-blue-600',
    icon: Car,
  },
  Pass: {
    border: 'border-emerald-200',
    hoverBorder: 'hover:border-emerald-400',
    hoverRing: 'hover:ring-2 hover:ring-emerald-100',
    badgeBg: 'bg-emerald-50',
    badgeBorder: 'border border-emerald-200',
    badgeIcon: 'text-emerald-600',
    icon: CheckCircle2,
  },
  Fail: {
    border: 'border-rose-200',
    hoverBorder: 'hover:border-rose-400',
    hoverRing: 'hover:ring-2 hover:ring-rose-100',
    badgeBg: 'bg-rose-50',
    badgeBorder: 'border border-rose-200',
    badgeIcon: 'text-rose-600',
    icon: XCircle,
  },
  'In-Progress': {
    border: 'border-orange-200',
    hoverBorder: 'hover:border-orange-400',
    hoverRing: 'hover:ring-2 hover:ring-orange-100',
    badgeBg: 'bg-orange-50',
    badgeBorder: 'border border-orange-200',
    badgeIcon: 'text-orange-600',
    icon: Loader2,
  },
};

const DEFAULT_STAT_THEME: StatCardTheme = {
  border: 'border-neutral-200',
  hoverBorder: 'hover:border-violet-400',
  hoverRing: 'hover:ring-2 hover:ring-violet-100',
  badgeBg: 'bg-violet-50',
  badgeBorder: 'border border-violet-200',
  badgeIcon: 'text-violet-600',
  icon: Car,
};

function StatCard({ item }: { item: DashboardStatCard }) {
  const numericValue = Number(item.value);
  const theme = STAT_CARD_COLORS[item.title] ?? DEFAULT_STAT_THEME;
  const Icon = theme.icon;
  const isUp = item.trendDirection === 'up';

  return (
    <div className={cn(CARD_CLASS, theme.border, theme.hoverBorder, theme.hoverRing)}>
      {/* Icon badge — top-right, pulsing glow like an active-status dot */}
      <div className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center" aria-hidden>
        <span className={cn('absolute inset-0 rounded-full opacity-75 animate-ping', theme.badgeBg)} />
        <div
          className={cn(
            'relative flex h-8 w-8 items-center justify-center rounded-full transition-transform duration-200 group-hover:scale-110',
            theme.badgeBg,
            theme.badgeBorder,
          )}
        >
          <Icon className={cn('h-5 w-5', theme.badgeIcon)} />
        </div>
      </div>

      <div className="flex flex-1 flex-col px-5 py-4">
        <p className="truncate pr-10 text-xs font-semibold tracking-wider text-neutral-500 uppercase">
          {item.title}
        </p>

        <div className="flex flex-1 items-center justify-between gap-2">
          <h2 className="text-[44px] font-bold leading-none tracking-tight text-slate-800">
            {!Number.isNaN(numericValue) ? (
              <AnimatedNumber target={numericValue} />
            ) : (
              item.value
            )}
          </h2>

          <div className="flex shrink-0 items-center gap-1 mt-10">
            {isUp ? (
              <ArrowUp className="h-3.5 w-3.5 text-emerald-600" aria-hidden />
            ) : (
              <ArrowDown className="h-3.5 w-3.5 text-rose-600" aria-hidden />
            )}
            <span
              className={cn(
                'text-xs font-semibold leading-none',
                isUp ? 'text-emerald-600' : 'text-rose-600',
              )}
            >
              {item.trend}
            </span>
            <span className="text-xs font-medium leading-none text-slate-500">Yesterday</span>
          </div>
        </div>
      </div>
    </div>
  );
}

const CAMERA_CARD_THEME = DEFAULT_STAT_THEME;

function CameraStatusCard({
  active,
  total,
}: {
  active: number;
  total: number;
}) {
  return (
    <div
      className={cn(
        CARD_CLASS,
        CAMERA_CARD_THEME.border,
        CAMERA_CARD_THEME.hoverBorder,
        CAMERA_CARD_THEME.hoverRing,
      )}
    >
      {/* Icon badge — top-right, same size/glow treatment as the stat cards */}
      <div className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center" aria-hidden>
        <span
          className={cn('absolute inset-0 rounded-full opacity-75 animate-ping', CAMERA_CARD_THEME.badgeBg)}
        />
        <div
          className={cn(
            'relative flex h-8 w-8 items-center justify-center rounded-full transition-transform duration-200 group-hover:scale-110',
            CAMERA_CARD_THEME.badgeBg,
            CAMERA_CARD_THEME.badgeBorder,
          )}
        >
          <Camera className={cn('h-5 w-5', CAMERA_CARD_THEME.badgeIcon)} />
        </div>
      </div>

      <div className="flex flex-1 flex-col px-5 py-4">
        <p className="truncate pr-10 text-xs font-semibold tracking-wider text-neutral-500 uppercase">
          Camera Status
        </p>

        <div className="flex flex-1 items-center justify-between gap-2">
          <h2 className="text-[37px] font-bold leading-none tracking-tight text-slate-800">
            {active}/{total}
          </h2>
        </div>
      </div>
    </div>
  );
}

const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const isSuperAdmin = user?.access_scope === 'global';
  const userCenterId = user?.center_id;
  const { centres } = useMasterLookups({
    include: [MasterLookupKey.Center],
  });
  const [centreId, setCentreId] = useState<string>('');

  const availableCentres = useMemo(() => {
    return isSuperAdmin
      ? centres
      : userCenterId
        ? centres.filter((c) => c.id === userCenterId)
        : [];
  }, [isSuperAdmin, centres, userCenterId]);

  useEffect(() => {
    if (!availableCentres.length) return;

    if (!isSuperAdmin && userCenterId) {
      setCentreId(userCenterId);
      return;
    }

    if (!centreId || !availableCentres.some((c) => c.id === centreId)) {
      setCentreId(availableCentres[0].id);
    }
  }, [availableCentres, centreId, isSuperAdmin, userCenterId]);

  const { stats, cameras, inProgressJobs, systemHealth } = useDashboard(centreId || null);

  const centreOptions = availableCentres.map((c) => ({
    label: c.centre_name,
    value: c.id,
  }));

  const selectedCentreLabel =
    availableCentres.find((c) => c.id === centreId)?.centre_name ??
    'Select centre';

  return (
    <div className="w-full">
      {isSuperAdmin && (
        <div className="mb-4 flex items-center justify-end gap-3">
          <div className="w-62.5">
            <CustomSelect
              label={selectedCentreLabel}
              value={centreId}
              onChange={setCentreId}
              options={centreOptions}
            />
          </div>
        </div>
      )}

      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-5 items-stretch gap-4">
          {stats.map((item) => (
            <StatCard key={item.title} item={item} />
          ))}
          <CameraStatusCard active={cameras.active} total={cameras.total} />
        </div>

        <div className="grid grid-cols-4 items-start gap-4 mt-5">
          <div className="col-span-3">
            <div className="flex h-105 w-full flex-col overflow-hidden rounded-[10px] border border-[#e2e8f0] bg-white shadow-sm">
              <div className="flex-1 overflow-y-auto">
                <table className="w-full border-collapse text-left">
                  <thead className="sticky top-0 z-10 border-b border-neutral-100 bg-[#F9FAFB]">
                    <tr>
                      <th className="px-5 py-3 text-[12px] font-semibold text-[#667085] tracking-wider">
                        Line
                      </th>
                      <th className="px-5 py-3 text-[12px] font-semibold text-[#667085] tracking-wider">
                        Plate Number
                      </th>
                      <th className="px-5 py-3 text-[12px] font-semibold text-[#667085] tracking-wider">
                        Customer
                      </th>
                      <th className="px-5 py-3 text-[12px] font-semibold text-[#667085] tracking-wider">
                        Entered At
                      </th>
                      <th className="px-5 py-3 text-right text-[12px] font-semibold text-[#667085] tracking-wider">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e2e8f0] bg-white">
                    {inProgressJobs.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-5 py-10 text-center select-none bg-white">
                          <div className="mx-auto flex max-w-sm flex-col items-center justify-center gap-0">
                            <Image
                              src={NoResultFoundImg}
                              alt="No vehicles in progress"
                              className="h-auto w-32 object-contain"
                            />
                            <h4 className="text-[13.5px] font-medium text-[#667085]">
                              No vehicles in progress for this centre
                            </h4>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      inProgressJobs.map((job: DashboardInProgressJob) => (
                        <tr
                          key={job.job_id}
                          className="transition-colors hover:bg-neutral-50/50"
                        >
                          <td className="px-5 py-4 text-sm font-medium text-slate-600">
                            {job.line_name ?? '—'}
                          </td>
                          <td className="px-5 py-4 text-sm font-semibold text-slate-800">
                            {job.plate_number}
                          </td>
                          <td className="px-5 py-4 text-sm font-medium text-slate-600">
                            {job.customer_name ?? '—'}
                          </td>
                          <td className="px-5 py-4 text-sm font-medium text-slate-600">
                            {job.started_at ? formatTime12h(job.started_at) : '—'}
                          </td>
                          <td className="px-5 py-4 text-right">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-600">
                              <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                              In Progress
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <div className="shrink-0 border-t border-[#e2e8f0] bg-[#F9FAFB] px-5 py-2.5 text-right">
                <Link
                  href={ROUTES.JOB_MANAGEMENT}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  View all in Job Management →
                </Link>
              </div>
            </div>
          </div>

          <div className="col-span-1 flex h-105 flex-col">
            <div className="flex flex-1 flex-col justify-between gap-2">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-[10px] border border-[#e2e8f0] bg-white px-4 py-3.5 shadow-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Appointments Today
                  </p>
                  <p className="mt-1.5 text-2xl font-bold leading-none text-slate-800">
                    {systemHealth?.appointments_today ?? 0}
                  </p>
                </div>
                <div className="rounded-[10px] border border-[#e2e8f0] bg-white px-4 py-3.5 shadow-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Jobs Today
                  </p>
                  <p className="mt-1.5 text-2xl font-bold leading-none text-slate-800">
                    {systemHealth?.jobs_today ?? 0}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-[10px] border border-[#e2e8f0] bg-white px-4 py-3.5 shadow-sm">
                <div className="flex min-w-0 items-center gap-3 pr-2">
                  <span
                    className={cn(
                      'h-2 w-2 shrink-0 rounded-full',
                      systemHealth?.database_connected ? 'bg-emerald-500' : 'bg-rose-500',
                    )}
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold leading-tight text-slate-800">
                      Database
                    </p>
                    <p className="mt-1 text-xs font-normal text-slate-500">
                      {systemHealth?.database_connected ? 'Connected' : 'Disconnected'}
                    </p>
                  </div>
                </div>
                <Database className="h-6 w-6 shrink-0 text-slate-400" aria-hidden />
              </div>

              <div className="flex items-center justify-between rounded-[10px] border border-[#e2e8f0] bg-white px-4 py-3.5 shadow-sm">
                <div className="flex min-w-0 items-center gap-3 pr-2">
                  <span
                    className={cn(
                      'h-2 w-2 shrink-0 rounded-full',
                      (systemHealth?.anpr_cameras_active ?? 0) > 0 ? 'bg-emerald-500' : 'bg-rose-500',
                    )}
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold leading-tight text-slate-800">
                      ANPR Cameras
                    </p>
                    <p className="mt-1 text-xs font-normal text-slate-500">
                      {systemHealth?.anpr_cameras_active ?? 0}/{systemHealth?.anpr_cameras_total ?? 0} online
                    </p>
                  </div>
                </div>
                <Camera className="h-6 w-6 shrink-0 text-slate-400" aria-hidden />
              </div>

              <div className="flex items-center justify-between rounded-[10px] border border-[#e2e8f0] bg-white px-4 py-3.5 shadow-sm">
                <div className="flex min-w-0 items-center gap-3 pr-2">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-slate-300" aria-hidden />
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold leading-tight text-slate-800">
                      Last Vehicle Entry
                    </p>
                    <p className="mt-1 text-xs font-normal text-slate-500">
                      {relativeTimeFromNow(systemHealth?.last_anpr_capture_at ?? null, 'No captures yet')}
                    </p>
                  </div>
                </div>
                <ScanLine className="h-6 w-6 shrink-0 text-slate-400" aria-hidden />
              </div>

              <div className="flex items-center justify-between rounded-[10px] border border-[#e2e8f0] bg-white px-4 py-3.5 shadow-sm">
                <div className="flex min-w-0 items-center gap-3 pr-2">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-slate-300" aria-hidden />
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold leading-tight text-slate-800">
                      Last Appointment Entry
                    </p>
                    <p className="mt-1 text-xs font-normal text-slate-500">
                      {relativeTimeFromNow(systemHealth?.last_appointment_at ?? null, 'No appointments yet')}
                    </p>
                  </div>
                </div>
                <CalendarClock className="h-6 w-6 shrink-0 text-slate-400" aria-hidden />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
