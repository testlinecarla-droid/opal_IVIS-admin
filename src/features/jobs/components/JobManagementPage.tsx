'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { RefreshCw, TriangleAlert } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';

import { ROUTES } from '@/constants/routes';

import { useJobs } from '../hooks/useJobs';
import { jobService } from '../api/jobs.api';
import { getApiErrorMessage } from '@/lib/apiResponse';
import { formatDateTime } from '@/utils/format';
import type { ApiJobProviderEvent } from '@/types/job.interface';
import { MASTER_LOOKUP_PRESETS, useMasterLookups } from '@/hooks/useMasterLookups';

import { DataTable } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { ACTION_ICON_BUTTON, ACTION_ICON_TONE } from '@/components/ui/RowActions';

import { cn } from '@/utils/cn';
import type { JobTabFilter, JobListItem } from '../types';
import {
  describeProviderFiling,
  isProviderFilingOutstanding,
} from '../providerEvent';
import {
  AuditLogToolbarButton,
  EntityAuditLogView,
  useEntityAuditLogToggle,
} from '@/features/audit-logs/hooks/useEntityAuditLogToggle';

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
          'flex items-center justify-between w-full bg-white border border-neutral-300 text-neutral-800 text-sm font-medium rounded-lg px-3.5 py-2.5 transition-all shadow-sm',
          disabled
            ? 'cursor-not-allowed bg-neutral-50 text-neutral-400'
            : 'hover:bg-neutral-50 cursor-pointer',
        )}
      >
        <span
          className={cn('truncate', !selectedOption && 'font-normal text-slate-400')}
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
        <div className="absolute left-0 mt-1.5 w-full bg-white border border-neutral-200 rounded-lg shadow-lg py-1.5 z-50 animate-fadeInMenu text-left max-h-60 overflow-y-auto">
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
                    'flex items-center justify-between w-full px-4 py-2.5 text-sm font-semibold cursor-pointer transition-colors text-left first:rounded-t-lg last:rounded-b-lg',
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

const JOB_TABS: JobTabFilter[] = ['Job Queue', 'In Progress', 'Redo Test', 'Completed'];

const JobManagementPage: React.FC = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const navigate = (path: string) => router.push(path);
  const { showLogs, openLogs, closeLogs } = useEntityAuditLogToggle();

  const tabFromUrl = searchParams.get('tab');
  const initialTab = (JOB_TABS as string[]).includes(tabFromUrl ?? '')
    ? (tabFromUrl as JobTabFilter)
    : 'Job Queue';
  const [activeTab, setActiveTabState] = useState<JobTabFilter>(initialTab);
  const jobsApi = useJobs(activeTab);

  // Keep the active tab in the URL so navigating into a job and back (via the
  // job detail page's back button) restores the same filtered list view.
  const setActiveTab = (tab: JobTabFilter) => {
    setActiveTabState(tab);
    const params = new URLSearchParams(window.location.search);
    params.set('tab', tab);
    router.replace(`${window.location.pathname}?${params.toString()}`);
  };

  // Load master lookups for the toolbar Centre / Line filters
  const { centres, lines } = useMasterLookups({
    include: MASTER_LOOKUP_PRESETS.jobs,
  });
  const activeCentres = (centres || []).filter((c) => c.status === 'Active');
  const activeLines = (lines || []).filter((l) => l.status === 'Active');

  // Toolbar Centre / Line filters (match values against the job's centre/line names)
  const [centerFilter, setCenterFilter] = useState('');
  const [lineFilter, setLineFilter] = useState('');

  // Delete confirmation — the row is held rather than just its id so the prompt
  // can name the job the operator is about to remove.
  const [deleteTarget, setDeleteTarget] = useState<JobListItem | null>(null);
  const [deleting, setDeleting] = useState(false);

