'use client';

import React, { useEffect, useState } from 'react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import trendChartIcon from '@/assets/images/Vector@2x.png';
import dbIcon from '@/assets/icons/Db_icon.svg';
import anprIcon from '@/assets/icons/ampr_icon.svg';
import apiIcon from '@/assets/icons/api.svg';
import { staticAssetUrl } from '@/utils/staticAsset';
import { cn } from '@/utils/cn';
import { MasterLookupKey } from '@/enum/common.enum';
import { useMasterLookups } from '@/hooks/useMasterLookups';
import { useAuth } from '@/features/auth/components/AuthProvider';
import { useDashboard, type DashboardStatCard } from '../hooks/useDashboard';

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

interface SystemService {
  name: string;
  description: string;
  details: string;
  iconSrc: string | { src?: string; default?: string };
}

const CARD_CLASS =
  'bg-white rounded-[16px] overflow-hidden flex h-full min-h-[132px] w-full flex-col cursor-default border shadow-[0_1px_4px_rgba(0,0,0,0.06)]';

const STAT_CARD_COLORS: Record<string, { border: string; accent: string }> = {
  'Vehicles Today': { border: 'border-blue-200', accent: 'bg-blue-500' },
  Pass: { border: 'border-emerald-200', accent: 'bg-emerald-500' },
  Fail: { border: 'border-rose-200', accent: 'bg-rose-500' },
  'In-Progress': { border: 'border-orange-200', accent: 'bg-orange-400' },
};

