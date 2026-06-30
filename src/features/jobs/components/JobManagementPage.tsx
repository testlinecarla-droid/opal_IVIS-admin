'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';

import { ROUTES } from '@/constants/routes';

import { useJobs } from '../hooks/useJobs';
import { MASTER_LOOKUP_PRESETS, useMasterLookups } from '@/hooks/useMasterLookups';

import { DataTable } from '@/components/ui/DataTable';

import { cn } from '@/utils/cn';
import type { JobTabFilter, JobListItem } from '../types';
import { ApiJob, JobStatus } from '@/types/job.interface';

function CustomSelect({
  label,
  options,
  value,
  onChange,
  clearable = true,
  disabled = false,
}: {
  label: string;
  options: { label: string; value: string }[];
  value: string;
  onChange: (val: string) => void;
  clearable?: boolean;
  disabled?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedOption = options.find((opt) => opt.value === value);
  const canClear = clearable && Boolean(value);

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
    setIsOpen(false);
  };

  return (
    <div className="relative w-full text-left" ref={ref}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={cn(
          'flex items-center justify-between w-full bg-white border border-neutral-300 text-neutral-800 text-sm font-normal rounded-[10px] px-3.5 py-2.5 transition-all shadow-sm',
          disabled
            ? 'cursor-not-allowed bg-neutral-50 text-neutral-400'
            : 'hover:bg-neutral-50 cursor-pointer',
        )}
      >
        <span
          className={cn('truncate', !selectedOption && 'italic font-normal text-slate-400')}
        >
          {selectedOption ? selectedOption.label : label}
        </span>
        <div className="ml-2 flex shrink-0 items-center gap-1">
          {canClear && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleClear(e as unknown as React.MouseEvent);
                }
              }}
              className="flex h-5 w-5 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-200 hover:text-neutral-700"
              aria-label={`Clear ${label}`}
            >
              <svg
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </span>
          )}
          <svg
            className="w-4 h-4 text-gray-500"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {isOpen && !disabled && (
        <div className="absolute left-0 mt-1.5 w-full bg-white border border-neutral-200 rounded-xl shadow-lg py-1.5 z-50 animate-fadeInMenu text-left max-h-60 overflow-y-auto">
          {canClear && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                setIsOpen(false);
              }}
              className="flex w-full items-center px-4 py-2.5 text-sm font-medium text-neutral-500 transition-colors hover:bg-neutral-50 cursor-pointer border-b border-neutral-100"
            >
              {label}
            </button>
          )}
          {options.length > 0 ? (
            options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setIsOpen(false);
                  }}
                  className={cn(
                    'flex items-center justify-between w-full px-4 py-2.5 text-sm font-semibold cursor-pointer transition-colors text-left first:rounded-t-xl last:rounded-b-xl',
                    isSelected
                      ? 'bg-neutral-100 text-[#101828]'
                      : 'text-[#344054] hover:bg-neutral-50'
                  )}
                >
                  <span>{opt.label}</span>
                  {isSelected && (
                    <svg
                      className="w-4 h-4 text-neutral-800"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  )}
                </button>
              );
            })
          ) : (
            <div className="px-4 py-3.5 text-sm font-medium text-neutral-400 text-center">
              No data
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const JobManagementPage: React.FC = () => {
  const router = useRouter();
  const navigate = (path: string) => router.push(path);
  const [activeTab, setActiveTab] = useState<JobTabFilter>('Job Queue');
  const jobsApi = useJobs(activeTab);

  // Load master lookups for the toolbar Centre / Line filters
  const { centres, lines } = useMasterLookups({
    include: MASTER_LOOKUP_PRESETS.jobs,
  });
  const activeCentres = (centres || []).filter((c) => c.status === 'Active');
  const activeLines = (lines || []).filter((l) => l.status === 'Active');

  // Toolbar Centre / Line filters (match values against the job's centre/line names)
  const [centerFilter, setCenterFilter] = useState('');
  const [lineFilter, setLineFilter] = useState('');

  const centerFilterOptions = activeCentres.map((c) => ({ label: c.name, value: c.name }));
  const selectedFilterCentre = activeCentres.find((c) => c.name === centerFilter);
  const lineFilterOptions = (
    selectedFilterCentre
      ? activeLines.filter((l) => l.centre_id === selectedFilterCentre.id)
      : activeLines
  ).map((l) => ({ label: l.name, value: l.name }));

  const dummyJobs = useMemo<JobListItem[]>(
    () => [
      {
        id: 'dummy-1',
        displayId: '#J99',
        vehicle: 'OM 1234 A (Toyota Land Cruiser)',
        customer: 'John Doe',
        source: 'Mobile App',
        center: 'Muscat Centre',
        line: 'Line 1',
        ropApiStatus: 'Success',
        created: 'Jun 30, 2026, 10:00 AM',
        status: activeTab,
        rawStatus: 'Pending' as JobStatus,
        raw: {
          id: 'dummy-1',
          job_id: 99,
          status: 'Pending' as JobStatus,
          source: 'Mobile App',
          created_at: '2026-06-30T10:00:00.000Z',
          customer: { id: 'c1', name: 'John Doe', phone: '96812345678' },
          vehicleRecord: { id: 'v1', plate_number: 'OM 1234 A' },
          centre: { id: 'cen1', name: 'Muscat Centre', code: 'MCT' },
          line: { id: 'line1', name: 'Line 1' },
          overall_result: 'Success',
        } as ApiJob,
      },
      {
        id: 'dummy-2',
        displayId: '#J98',
        vehicle: 'OM 5678 B (Nissan Patrol)',
        customer: 'Jane Smith',
        source: 'Web Portal',
        center: 'Salalah Centre',
        line: 'Line 2',
        ropApiStatus: 'Pending',
        created: 'Jun 30, 2026, 11:30 AM',
        status: activeTab,
        rawStatus: 'InProgress' as JobStatus,
        raw: {
          id: 'dummy-2',
          job_id: 98,
          status: 'InProgress' as JobStatus,
          source: 'Web Portal',
          created_at: '2026-06-30T11:30:00.000Z',
          customer: { id: 'c2', name: 'Jane Smith', phone: '96887654321' },
          vehicleRecord: { id: 'v2', plate_number: 'OM 5678 B' },
          centre: { id: 'cen2', name: 'Salalah Centre', code: 'SLL' },
          line: { id: 'line2', name: 'Line 2' },
          overall_result: 'Pending',
        } as ApiJob,
      },
    ],
    [activeTab]
  );

  const combinedJobs = useMemo(() => {
    return [...dummyJobs, ...(jobsApi.items || [])];
  }, [dummyJobs, jobsApi.items]);

  const filteredJobs = useMemo(() => {
    return combinedJobs.filter((job) => {
      if (centerFilter && job.center !== centerFilter) return false;
      if (lineFilter && job.line !== lineFilter) return false;
      return true;
    });
  }, [combinedJobs, centerFilter, lineFilter]);

  const columns: import('@/types/ui.interfaces').ColumnDef<JobListItem>[] = [
    {
      header: 'Job ID',
      accessorKey: 'displayId',
      cell: ({ row }) => (
        <span className="underline text-gray-900 hover:text-gray-600 transition-colors font-semibold">
          {row.displayId}
        </span>
      ),
    },
    {
      header: 'Vehicle',
      accessorKey: 'vehicle',
    },
    {
      header: 'Customer',
      accessorKey: 'customer',
    },
    {
      header: 'Source',
      accessorKey: 'source',
    },
    {
      header: 'Center',
      accessorKey: 'center',
    },
    {
      header: 'Line',
      accessorKey: 'line',
    },
    {
      header: 'ROP API status',
      accessorKey: 'ropApiStatus',
      cell: ({ value }) => {
        const v = String(value ?? '-');
        const positive = /pass|complete|verified|success|approved/i.test(v);
        const negative = /fail|pending|redo|error|reject|expired/i.test(v);
        return (
          <span
            className={cn(
              'font-semibold',
              positive ? 'text-emerald-600' : negative ? 'text-rose-600' : 'text-[#475467]',
            )}
          >
            {v}
          </span>
        );
      },
    },
    {
      header: 'Created',
      accessorKey: 'created',
    },
    {
      header: 'Action',
      id: 'action',
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => (
        <div
          className="flex items-center justify-end gap-3"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={(e) => {
              e.stopPropagation();
              navigate(ROUTES.JOB_DETAIL.replace(':id', row.id));
            }}
            className="text-slate-500 hover:text-slate-700 transition-colors p-1.5 rounded-md hover:bg-slate-100"
            title="View Details"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
              />
            </svg>
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              toast(`Editing inspection job: ${row.id}`);
            }}
            className="text-slate-500 hover:text-slate-700 transition-colors p-1.5 rounded-md hover:bg-slate-100"
            title="Edit"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
              />
            </svg>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (
                confirm(
                  `Are you sure you want to delete inspection job ${row.displayId}?`
                )
              ) {
                void jobsApi.removeJob(row.id);
              }
            }}
            className="text-rose-500 hover:text-rose-700 transition-colors p-1.5 rounded-md hover:bg-rose-50"
            title="Delete"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
              />
            </svg>
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4 pt-1.5 pb-8 w-full">
      <DataTable
        data={filteredJobs}
        columns={columns}
        loading={jobsApi.isLoading}
        showColumnVisibility={false}
        searchPlaceholder="Search by"
        animatedSearchHints={['Vehicle', 'Customer', 'Center', 'Line', 'Source']}
        onRowClick={(job: JobListItem) => {
          navigate(ROUTES.JOB_DETAIL.replace(':id', job.id));
        }}
        leftElement={
          <div className="flex rounded-lg border border-[#D0D5DD] overflow-hidden bg-white -ml-5">
            {(['Job Queue', 'In Progress', 'Redo Test', 'Completed'] as const).map(
              (tab) => {
                return (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`px-5 py-2 text-sm transition-all cursor-pointer border-r border-[#D0D5DD] last:border-r-0 ${activeTab === tab
                      ? 'bg-[#E4E7EC] text-[#101828] font-semibold'
                      : 'bg-white text-[#344054] hover:bg-[#F9FAFB] font-medium'
                      }`}
                  >
                    {tab}
                  </button>
                );
              }
            )}
          </div>
        }
        rightElement={
          <div className="flex items-center gap-3 -mr-5">
            <div className="w-44 shrink-0">
              <CustomSelect
                label="Select Center"
                value={centerFilter}
                onChange={(val) => {
                  setCenterFilter(val);
                  setLineFilter('');
                }}
                options={centerFilterOptions}
              />
            </div>
            <div className="w-40 shrink-0">
              <CustomSelect
                label="Select Line"
                value={lineFilter}
                onChange={setLineFilter}
                options={lineFilterOptions}
              />
            </div>
            <button
              onClick={() => {
                void jobsApi.fetchList();
                toast.success('Queue refreshed');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-neutral-200 text-[#344054] hover:bg-neutral-50 font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer shadow-sm shrink-0"
            >
              <svg
                className="w-4.5 h-4.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
                />
              </svg>
              <span>Refresh now</span>
            </button>
          </div>
        }
      />
    </div>
  );
};

export default JobManagementPage;