/**
   * Provider delivery state for the rows currently on screen, keyed by job.
   *
   * Fetched in one batched call per page rather than per row — the Actions
   * column needs it for every visible job, and a request each would be ten
   * round trips on every render.
   */
  const [providerEvents, setProviderEvents] = useState<
    Record<string, ApiJobProviderEvent>
  >({});
  const [retryingJobId, setRetryingJobId] = useState<string | null>(null);

  // Keyed off a joined string rather than the raw array: `jobsApi.items` can
  // still hand back a structurally-identical-but-new array reference on some
  // renders (e.g. from an upstream source that isn't reference-stable), and
  // deriving visibleJobIds straight from that would recreate it — and every
  // hook built on top of it — every render. The string collapses that to a
  // primitive so useMemo/useCallback below only change identity when the
  // actual set of visible job ids changes.
  const visibleJobIdsKey = useMemo(
    () => (jobsApi.items || []).map((j) => j.id).join(','),
    [jobsApi.items],
  );
  const visibleJobIds = useMemo(
    () => (visibleJobIdsKey ? visibleJobIdsKey.split(',') : []),
    [visibleJobIdsKey],
  );

  const loadProviderEvents = useCallback(async () => {
    if (!visibleJobIds.length) {
      // Functional update: bails out (no re-render) when providerEvents is
      // already empty, instead of always committing a fresh {} literal —
      // {} !== {} would otherwise force a re-render on every call even when
      // nothing actually changed, which is what fed the update loop.
      setProviderEvents((prev) => (Object.keys(prev).length ? {} : prev));
      return;
    }
    try {
      const rows = await jobService.getProviderEvents(visibleJobIds);
      setProviderEvents(
        Object.fromEntries(
          rows.filter((r) => r.job_id).map((r) => [String(r.job_id), r]),
        ),
      );
    } catch {
      // Advisory only — the list must still render without it.
      setProviderEvents((prev) => (Object.keys(prev).length ? {} : prev));
    }
  }, [visibleJobIds]);

  useEffect(() => {
    void loadProviderEvents();
  }, [loadProviderEvents]);

  const retryProviderPush = async (jobId: string) => {
    setRetryingJobId(jobId);
    try {
      await jobService.retryProviderEvent(jobId);
      toast.success('Result re-queued for the appointment provider');
      await loadProviderEvents();
    } catch (err) {
      toast.error(
        getApiErrorMessage(err, 'Failed to re-send the result to the provider'),
      );
    } finally {
      setRetryingJobId(null);
    }
  };

    const confirmDeleteJob = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const ok = await jobsApi.removeJob(deleteTarget.id);
      if (ok) toast.success(`Job ${deleteTarget.displayId} deleted`);
      else toast.error(jobsApi.error || 'Failed to delete job');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const centerFilterOptions = activeCentres.map((c) => ({ label: c.centre_name, value: c.centre_name }));
  const selectedFilterCentre = activeCentres.find((c) => c.centre_name === centerFilter);
  const lineFilterOptions = (
    selectedFilterCentre
      ? activeLines.filter((l) => l.centre_id === selectedFilterCentre.id)
      : activeLines
  ).map((l) => ({ label: l.name, value: l.name }));

  const filteredJobs = useMemo(() => {
    return (jobsApi.items || []).filter((job) => {
      if (centerFilter && job.center !== centerFilter) return false;
      if (lineFilter && job.line !== lineFilter) return false;
      return true;
    });
  }, [jobsApi.items, centerFilter, lineFilter]);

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
      header: 'Booking Type',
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
      header: 'Status',
      accessorKey: 'status',
      cell: ({ value }) => {
        // Show the queue-level status: Queued / In Progress / Redo Test / Completed.
        const label = value === 'Job Queue' ? 'Queued' : String(value ?? '—');
        return <StatusBadge status={label} coloredText />;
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
      cell: ({ row }) => {
        const event = providerEvents[row.id];
        // Shared with the job detail screen so the two cannot disagree about
        // when a result still needs pushing — see isProviderFilingOutstanding.
        const notFiled = isProviderFilingOutstanding(event);
        const detail = event ? describeProviderFiling(event) : '';
        const retryAt = event?.next_attempt_at
          ? ` Retrying ${formatDateTime(event.next_attempt_at)}.`
          : '';

        return (
        <div
          className="flex items-center justify-start gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          {notFiled && (
            <>
              {/* Warning marker and the retry share one tooltip: the icon says
                  something is wrong, the button is what to do about it. */}
              <span
                title={`${detail}${retryAt}`}
                className="text-amber-500 cursor-help"
                aria-label="Not filed with the appointment provider"
              >
                <TriangleAlert className="w-4 h-4" />
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  void retryProviderPush(row.id);
                }}
                disabled={retryingJobId === row.id}
                title={`Push to the appointment provider now. ${detail}${retryAt}`}
                className={`${ACTION_ICON_BUTTON} ${ACTION_ICON_TONE.warning}`}
              >
                <RefreshCw
                  className={`w-4 h-4 ${retryingJobId === row.id ? 'animate-spin' : ''}`}
                />
              </button>
            </>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              setDeleteTarget(row);
            }}
            type="button"
            className={`${ACTION_ICON_BUTTON} ${ACTION_ICON_TONE.danger}`}
            title="Delete job"
            aria-label="Delete job"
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
        );
      },
    },
  ];

  return (
    <div className="flex flex-col gap-4 pt-1.5 pb-8 w-full">
      {showLogs ? (
        <EntityAuditLogView entityType="Job" onBack={closeLogs} />
      ) : (
        <DataTable
          data={filteredJobs}
          columns={columns}
          loading={jobsApi.isLoading}
          showColumnVisibility={false}
          searchPlaceholder="Search by"
          animatedSearchHints={['Vehicle', 'Customer', 'Center', 'Line', 'Source']}
          onRowClick={(job: JobListItem) => {
            navigate(`${ROUTES.JOB_DETAIL.replace(':id', job.id)}?from=${encodeURIComponent(activeTab)}`);
          }}
          leftElement={
            <div className="flex rounded-lg border border-[#D0D5DD] overflow-hidden bg-white">
              {(['Job Queue', 'In Progress', 'Redo Test', 'Completed'] as const).map(
                (tab) => {
                  return (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={`px-5 py-2.5 text-sm transition-all cursor-pointer border-r border-[#D0D5DD] last:border-r-0 ${activeTab === tab
                        ? 'bg-[#E4E7EC] text-[#101828] font-medium'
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
            <div className="flex items-center gap-2">
              <AuditLogToolbarButton onClick={openLogs} />
              <div className="flex items-center gap-3">
                <div className="w-52 shrink-0">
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
                <div className="w-48 shrink-0">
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
                  className="group inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-neutral-200 text-[#344054] hover:bg-neutral-50 font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer shadow-sm shrink-0"
                >
                  <svg
                    className="w-4.5 h-4.5 text-slate-500 group-hover:rotate-180 transition-transform duration-500 ease-out"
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
            </div>
          }
        />
      )}

      <ConfirmationModal
        variant="danger"
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDeleteJob()}
        title="Delete Inspection Job"
        message={`This will permanently delete inspection job **${deleteTarget?.displayId ?? ''}** for vehicle **${deleteTarget?.vehicle ?? ''}**. **This action cannot be undone.**`}
        confirmText="Yes, Delete"
        isSubmitting={deleting}
      />
    </div>
  );
};

export default JobManagementPage;
