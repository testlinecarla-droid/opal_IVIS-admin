import React, { useState, useMemo, useEffect } from 'react';
import { toast } from 'sonner';
import { shouldShowApiErrorToast } from '@/lib/apiResponse';
import { useRopVerifications } from '../hooks/useRopVerifications';
import { DataTable } from '@/components/ui/DataTable';
import type { ColumnDef } from '@/types/ui.interfaces';
import { StatusBadge } from '@/components/ui/StatusBadge';

const RopManagementPage: React.FC = () => {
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
          id: `ROP-${item.raw.rop_verification_id}`,
          time: item.raw.created_at.slice(0, 16).replace('T', ' '),
          message: `${item.fetchStatus} — ${item.regNo} (${item.owner})`,
          status: item.fetchStatus === 'Fetched' ? 'Success' : 'Failed',
        }))
      : [];
  }, [activeTab, rop.items]);

  type RopRow = { id: string; time: string; message: string; status: string };
  const columns = useMemo<ColumnDef<RopRow>[]>(() => [
    {
      id: 'id',
      header: 'ID',
      accessorKey: 'id',
      cell: ({ value }) => <span className="font-semibold text-gray-900">{value}</span>,
      enableSorting: true,
      enableHiding: false,
    },
    {
      id: 'time',
      header: 'Time',
      accessorKey: 'time',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'message',
      header: 'Message',
      accessorKey: 'message',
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
  ], []);

  return (
    <div className="w-full flex flex-col relative">
      <DataTable
        loading={activeTab === 'Vehicle Fetch' ? rop.isLoading : false}
        data={rawData}
        columns={columns}
        showColumnVisibility={false}
        searchPlaceholder="Search By"
        animatedSearchHints={['Message', 'Status', 'ID']}
        leftElement={
          <div className="flex flex-row bg-white rounded-xl border border-neutral-200 overflow-hidden h-9.5 shrink-0">
            {(['Vehicle Fetch', 'Job Submission'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 text-sm cursor-pointer transition-all duration-200 ${
                  activeTab === tab ? 'font-semibold bg-neutral-50 text-gray-900' : 'text-gray-500 hover:bg-neutral-50'
                }`}
                style={{ whiteSpace: 'nowrap' }}
              >
                {tab}
              </button>
            ))}
          </div>
        }
      />
    </div>
  );
};

export default RopManagementPage;
