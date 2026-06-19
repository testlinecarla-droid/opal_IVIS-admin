"use client";

import React, { useEffect, useState } from 'react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import trendChartIcon from '@/assets/images/Vector@2x.png';
import { staticAssetUrl } from '@/utils/staticAsset';
import type { DashboardStatCard } from '../hooks/useDashboard';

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

const REGION_OPTIONS = [
  { label: 'Muscat', value: 'muscat' },
  { label: 'Dhofar', value: 'dhofar' },
  { label: 'Al Batinah', value: 'al-batinah' },
];

const CENTRE_OPTIONS = [
  { label: 'Mascut', value: 'mascut' },
  { label: 'Salalah', value: 'salalah' },
  { label: 'Sohar', value: 'sohar' },
];

const STAT_TITLES = ['Vehicles Today', 'Pass', 'Fail', 'In-Progress'] as const;

const CARD_CLASS =
  'bg-[#F6F8F9] rounded-[16px] overflow-hidden flex h-full min-h-[132px] w-full flex-col cursor-default shadow-[0_1px_4px_rgba(0,0,0,0.07)] transition-all duration-200 ease-out hover:-translate-y-1.5 hover:shadow-[0_12px_28px_rgba(0,0,0,0.13)]';

function buildStatCards(subText: string): DashboardStatCard[] {
  return STAT_TITLES.map((title) => ({
    title,
    value: '184',
    subText,
    trend: '+12%',
    showTrendIcon: true,
  }));
}

function AdminStatCard({ item }: { item: DashboardStatCard }) {
  const numericValue = Number(item.value);

  return (
    <div className={CARD_CLASS}>
      <div className="flex-1 px-5 pt-4 pb-2">
        <p className="truncate text-[18px] font-medium tracking-tight text-[#282828]">{item.title}</p>
        <h2 className="mt-1 text-[28px] font-bold leading-none tracking-tight text-[#282828]">
          {!Number.isNaN(numericValue) ? <AnimatedNumber target={numericValue} /> : item.value}
        </h2>
      </div>
      <div className="flex shrink-0 items-center justify-between border-t border-neutral-200/60 bg-[#F6F8F9] px-5 py-2.5 text-[13px]">
        <span className="truncate pr-2 text-[#334155] font-medium">{item.subText}</span>
        {item.showTrendIcon && item.trend ? (
          <span className="flex shrink-0 items-center gap-1.5 font-bold text-emerald-600">
            <img
              src={staticAssetUrl(trendChartIcon)}
              alt=""
              aria-hidden
              className="h-5 w-5 object-contain"
            />
            {item.trend}
          </span>
        ) : null}
      </div>
    </div>
  );
}

const DASHBOARD_SECTIONS = [
  { label: null as string | null, subText: 'yesterday-130' },
  { label: 'Current month', subText: 'last month-130' },
  { label: 'Current Year', subText: 'last year-130' },
];

const AdminDashboardPage: React.FC = () => {
  const [regionId, setRegionId] = useState('muscat');
  const [centreId, setCentreId] = useState('mascut');

  return (
    <div className="w-full">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h1 className="text-[22px] font-bold leading-none tracking-tight text-[#111827]">Dashboard</h1>
        <div className="flex shrink-0 items-center gap-3">
          <div className="w-[200px]">
            <CustomSelect
              label="Region"
              value={regionId}
              onChange={setRegionId}
              options={REGION_OPTIONS}
            />
          </div>
          <div className="w-[200px]">
            <CustomSelect
              label="Centre"
              value={centreId}
              onChange={setCentreId}
              options={CENTRE_OPTIONS}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-5">
        {DASHBOARD_SECTIONS.map((section) => {
          const cards = buildStatCards(section.subText);
          return (
            <div key={section.label ?? 'today'}>
              {section.label ? (
                <h2 className="mb-2.5 text-[18px] font-semibold text-[#222]">{section.label}</h2>
              ) : null}
              <div className="grid grid-cols-4 items-stretch gap-4">
                {cards.map((item) => (
                  <AdminStatCard key={`${section.label ?? 'today'}-${item.title}`} item={item} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default AdminDashboardPage;