function StatCard({ item }: { item: DashboardStatCard }) {
  const numericValue = Number(item.value);
  const colors = STAT_CARD_COLORS[item.title] ?? {
    border: 'border-neutral-200',
    accent: 'bg-neutral-300',
  };

  return (
    <div className={cn(CARD_CLASS, colors.border)}>
      <div className="flex-1 px-5 pt-4 pb-2">
        <p className="truncate text-xs font-semibold tracking-wider text-neutral-500">
          {item.title}
        </p>
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <h2 className="text-2xl font-bold leading-none tracking-tight text-slate-800">
            {!Number.isNaN(numericValue) ? (
              <AnimatedNumber target={numericValue} />
            ) : (
              item.value
            )}
          </h2>
          {item.showTrendIcon && item.trend ? (
            <div className="flex shrink-0 items-center gap-1.5">
              <img
                src={staticAssetUrl(trendChartIcon)}
                alt=""
                aria-hidden
                className="h-8 w-8 object-contain"
              />
              <span className="text-xs font-semibold leading-none text-slate-600">
                {item.trend}
              </span>
            </div>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 items-center border-t border-neutral-200/60 bg-white px-5 py-2.5 text-xs">
        <span className="truncate text-slate-500 font-medium">{item.subText}</span>
      </div>
    </div>
  );
}

function CameraStatusCard({
  active,
  total,
}: {
  active: number;
  total: number;
}) {
  return (
    <div className={CARD_CLASS}>
      <div className="flex-1 px-5 pt-4 pb-2">
        <p className="truncate text-xs font-semibold tracking-wider text-neutral-500 uppercase">
          Camera Status
        </p>
        <h2 className="mt-2.5 text-2xl font-bold leading-none tracking-tight text-slate-800">
          {active}/{total}
        </h2>
      </div>
      <div className="flex shrink-0 items-center justify-between border-t border-neutral-200/60 bg-white px-5 py-2.5 text-xs">
        <span className="truncate pr-2 text-slate-500 font-medium">Active</span>
        <span className="shrink-0 text-slate-600 font-semibold">{active}</span>
      </div>
    </div>
  );
}

const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const isSuperAdmin = user?.access_scope === 'global';
  const userCenterId = user?.center_id;
  const { centres, isLoading: centresLoading } = useMasterLookups({
    include: [MasterLookupKey.Center],
  });
  const [centreId, setCentreId] = useState<string>('');

  const availableCentres = isSuperAdmin
    ? centres
    : userCenterId
      ? centres.filter((c) => c.id === userCenterId)
      : [];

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

  const { stats, lines, cameras, isLoading } = useDashboard(centreId || null);

  const centreOptions = availableCentres.map((c) => ({
    label: c.name,
    value: c.id,
  }));

  const selectedCentreLabel =
    availableCentres.find((c) => c.id === centreId)?.name ?? 'Select centre';

  const systemServices: SystemService[] = [
    {
      name: 'Database',
      description: 'Connected',
      details: 'Primary',
      iconSrc: dbIcon,
    },
    {
      name: 'ANPR Service',
      description: 'Unknown',
      details: 'Check Logs',
      iconSrc: anprIcon,
    },
    {
      name: 'ROP API',
      description: 'Idle',
      details: 'Awaiting Requests',
      iconSrc: apiIcon,
    },
  ];

  const pageLoading = centresLoading || (Boolean(centreId) && isLoading);

  return (
    <div className={`w-full ${pageLoading ? 'opacity-60 pointer-events-none' : ''}`}>
      <div className="mb-5 flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-slate-800">Operational Overview</h3>
        <div className="w-[250px]">
          <CustomSelect
            label={selectedCentreLabel}
            value={centreId}
            onChange={setCentreId}
            options={centreOptions}
            disabled={!isSuperAdmin}
          />
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-4 items-stretch gap-4">
          {stats.map((item) => (
            <StatCard key={item.title} item={item} />
          ))}
        </div>

        <div className="grid grid-cols-4 items-start gap-4">
          <div className="col-span-3">
            <h2 className="mb-2.5 text-[15.5px] font-semibold text-slate-800">Line</h2>
            <div className="overflow-hidden rounded-[10px] border border-[#e2e8f0] bg-white shadow-sm">
              <table className="w-full border-collapse text-left">
                <thead className="border-b border-neutral-100 bg-[#F9FAFB]">
                  <tr>
                    <th className="px-5 py-3 text-[12px] font-semibold text-[#667085] tracking-wider">
                      <span className="inline-flex items-center gap-0.5">
                        Line Name
                        <svg
                          className="h-3 w-3 text-gray-400"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M19 9l-7 7-7-7"
                          />
                        </svg>
                      </span>
                    </th>
                    <th className="px-5 py-3 text-right text-[12px] font-semibold text-[#667085] tracking-wider">
                      In Progress
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e8f0] bg-white">
                  {lines.length === 0 ? (
                    <tr>
                      <td colSpan={2} className="px-5 py-4 text-sm text-slate-500">
                        No lines for this centre
                      </td>
                    </tr>
                  ) : (
                    lines.map((line) => (
                      <tr
                        key={line.id}
                        className="transition-colors hover:bg-neutral-50/50"
                      >
                        <td className="px-5 py-4 text-sm font-semibold text-slate-800">
                          {line.name}
                        </td>
                        <td className="px-5 py-4 text-right text-sm font-medium text-slate-600">
                          {line.in_progress}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="col-span-1 flex flex-col gap-4">
            <CameraStatusCard active={cameras.active} total={cameras.total} />

            <div>
              <h2 className="mb-2.5 text-[15.5px] font-semibold text-slate-800">
                System Health
              </h2>
              <div className="flex flex-col gap-2">
                {systemServices.map((svc) => (
                  <div
                    key={svc.name}
                    className="flex items-center justify-between rounded-[10px] border border-[#e2e8f0] bg-white px-4 py-3.5 shadow-sm"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="text-[13.5px] font-semibold leading-tight text-slate-800">
                        {svc.name}
                      </p>
                      <p className="mt-1 text-xs font-normal text-slate-500">
                        {svc.description} · {svc.details}
                      </p>
                    </div>
                    <img
                      src={staticAssetUrl(svc.iconSrc)}
                      alt=""
                      aria-hidden
                      className="h-8 w-8 shrink-0 object-contain"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
