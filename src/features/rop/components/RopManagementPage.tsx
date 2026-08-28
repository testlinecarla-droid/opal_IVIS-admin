import React, { useState, useMemo, useEffect } from 'react';
import { toast } from 'sonner';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { shouldShowApiErrorToast, getApiErrorMessage } from '@/lib/apiResponse';
import { useRopVerifications } from '../hooks/useRopVerifications';
import { ropVerificationService } from '../api/rop.api';
import type { RopVerificationListItem } from '../types';
import { jobService } from '@/features/jobs/api/jobs.api';
import { toJobListItem } from '@/features/jobs/mappers';
import type { JobListItem } from '@/features/jobs/types';
import { ROUTES } from '@/constants/routes';
import { DataTable } from '@/components/ui/DataTable';
import { SideDrawer } from '@/components/ui/SideDrawer';
import type { ColumnDef } from '@/types/ui.interfaces';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatDateTime } from '@/utils/format';
import {
  AuditLogToolbarButton,
  EntityAuditLogView,
  useEntityAuditLogToggle,
} from '@/features/audit-logs/hooks/useEntityAuditLogToggle';

const RopManagementPage: React.FC = () => {
  const router = useRouter();
  const { showLogs, openLogs, closeLogs } = useEntityAuditLogToggle();
  const [activeTab, setActiveTab] = useState<'Vehicle Fetch' | 'Job Submission'>('Vehicle Fetch');
  const rop = useRopVerifications();
  const [selectedItem, setSelectedItem] = useState<RopVerificationListItem | null>(null);

  const [jobs, setJobs] = useState<JobListItem[]>([]);
  const [jobsLoading, setJobsLoading] = useState(false);

  useEffect(() => {
    rop.setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  useEffect(() => {
    if (shouldShowApiErrorToast(rop.error)) {
      toast.error(rop.error!);
    }
  }, [rop.error]);

  // Job Submission — real submitted jobs, not derived from ROP verification rows.
  useEffect(() => {
    if (activeTab !== 'Job Submission') return;
    let active = true;
    setJobsLoading(true);
    jobService
      .getAll({ page: 1, limit: 100, sortBy: 'created_at', sortOrder: 'DESC' })
      .then((result) => {
        if (!active) return;
        setJobs(result.data.map(toJobListItem));
      })
      .catch((err) => toast.error(getApiErrorMessage(err, 'Failed to load submitted jobs')))
      .finally(() => {
        if (active) setJobsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab]);

  // Manual recovery for a Failed lookup. The sweep retries these on its own
  // every couple of minutes, but an operator standing next to the car should
  // not have to wait for the next pass.
  const [refetchingId, setRefetchingId] = useState<string | null>(null);
  const handleRefetch = async (id: string, plate: string): Promise<void> => {
    setRefetchingId(id);
    try {
      const updated = await ropVerificationService.refetch(id);
      if (updated.fetch_status === 'Fetched') {
        toast.success(`ROP verified for ${plate}.`);
      } else {
        toast.error(`ROP still has no usable record for ${plate}.`);
      }
      void rop.refetch();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'ROP re-fetch failed'));
    } finally {
      setRefetchingId(null);
    }
  };

  const vehicleFetchRows = useMemo(
    () =>
      rop.items.map((item) => ({
        plate_number: item.regNo,
        plate_color: item.plateColor,
        customer_name: item.owner,
        status: item.fetchStatus === 'Fetched' ? 'Success' : 'Failed',
        // The real moment we fetched from ROP — falls back to record-creation
        // time for legacy rows that predate fetched_at being tracked.
        requested_time: item.raw.fetched_at ? item.fetchedAt : formatDateTime(item.raw.created_at),
        item,
      })),
    [rop.items],
  );

  type VehicleFetchRow = (typeof vehicleFetchRows)[number];

  const vehicleFetchColumns: ColumnDef<VehicleFetchRow>[] = [
    {
      id: 'customer_name',
      header: 'Customer Name',
      accessorKey: 'customer_name',
      cell: ({ value }) => <span className="font-semibold text-gray-900">{value}</span>,
      enableSorting: true,
      enableHiding: false,
    },
    {
      id: 'plate_number',
      header: 'Plate Number',
      accessorKey: 'plate_number',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'plate_color',
      header: 'Plate Color',
      accessorKey: 'plate_color',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'status',
      header: 'Response Status',
      accessorKey: 'status',
      cell: ({ value }) => <StatusBadge status={String(value)} />,
      enableSorting: true,
    },
    {
      id: 'requested_time',
      header: 'Requested Time',
      accessorKey: 'requested_time',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'refetch',
      header: '',
      enableSorting: false,
      enableHiding: false,
      // Pending is the state ROP leaves behind when it had no record for the
      // plate, and nothing retries those — the sweep only re-attempts Failed.
      // Hiding the button on them left the row with no way forward at all.
      cell: ({ row }) =>
        row.item.raw.fetch_status !== 'Fetched' ? (
          <button
            type="button"
            disabled={refetchingId === row.item.raw.id}
            onClick={(e) => {
              e.stopPropagation();
              void handleRefetch(row.item.raw.id, row.plate_number);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-2.5 py-1 text-[12.5px] font-semibold text-gray-600 transition-colors hover:bg-neutral-50 disabled:opacity-60 cursor-pointer"
            title="Re-run the ROP lookup for this plate"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refetchingId === row.item.raw.id ? 'animate-spin' : ''}`}
            />
            Re-fetch
          </button>
        ) : null,
    },
  ];

  const jobSubmissionColumns: ColumnDef<JobListItem>[] = [
    {
      id: 'displayId',
      header: 'Job Id',
      accessorKey: 'displayId',
      cell: ({ value }) => <span className="font-semibold text-gray-900">{value}</span>,
      enableSorting: true,
      enableHiding: false,
    },
    {
      id: 'customer',
      header: 'Customer Name',
      accessorKey: 'customer',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'vehicle',
      header: 'Plate Number',
      accessorKey: 'vehicle',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'rawStatus',
      header: 'Job Status',
      accessorKey: 'rawStatus',
      cell: ({ value }) => <StatusBadge status={String(value)} />,
      enableSorting: true,
    },
    {
      id: 'created',
      header: 'Created Time',
      accessorKey: 'created',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            router.push(ROUTES.JOB_DETAIL.replace(':id', row.id));
          }}
          className="p-1.5 hover:bg-gray-100 text-gray-500 hover:text-gray-900 rounded-lg transition-colors cursor-pointer"
          title="Open job card"
        >
          <ArrowRight className="w-4 h-4" />
        </button>
      ),
    },
  ];

  const tabToggle = (
    <div className="flex flex-row bg-white rounded-lg border border-neutral-200 overflow-hidden h-9.5 shrink-0">
      {(['Vehicle Fetch', 'Job Submission'] as const).map((tab) => {
        return (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm cursor-pointer transition-all duration-200 ${activeTab === tab
              ? 'font-bold bg-[#E4E7EC] text-[#101828]'
              : 'font-medium text-[#475467] bg-white hover:bg-neutral-50'
              }`}
            style={{ whiteSpace: 'nowrap' }}
          >
            {tab}
          </button>
        );
      })}
    </div>
  );

  const auditLogButton = (
    <div className="flex items-center gap-2">
      <AuditLogToolbarButton onClick={openLogs} />
    </div>
  );

  return (
    <div className="w-full flex flex-col relative">
      {showLogs ? (
        <EntityAuditLogView entityType="RopVerification" onBack={closeLogs} />
      ) : activeTab === 'Vehicle Fetch' ? (
        <DataTable
          loading={rop.isLoading}
          data={vehicleFetchRows}
          columns={vehicleFetchColumns}
          onRowClick={(row: VehicleFetchRow) => setSelectedItem(row.item)}
          showColumnVisibility={false}
          searchPlaceholder="Search By"
          animatedSearchHints={['Status', 'Plate']}
          leftElement={tabToggle}
          rightElement={auditLogButton}
        />
      ) : (
        <DataTable
          loading={jobsLoading}
          data={jobs}
          columns={jobSubmissionColumns}
          onRowClick={(row: JobListItem) => router.push(ROUTES.JOB_DETAIL.replace(':id', row.id))}
          showColumnVisibility={false}
          searchPlaceholder="Search By"
          animatedSearchHints={['Customer', 'Plate', 'Status']}
          leftElement={tabToggle}
          rightElement={auditLogButton}
        />
      )}

      <SideDrawer
        open={!!selectedItem}
        onOpenChange={(open) => { if (!open) setSelectedItem(null); }}
        title="ROP Fetch Details"
        size="md"
      >
        {selectedItem && (
          <div className="flex flex-col gap-5 p-1 text-left mt-2.5">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs font-semibold text-gray-500">Customer Name</p>
                <p className="font-semibold text-gray-900">{selectedItem.owner}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-500">Plate Number</p>
                <p className="font-semibold text-gray-900">{selectedItem.regNo}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-500">Plate Color</p>
                <p className="font-semibold text-gray-900">{selectedItem.plateColor}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-500">Response Status</p>
                <StatusBadge status={selectedItem.fetchStatus === 'Fetched' ? 'Success' : selectedItem.fetchStatus} />
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-500">Requested Time</p>
                <p className="font-semibold text-gray-900">{selectedItem.fetchedAt}</p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-gray-500 mb-2">Raw API Response (proof of lookup)</p>
              {selectedItem.rawResponse ? (
                <pre className="bg-slate-950 text-slate-50 border border-slate-800 rounded-xl p-4 overflow-auto max-h-96 font-mono text-[11px] leading-relaxed text-left whitespace-pre-wrap select-text">
                  {JSON.stringify(selectedItem.rawResponse, null, 2)}
                </pre>
              ) : (
                <p className="text-xs text-gray-400 italic border border-dashed border-gray-200 rounded-xl p-4 text-center">
                  No raw response stored for this record — either it was entered manually, or it predates the ROP API integration being wired up.
                </p>
              )}
            </div>
          </div>
        )}
      </SideDrawer>
    </div>
  );
};

export default RopManagementPage;
