import { toast } from 'sonner';
import React, { useState, useMemo, useRef, useEffect } from 'react';

import { cn } from '@/utils/cn';
import type { ColumnDef } from '@/types/ui.interfaces';
import { useAnprCaptures } from '../hooks/useAnprCaptures';
import { shouldShowApiErrorToast } from '@/lib/apiResponse';
import { MASTER_LOOKUP_PRESETS, useMasterLookups } from '@/hooks/useMasterLookups';

import { useIntake } from '@/features/intake/IntakeContext';
import { useRopVerifications } from '@/features/rop/hooks/useRopVerifications';
import {
  buildAnprCapturePayload,
  emptyAnprCaptureForm,
  type AnprCaptureFormState
} from '@/features/anpr/buildAnprCapturePayload';

import { DataTable } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SideDrawer, RequiredStar } from '@/components/ui/SideDrawer';

const fieldClass =
  'w-full rounded-[10px] border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-800 outline-none focus:border-neutral-400';
const labelClass = 'mb-1.5 block text-[13px] font-semibold text-neutral-600';

function nowLocalDateTime(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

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
  const [anprForm, setAnprForm] = useState<AnprCaptureFormState>(emptyAnprCaptureForm);
  const [activeDropdownId, setActiveDropdownId] = useState<string | null>(null);

  const updateAnprForm = <K extends keyof AnprCaptureFormState>(key: K, value: AnprCaptureFormState[K]) => setAnprForm((prev) => ({ ...prev, [key]: value }));

  const intake = useIntake();
  const { cameras, lines } = useMasterLookups({ include: MASTER_LOOKUP_PRESETS.anpr });
  const anpr = useAnprCaptures({ enabled: activeTab === 'ANPR capture' });
  const rop = useRopVerifications({ enabled: activeTab === 'ROP verification' });

  // Lines belonging to the centre the selected camera is configured under
  // (camera → line → centre). Empty until a camera is chosen.
  const selectedCamera = useMemo(
    () => cameras.find((c) => c.id === anprForm.cameraId),
    [cameras, anprForm.cameraId],
  );
  const cameraCentreId = selectedCamera?.line?.centre_id;
  const lineOptions = useMemo(
    () =>
      lines
        .filter((l) => l.centre_id === cameraCentreId && l.status === 'Active')
        .map((l) => ({ label: `${l.name} (${l.code})`, value: l.id })),
    [lines, cameraCentreId],
  );

  const openCreateDrawer = () => {
    setAnprForm({
      ...emptyAnprCaptureForm(),
      captureTime: nowLocalDateTime(),
    });
    setShowCreateModal(true);
  };

  React.useEffect(() => {
    const handleOutsideClick = () => setActiveDropdownId(null);
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, []);

  const handleCreateCapture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!anprForm.plateNumber.trim() || !anprForm.cameraId) {
      toast.error('Plate number and camera are required');
      return;
    }
    const created = await anpr.createCapture(buildAnprCapturePayload(anprForm));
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
      header: 'Plate Number',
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
      header: 'VIN No',
      accessorKey: 'chassisNo',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'insurance',
      header: 'Insurance',
      accessorKey: 'insurance',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'regExpiry',
      header: 'Reg Expiry',
      accessorKey: 'regExpiry',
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
          <div className="flex flex-row bg-white rounded-xl border border-neutral-200 overflow-hidden h-9.5 shrink-0 -ml-5">
            <button
              type="button"
              onClick={() => setActiveTab('ANPR capture')}
              className={`px-4 py-2 text-sm transition-all duration-200 cursor-pointer ${activeTab === 'ANPR capture'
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
              className={`px-4 py-2 text-sm transition-all duration-200 cursor-pointer ${activeTab === 'ROP verification'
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
              onClick={openCreateDrawer}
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

      <SideDrawer
        open={showCreateModal}
        onOpenChange={setShowCreateModal}
        size="sm"
        title="New ANPR Capture"
        showCloseButton={false}
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              disabled={anpr.isSubmitting}
              className="px-6 py-2 border border-red-500 text-red-500 hover:bg-red-50 font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="new-anpr-capture-form"
              disabled={anpr.isSubmitting}
              className="px-6 py-2 bg-[#1f2937] hover:bg-[#111827] text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer disabled:opacity-60 shadow-sm"
            >
              {anpr.isSubmitting ? 'Creating…' : 'Create'}
            </button>
          </>
        }
      >
        <form id="new-anpr-capture-form" onSubmit={handleCreateCapture} className="flex flex-col gap-4 pt-2.5">
          <div className="text-left">
            <label className={labelClass}>Plate Number <RequiredStar /></label>
            <input
              className={fieldClass}
              value={anprForm.plateNumber}
              onChange={(e) => updateAnprForm('plateNumber', e.target.value)}
              placeholder="e.g. 1234 A"
              required
            />
          </div>

          <div className="text-left">
            <label className={labelClass}>Camera <RequiredStar /></label>
            <CustomSelect
              label="Select Camera"
              value={anprForm.cameraId}
              onChange={(val) => setAnprForm((prev) => ({ ...prev, cameraId: val, lineId: '' }))}
              options={cameras.map((c) => ({
                label: `${c.camera_name} (${c.code})`,
                value: c.id,
              }))}
            />
          </div>

          <div className="text-left">
            <label className={labelClass}>Capture Time <RequiredStar /></label>
            <input
              type="datetime-local"
              className={fieldClass}
              value={anprForm.captureTime}
              onChange={(e) => updateAnprForm('captureTime', e.target.value)}
              required
            />
          </div>

          <div className="text-left">
            <label className={labelClass}>Plate Confidence (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              className={fieldClass}
              value={anprForm.plateConfidence}
              onChange={(e) => updateAnprForm('plateConfidence', e.target.value)}
              placeholder="e.g. 95.5"
            />
          </div>

          <div className="text-left">
            <label className={labelClass}>Line</label>
            <CustomSelect
              label={anprForm.cameraId ? 'Select Line' : 'Select a camera first'}
              value={anprForm.lineId}
              onChange={(val) => updateAnprForm('lineId', val)}
              options={lineOptions}
            />
          </div>

          <div className="text-left">
            <label className={labelClass}>Direction</label>
            <input
              className={fieldClass}
              value={anprForm.direction}
              onChange={(e) => updateAnprForm('direction', e.target.value)}
              placeholder="e.g. forward"
            />
          </div>

          <div className="text-left">
            <label className={labelClass}>Plate Color</label>
            <input
              className={fieldClass}
              value={anprForm.plateColor}
              onChange={(e) => updateAnprForm('plateColor', e.target.value)}
              placeholder="e.g. White"
            />
          </div>

          <div className="text-left">
            <label className={labelClass}>Vehicle Type</label>
            <input
              className={fieldClass}
              value={anprForm.vehicleType}
              onChange={(e) => updateAnprForm('vehicleType', e.target.value)}
              placeholder="e.g. Sedan"
            />
          </div>

          <div className="text-left">
            <label className={labelClass}>Vehicle Color</label>
            <input
              className={fieldClass}
              value={anprForm.vehicleColor}
              onChange={(e) => updateAnprForm('vehicleColor', e.target.value)}
              placeholder="e.g. Black"
            />
          </div>
        </form>
      </SideDrawer>
    </div>
  );
};

export default VehicleRecordsPage;
