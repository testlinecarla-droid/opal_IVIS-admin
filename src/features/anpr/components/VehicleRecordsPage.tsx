import React, { useState, useMemo, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import { shouldShowApiErrorToast } from '@/lib/apiResponse';
import { buildAnprCapturePayload } from '@/features/anpr/buildAnprCapturePayload';
import { useAnprCaptures } from '../hooks/useAnprCaptures';
import { useRopVerifications } from '@/features/rop/hooks/useRopVerifications';
import { useIntake } from '@/features/intake/IntakeContext';
import { MASTER_LOOKUP_PRESETS, useMasterLookups } from '@/hooks/useMasterLookups';
import { DataTable } from '@/components/ui/DataTable';
import type { ColumnDef } from '@/types/ui.interfaces';
import { cn } from '@/utils/cn';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { RequiredStar } from '@/components/ui/SideDrawer';

function CustomSelect({ label, options, value, onChange }: {
  label: string;
  options: { label: string, value: string }[];
  value: string;
  onChange: (val: string) => void;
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

  const selectedOption = options.find(opt => opt.value === value);

  return (
    <div className="relative w-full text-left" ref={ref}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between w-full bg-white border border-[#d0d5dd] text-[#101828] text-sm font-normal rounded-xl px-3.5 py-2.5 hover:bg-neutral-50 transition-all shadow-sm cursor-pointer"
      >
        <span className={cn('truncate', !selectedOption && 'italic font-normal text-slate-400')}>{selectedOption ? selectedOption.label : label}</span>
        <svg className="w-4 h-4 ml-2 text-gray-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute left-0 mt-1.5 w-full bg-white border border-neutral-200 rounded-xl shadow-lg py-1.5 z-50 animate-fadeInMenu text-left max-h-60 overflow-y-auto">
          {options.map(opt => {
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
                  "flex items-center justify-between w-full px-4 py-2.5 text-sm font-semibold cursor-pointer transition-colors text-left first:rounded-t-xl last:rounded-b-xl",
                  isSelected ? "bg-neutral-100 text-[#101828]" : "text-[#344054] hover:bg-neutral-50"
                )}
              >
                <span>{opt.label}</span>
                {isSelected && (
                  <svg className="w-4 h-4 text-neutral-800" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const VehicleRecordsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'ANPR capture' | 'ROP verification'>('ANPR capture');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [plateNumber, setPlateNumber] = useState('');
  const [cameraId, setCameraId] = useState('');
  const [activeDropdownId, setActiveDropdownId] = useState<string | null>(null);

  const intake = useIntake();
  const { cameras } = useMasterLookups({ include: MASTER_LOOKUP_PRESETS.anpr });
  const anpr = useAnprCaptures({ enabled: activeTab === 'ANPR capture' });
  const rop = useRopVerifications({ enabled: activeTab === 'ROP verification' });

  React.useEffect(() => {
    if (cameras.length && !cameraId) {
      setCameraId(cameras[0].id);
    }
  }, [cameras, cameraId]);

  React.useEffect(() => {
    const handleOutsideClick = () => setActiveDropdownId(null);
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, []);

  const handleCreateCapture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plateNumber.trim() || !cameraId) {
      toast.error('Plate number and camera are required');
      return;
    }
    const created = await anpr.createCapture(buildAnprCapturePayload(plateNumber.trim(), cameraId));
    if (created) {
      intake.setFromAnpr(created);
      toast.success('ANPR capture created — ROP processed automatically');
      setShowCreateModal(false);
    } else if (shouldShowApiErrorToast(anpr.error)) {
      toast.error(anpr.error!);
    }
  };

  const records = anpr.items;
  const ropItems = rop.items;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const anprColumns = useMemo<ColumnDef<any>[]>(() => [
    {
      id: 'plate',
      header: 'Plate',
      accessorKey: 'plate',
      cell: ({ value }) => <span className="font-bold text-gray-900">{value}</span>,
      enableSorting: true,
      enableHiding: false,
    },
    {
      id: 'captureTime',
      header: 'Capture Time',
      accessorKey: 'captureTime',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'cameraId',
      header: 'Camera',
      accessorKey: 'cameraId',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'confidence',
      header: 'Confidence',
      accessorKey: 'confidence',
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
    {
      id: 'action',
      header: 'Action',
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => (
        <div className="relative text-right" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActiveDropdownId(activeDropdownId === row.id ? null : row.id);
            }}
            className="text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100"
          >
            ⋮
          </button>
          {activeDropdownId === row.id && (
            <div className="absolute right-0 mt-1 w-36 bg-white border border-gray-200 rounded-lg shadow-lg py-1 z-10 text-[13px] text-left">
              <button
                type="button"
                className="w-full text-left px-3 py-1.5 hover:bg-gray-50"
                onClick={() => {
                  intake.setFromAnpr(row.raw);
                  toast.success('Capture linked to intake session');
                  setActiveDropdownId(null);
                }}
              >
                Use for intake
              </button>
              <button
                type="button"
                className="w-full text-left px-3 py-1.5 hover:bg-red-50 text-red-600"
                onClick={async () => {
                  if (window.confirm(`Delete capture ${row.plate}?`)) {
                    const ok = await anpr.removeCapture(row.id);
                    if (ok) toast.success('Deleted');
                    else if (shouldShowApiErrorToast(anpr.error)) toast.error(anpr.error!);
                  }
                  setActiveDropdownId(null);
                }}
              >
                Delete
              </button>
            </div>
          )}
        </div>
      ),
    },
  ], [activeDropdownId, intake, anpr]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ropColumns = useMemo<ColumnDef<any>[]>(() => [
    {
      id: 'owner',
      header: 'Owner',
      accessorKey: 'owner',
      cell: ({ value }) => <span className="font-semibold text-gray-900">{value}</span>,
      enableSorting: true,
      enableHiding: false,
    },
    {
      id: 'make',
      header: 'Make',
      accessorKey: 'make',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'model',
      header: 'Model',
      accessorKey: 'model',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'regNo',
      header: 'Reg No',
      accessorKey: 'regNo',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'chassisNo',
      header: 'Chassis No',
      accessorKey: 'chassisNo',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'fetchStatus',
      header: 'Fetch Status',
      accessorKey: 'fetchStatus',
      cell: ({ value }) => <StatusBadge status={String(value)} />,
      enableSorting: true,
    },
  ], []);

  React.useEffect(() => {
    if (shouldShowApiErrorToast(anpr.error)) {
      toast.error(anpr.error!);
    }
  }, [anpr.error]);

  React.useEffect(() => {
    if (shouldShowApiErrorToast(rop.error)) {
      toast.error(rop.error!);
    }
  }, [rop.error]);

  return (
    <div className="w-full flex flex-col relative">
      <DataTable
        loading={activeTab === 'ANPR capture' ? anpr.isLoading : rop.isLoading}
        data={activeTab === 'ANPR capture' ? records : ropItems}
        columns={activeTab === 'ANPR capture' ? anprColumns : ropColumns}
        showColumnVisibility={false}
        searchPlaceholder="Search By"
        animatedSearchHints={['Plate', 'Camera', 'Status']}
        leftElement={
          <div className="flex flex-row bg-white rounded-xl border border-neutral-200 overflow-hidden h-9.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('ANPR capture')}
              className={`px-4 py-2 text-sm transition-all duration-200 cursor-pointer ${
                activeTab === 'ANPR capture'
                  ? 'font-semibold text-gray-900 bg-neutral-50'
                  : 'font-medium text-gray-500 bg-white hover:bg-neutral-50'
              }`}
              style={{ whiteSpace: 'nowrap' }}
            >
              ANPR capture
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ROP verification')}
              className={`px-4 py-2 text-sm transition-all duration-200 cursor-pointer ${
                activeTab === 'ROP verification'
                  ? 'font-semibold text-gray-900 bg-neutral-50'
                  : 'font-medium text-gray-500 bg-white hover:bg-neutral-50'
              }`}
              style={{ whiteSpace: 'nowrap' }}
            >
              ROP verification
            </button>
          </div>
        }
        rightElement={
          activeTab === 'ANPR capture' ? (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#101828] hover:bg-neutral-800 text-white font-semibold text-[13.5px] rounded-xl transition-all cursor-pointer shadow-sm disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5H4.5" />
              </svg>
              <span>New ANPR Capture</span>
            </button>
          ) : undefined
        }
      />

      {showCreateModal && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-black/35">
          <form
            onSubmit={handleCreateCapture}
            className="bg-white rounded-xl p-6 w-full max-w-md shadow-xl border border-gray-100 overflow-visible"
          >
            <h3 className="text-lg font-bold text-gray-900 mb-4">New ANPR Capture</h3>
            <label className="block text-sm font-semibold text-gray-600 mb-1">Plate number <RequiredStar /></label>
            <input
              className="w-full border border-gray-300 rounded-lg px-3 py-2 mb-3 text-sm"
              value={plateNumber}
              onChange={(e) => setPlateNumber(e.target.value)}
              required
            />
            <label className="block text-sm font-semibold text-gray-600 mb-1">Camera <RequiredStar /></label>
            <div className="mb-4">
              <CustomSelect
                label="Select Camera"
                value={cameraId}
                onChange={(val) => setCameraId(val)}
                options={cameras.map((c) => ({
                  label: `${c.camera_name} (${c.code})`,
                  value: c.id,
                }))}
              />
            </div>
            <p className="text-xs text-gray-500 mb-4">Simulated ROP and vehicle record upsert will run automatically.</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 text-sm border border-gray-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={anpr.isSubmitting}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#1e293b] rounded-lg disabled:opacity-50"
              >
                {anpr.isSubmitting ? 'Creating…' : 'Create'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default VehicleRecordsPage;
