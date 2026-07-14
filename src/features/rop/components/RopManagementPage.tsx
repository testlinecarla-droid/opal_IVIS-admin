import React, { useState, useMemo, useEffect } from 'react';
import { toast } from 'sonner';
import { shouldShowApiErrorToast } from '@/lib/apiResponse';
import { useRopVerifications } from '../hooks/useRopVerifications';
import { DataTable } from '@/components/ui/DataTable';
import type { ColumnDef } from '@/types/ui.interfaces';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatDateTime } from '@/utils/format';
import {
  AuditLogToolbarButton,
  EntityAuditLogView,
  useEntityAuditLogToggle,
} from '@/features/audit-logs/hooks/useEntityAuditLogToggle';

const RopManagementPage: React.FC = () => {
  const { showLogs, openLogs, closeLogs } = useEntityAuditLogToggle();
  const [activeTab, setActiveTab] = useState<'Vehicle Fetch' | 'Job Submission'>('Vehicle Fetch');
  const rop = useRopVerifications();

  useEffect(() => {
    rop.setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  useEffect(() => {
    if (shouldShowApiErrorToast(rop.error)) {
      toast.error(rop.error!);
    }
  }, [rop.error]);

  const rawData = useMemo(() => {
    return activeTab === 'Vehicle Fetch'
      ? rop.items.map((item) => ({
        job_id: `ROP-${item.raw.rop_verification_id}`,
        plate_number: item.regNo,
        customer_name: item.owner,
        status: item.fetchStatus === 'Fetched' ? 'Success' : 'Failed',
        requested_time: formatDateTime(item.raw.created_at),
      }))
      : rop.items.map((item) => ({
        job_id: `JOB-${item.raw.rop_verification_id + 1999}`,
        request_time: formatDateTime(item.raw.created_at),
        response_message: item.fetchStatus === 'Fetched' ? 'OK - 200' : 'Failed to fetch',
        status: item.fetchStatus === 'Fetched' ? 'Success' : 'Failed',
      }));
  }, [activeTab, rop.items]);

  type RopRow = {
    job_id: string;
    status: string;
    plate_number?: string;
    customer_name?: string;
    requested_time?: string;
    request_time?: string;
    response_message?: string;
  };

  const columns = useMemo<ColumnDef<RopRow>[]>(() => {
    if (activeTab === 'Vehicle Fetch') {
      return [
        {
          id: 'job_id',
          header: 'Job Id',
          accessorKey: 'job_id',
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
          id: 'customer_name',
          header: 'Customer Name',
          accessorKey: 'customer_name',
          cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
          enableSorting: true,
        },
        {
          id: 'status',
          header: 'Job Status',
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
      ];
    } else {
      return [
        {
          id: 'job_id',
          header: 'Job ID',
          accessorKey: 'job_id',
          cell: ({ value }) => <span className="font-semibold text-gray-900">{value}</span>,
          enableSorting: true,
          enableHiding: false,
        },
        {
          id: 'request_time',
          header: 'Request Time',
          accessorKey: 'request_time',
          cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
          enableSorting: true,
        },
        {
          id: 'response_message',
          header: 'Response Message',
          accessorKey: 'response_message',
          cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
          enableSorting: true,
        },
        {
          id: 'status',
          header: 'Status',
          accessorKey: 'status',
          cell: ({ value }) => <StatusBadge status={String(value)} />,
          enableSorting: true,
        },
      ];
    }
  }, [activeTab]);

  return (
    <div className="w-full flex flex-col relative">
      {showLogs ? (
        <EntityAuditLogView entityType="RopVerification" onBack={closeLogs} />
      ) : (
        <DataTable
          loading={rop.isLoading}
          data={rawData}
          columns={columns}
          showColumnVisibility={false}
          searchPlaceholder="Search By"
          animatedSearchHints={['Message', 'Status', 'ID']}
          leftElement={
            <div className="flex flex-row bg-white rounded-lg border border-neutral-200 overflow-hidden h-9.5 shrink-0 -ml-5">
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
          }
          rightElement={
            <div className="flex items-center gap-2">
              <AuditLogToolbarButton onClick={openLogs} />
            </div>
          }
        />
      )}
    </div>
  );
};

export default RopManagementPage;
