'use client';

import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';

import { PermissionGate } from '@/components/PermissionGate';

import { ROUTES } from '@/constants/routes';
import { PERMISSIONS } from '@/constants/permissions';

import { useJobs } from '../hooks/useJobs';
import { MASTER_LOOKUP_PRESETS, useMasterLookups } from '@/hooks/useMasterLookups';

import { CapturedImage } from '@/types/job.interface';
import type { ApiAdminPc } from '@/types/admin-pc.interface';

import type { JobTabFilter, JobListItem } from '../types';
import type { ApiJob, JobStatus } from '@/types/job.interface';
import { DataTable } from '@/components/ui/DataTable';
import { SideDrawer, RequiredStar } from '@/components/ui/SideDrawer';

import { cn } from '@/utils/cn';
import { jobService } from '@/features/jobs/api/jobs.api';
import { masterService } from '@/features/masters/api/masters.api';

import { getApiErrorMessage } from '@/lib/apiResponse';
import { buildCreateJobPayload, validateNewJobForm } from '../buildNewJobPayload';
import { filterAdminPcsForJobForm, isActiveMasterRecord } from '../adminPcFilters';



function revokeCapturedImageUrls(images: CapturedImage[]) {
  images.forEach((img) => URL.revokeObjectURL(img.previewUrl));
}

function formatImageDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    timeZone: 'Asia/Muscat',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = Math.round(bytes / 1024);
  return `${kb} KB`;
}

function ImageFileActions({
  imageId,
  isExpanded,
  onView,
  onDelete,
}: {
  imageId: string;
  isExpanded: boolean;
  onView: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open]);

  return (
    <div
      ref={containerRef}
      className="relative z-20 shrink-0"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'flex h-8 w-8 flex-none items-center justify-center rounded-lg border transition-all cursor-pointer',
          open
            ? 'border-neutral-300 bg-neutral-100 text-neutral-700 shadow-sm'
            : 'border-transparent text-neutral-400 hover:border-neutral-200 hover:bg-neutral-50 hover:text-neutral-600'
        )}
        aria-label="Image options"
        aria-expanded={open}
      >
        <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
          <circle cx="12" cy="5" r="1.5" />
          <circle cx="12" cy="12" r="1.5" />
          <circle cx="12" cy="19" r="1.5" />
        </svg>
      </button>

      {open && (
        <div className="absolute bottom-full right-0 z-50 mb-2 w-44 overflow-hidden rounded-xl border border-neutral-200 bg-white p-1 shadow-[0_12px_40px_rgba(15,23,42,0.14)]">
          {!isExpanded && (
            <>
              <button
                type="button"
                onClick={() => {
                  onView(imageId);
                  setOpen(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[13px] font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 cursor-pointer"
              >
                <svg
                  className="h-4 w-4 text-neutral-500"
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
                View Image
              </button>
              <div className="my-1 h-px bg-neutral-100" />
            </>
          )}
          <button
            type="button"
            onClick={() => {
              onDelete(imageId);
              setOpen(false);
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[13px] font-semibold text-rose-600 transition-colors hover:bg-rose-50 cursor-pointer"
          >
            <svg
              className="h-4 w-4"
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
            Delete Image
          </button>
        </div>
      )}
    </div>
  );
}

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
  const [showNewJobModal, setShowNewJobModal] = useState(false);
  const [isCreatingJob, setIsCreatingJob] = useState(false);

  // Load master lookups dynamically
  const { centres, lines, adminPcs } = useMasterLookups({
    include: MASTER_LOOKUP_PRESETS.jobs,
  });
  const activeCentres = (centres || []).filter((c) => c.status === 'Active');
  const activeLines = (lines || []).filter((l) => l.status === 'Active');
  const activeAdminPcs = (adminPcs || []).filter((p) => isActiveMasterRecord(p.status));
  const [lineScopedAdminPcs, setLineScopedAdminPcs] = useState<ApiAdminPc[] | null>(null);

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

  // Form states for New Job
  const [newCustomer, setNewCustomer] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCenterCode, setNewCenterCode] = useState('');
  const [newLine, setNewLine] = useState('');
  const [newAdminPc, setNewAdminPc] = useState('');
  const [newVehicleNo, setNewVehicleNo] = useState('');
  const [newVin, setNewVin] = useState('');
  const [newMulkiyaId, setNewMulkiyaId] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentType, setPaymentType] = useState<'Paid' | 'FOC'>('Paid');
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'UPI' | 'Card'>('Cash');
  const [capturedImages, setCapturedImages] = useState<CapturedImage[]>([]);
  const [expandedImageId, setExpandedImageId] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const capturedImagesRef = useRef<CapturedImage[]>([]);

  useEffect(() => {
    capturedImagesRef.current = capturedImages;
  }, [capturedImages]);

  useEffect(() => {
    return () => revokeCapturedImageUrls(capturedImagesRef.current);
  }, []);

  const selectedCentre = activeCentres.find((c) => c.code === newCenterCode);
  const filteredLines = selectedCentre
    ? activeLines.filter((l) => l.centre_id === selectedCentre.id)
    : activeLines;

  const selectedLine = filteredLines.find((l) => l.name === newLine);

  useEffect(() => {
    if (!showNewJobModal || !selectedLine?.id) {
      setLineScopedAdminPcs(null);
      return;
    }

    let cancelled = false;

    const loadAdminPcsForLine = async () => {
      try {
        const result = await masterService.pcs.getAll({
          line_id: selectedLine.id,
          limit: 1000,
          page: 1,
        });
        if (cancelled) return;
        setLineScopedAdminPcs(
          result.data.filter((p) => isActiveMasterRecord(p.status)),
        );
      } catch {
        if (!cancelled) setLineScopedAdminPcs(null);
      }
    };

    void loadAdminPcsForLine();

    return () => {
      cancelled = true;
    };
  }, [showNewJobModal, selectedLine?.id]);

  const filteredAdminPcs = useMemo(() => {
    const source =
      lineScopedAdminPcs && lineScopedAdminPcs.length > 0
        ? lineScopedAdminPcs
        : activeAdminPcs;

    return filterAdminPcsForJobForm(source, {
      centreLines: filteredLines,
      selectedLine,
    });
  }, [lineScopedAdminPcs, activeAdminPcs, filteredLines, selectedLine]);

  const handleCenterChange = (centerCode: string) => {
    setNewCenterCode(centerCode);
    setNewLine('');
    setNewAdminPc('');
  };

  const handleLineChange = (lineName: string) => {
    setNewLine(lineName);
    setNewAdminPc('');
  };

  useEffect(() => {
    if (!newCenterCode || !newLine) return;
    const centre = activeCentres.find((c) => c.code === newCenterCode);
    if (!centre) return;
    const lineStillValid = activeLines.some(
      (l) => l.name === newLine && l.centre_id === centre.id,
    );
    if (!lineStillValid) {
      setNewLine('');
    }
  }, [newCenterCode, newLine, activeCentres, activeLines]);

  // Clear admin pc when line is cleared or no longer matches
  useEffect(() => {
    if (!newLine) {
      setNewAdminPc('');
      return;
    }
    if (newAdminPc && !filteredAdminPcs.some((p) => p.id === newAdminPc)) {
      setNewAdminPc('');
    }
  }, [filteredAdminPcs, newAdminPc, newLine]);

  const resetNewJobForm = () => {
    setNewCustomer('');
    setNewPhone('');
    setNewCenterCode('');
    setNewLine('');
    setNewAdminPc('');
    setNewVehicleNo('');
    setNewVin('');
    setNewMulkiyaId('');
    setPaymentAmount('');
    setPaymentType('Paid');
    setPaymentMode('Cash');
    setCapturedImages((prev) => {
      revokeCapturedImageUrls(prev);
      return [];
    });
    setExpandedImageId(null);
  };

  const toggleImagePreview = (id: string) => {
    setExpandedImageId((prev) => (prev === id ? null : id));
  };

  const handleOpenNewJob = () => {
    resetNewJobForm();
    setShowNewJobModal(true);
  };

  const handleImageCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;

    const newImages: CapturedImage[] = Array.from(files).map((file, index) => ({
      id: `${Date.now()}-${index}-${file.name}`,
      name: file.name || 'Images',
      size: formatFileSize(file.size),
      date: formatImageDate(new Date()),
      previewUrl: URL.createObjectURL(file),
      file,
    }));

    setCapturedImages((prev) => [...prev, ...newImages]);
    e.target.value = '';
  };

  const handleRemoveImage = (id: string) => {
    setCapturedImages((prev) => {
      const target = prev.find((img) => img.id === id);
      if (!target) return prev;
      URL.revokeObjectURL(target.previewUrl);
      return prev.filter((img) => img.id !== id);
    });
    setExpandedImageId((prev) => (prev === id ? null : prev));
    toast.success('Image removed');
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();

    const formValues = {
      customerName: newCustomer,
      phone: newPhone,
      centerCode: newCenterCode,
      lineName: newLine,
      adminPcId: newAdminPc,
      vehicleNo: newVehicleNo,
      vin: newVin,
      mulkiyaId: newMulkiyaId,
      paymentAmount,
      paymentType,
      paymentMode,
    };

    const validationError = validateNewJobForm(formValues);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    const centreId = activeCentres.find((c) => c.code === newCenterCode)?.id;
    const lineId = filteredLines.find((l) => l.name === newLine)?.id;

    setIsCreatingJob(true);
    try {
      const created = await jobService.create(
        buildCreateJobPayload(formValues, {
          centreId,
          lineId,
          adminPcId: newAdminPc || undefined,
        }),
      );

      const imageFiles = capturedImages.map((img) => img.file);
      if (imageFiles.length > 0) {
        await jobService.uploadImages(created.id, imageFiles);
      }

      toast.success(
        imageFiles.length > 0 ? 'Job and images created successfully' : 'Job created successfully',
      );
      setShowNewJobModal(false);
      resetNewJobForm();
      void jobsApi.fetchList();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create job'));
    } finally {
      setIsCreatingJob(false);
    }
  };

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
            <PermissionGate permission={PERMISSIONS.JOBS_CREATE}>
              <button
                onClick={handleOpenNewJob}
                className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#171717] hover:bg-neutral-800 text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer shadow-sm shrink-0"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 4.5v15m7.5-7.5H4.5"
                  />
                </svg>
                <span>New Job</span>
              </button>
            </PermissionGate>
          </div>
        }
      />

      {/* SideDrawer: New Job Entry Form */}
      <SideDrawer
        open={showNewJobModal}
        onOpenChange={setShowNewJobModal}
        title="Create New Job"
        size="lg"
        showCloseButton
        bodyClassName="pt-2"
        footer={
          <div className="flex items-center justify-end gap-3 w-full">
            <button
              type="button"
              onClick={() => setShowNewJobModal(false)}
              className="px-6 py-2 border border-red-500 text-red-500 hover:bg-red-50 font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="new-job-form"
              disabled={isCreatingJob}
              className="px-6 py-2 bg-[#111827] hover:bg-neutral-800 text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isCreatingJob ? 'Creating...' : 'Create Job'}
            </button>
          </div>
        }
      >
        <form
          onSubmit={handleCreateJob}
          id="new-job-form"
          className="grid min-h-full grid-cols-1 gap-8 xl:grid-cols-[1fr_auto_1fr]"
        >
          {/* Left column — Job details */}
          <div className="flex flex-col gap-3 pt-2 xl:pr-3">
            <div>
              <label className='mb-1.5 block text-[13px] font-semibold text-neutral-600'>Customer Name</label>
              <input
                type="text"
                placeholder="Enter"
                value={newCustomer}
                onChange={(e) => setNewCustomer(e.target.value)}
                className='w-full rounded-[10px] border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-800 outline-none focus:border-neutral-400 placeholder:text-neutral-400'
              />
            </div>

            <div>
              <label className='mb-1.5 block text-[13px] font-semibold text-neutral-600'>
                Phone <RequiredStar />
              </label>
              <input
                type="tel"
                placeholder="Enter"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                required
                className='w-full rounded-[10px] border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-800 outline-none focus:border-neutral-400 placeholder:text-neutral-400'
              />
            </div>

            <div>
              <label className='mb-1.5 block text-[13px] font-semibold text-neutral-600'>Center</label>
              <CustomSelect
                label="Select Center"
                value={newCenterCode}
                onChange={handleCenterChange}
                options={activeCentres.map((c) => ({ label: c.name, value: c.code }))}
              />
            </div>

            <div>
              <label className='mb-1.5 block text-[13px] font-semibold text-neutral-600'>Line</label>
              <CustomSelect
                label="Select Line"
                value={newLine}
                onChange={handleLineChange}
                disabled={!newCenterCode}
                options={filteredLines.map((l) => ({ label: l.name, value: l.name }))}
              />
            </div>

            <div>
              <label className='mb-1.5 block text-[13px] font-semibold text-neutral-600'>Admin Pc</label>
              <CustomSelect
                label={newLine ? 'Select Admin Pc' : 'Select a line first'}
                value={newAdminPc}
                onChange={setNewAdminPc}
                disabled={!newLine}
                options={filteredAdminPcs.map((p) => ({ label: p.name, value: p.id }))}
              />
            </div>

            <div>
              <label className='mb-1.5 block text-[13px] font-semibold text-neutral-600'>Vehicle No</label>
              <input
                type="text"
                placeholder="OM 0082"
                value={newVehicleNo}
                onChange={(e) => setNewVehicleNo(e.target.value)}
                className='w-full rounded-[10px] border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-800 outline-none focus:border-neutral-400 placeholder:text-neutral-400'
              />
            </div>

            <div>
              <label className='mb-1.5 block text-[13px] font-semibold text-neutral-600'>VIN No</label>
              <input
                type="text"
                placeholder="9003 30039"
                value={newVin}
                onChange={(e) => setNewVin(e.target.value)}
                className='w-full rounded-[10px] border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-800 outline-none focus:border-neutral-400 placeholder:text-neutral-400'
              />
            </div>

            <div>
              <label className='mb-1.5 block text-[13px] font-semibold text-neutral-600'>Mulkiya Id</label>
              <input
                type="text"
                placeholder="OMN 0934"
                value={newMulkiyaId}
                onChange={(e) => setNewMulkiyaId(e.target.value)}
                className='w-full rounded-[10px] border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-800 outline-none focus:border-neutral-400 placeholder:text-neutral-400'
              />
            </div>
          </div>

          <div className="hidden w-px self-stretch bg-neutral-200 xl:block" />

          {/* Right column — Payment & images */}
          <div className="flex flex-col gap-3 pt-2 xl:pr-3">
            <h3 className="text-base font-bold text-[#111827]">Add Payment</h3>

            <div>
              <label className='mb-1.5 block text-[13px] font-semibold text-neutral-600'>Amount (OMR)</label>
              <input
                type="text"
                placeholder="Enter"
                value={paymentType === 'FOC' ? '0' : paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                disabled={paymentType === 'FOC'}
                className={cn(
                  'w-full rounded-[10px] border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-800 outline-none focus:border-neutral-400 placeholder:text-neutral-400',
                  paymentType === 'FOC' && 'bg-neutral-50 text-neutral-400'
                )}
              />
            </div>

            <div>
              <label className={cn('mb-1.5 block text-[13px] font-semibold text-neutral-600', 'mb-2')}>Type</label>
              <div className="flex items-center gap-6">
                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-neutral-700">
                  <input
                    type="radio"
                    name="jobPaymentType"
                    checked={paymentType === 'Paid'}
                    onChange={() => setPaymentType('Paid')}
                    className="h-4 w-4 accent-neutral-900"
                  />
                  Paid
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-neutral-700">
                  <input
                    type="radio"
                    name="jobPaymentType"
                    checked={paymentType === 'FOC'}
                    onChange={() => setPaymentType('FOC')}
                    className="h-4 w-4 accent-neutral-900"
                  />
                  FOC
                </label>
              </div>
            </div>

            <div>
              <label className={cn('mb-1.5 block text-[13px] font-semibold text-neutral-600', 'mb-2')}>Mode</label>
              <div className="grid grid-cols-3 gap-3">
                {[
                  {
                    id: 'Cash' as const,
                    label: 'Cash',
                    icon: (
                      <svg
                        className="mb-1.5 h-5 w-5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        viewBox="0 0 24 24"
                      >
                        <rect x="2" y="7" width="20" height="10" rx="1.5" />
                        <circle cx="12" cy="12" r="2" />
                        <path strokeLinecap="round" d="M5 10h2M17 10h2M5 14h2M17 14h2" />
                      </svg>
                    ),
                  },
                  {
                    id: 'UPI' as const,
                    label: 'UPI',
                    icon: (
                      <svg
                        className="mb-1.5 h-5 w-5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z"
                        />
                      </svg>
                    ),
                  },
                  {
                    id: 'Card' as const,
                    label: 'Card',
                    icon: (
                      <svg
                        className="mb-1.5 h-5 w-5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        viewBox="0 0 24 24"
                      >
                        <rect x="3" y="5" width="18" height="14" rx="2" />
                        <path d="M3 10h18" />
                      </svg>
                    ),
                  },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPaymentMode(item.id)}
                    className={cn(
                      'flex flex-col items-center justify-center rounded-xl border px-3 py-3 text-center text-[13px] transition-all cursor-pointer',
                      paymentMode === item.id
                        ? 'border-neutral-400 bg-neutral-100 font-semibold text-neutral-900'
                        : 'border-neutral-200 bg-white font-normal text-neutral-500 hover:border-neutral-300'
                    )}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                multiple
                className="hidden"
                onChange={handleImageCapture}
              />
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-[10px] border border-neutral-300 bg-white px-4 py-3 text-sm font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 cursor-pointer"
              >
                <svg
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 4.5v15m7.5-7.5H4.5"
                  />
                </svg>
                Capture Image
              </button>

              {capturedImages.length > 0 && (
                <div className="mt-3 flex flex-col gap-2.5 overflow-visible">
                  {capturedImages.map((img) => {
                    const isExpanded = expandedImageId === img.id;
                    const displayName =
                      img.name.length > 28 ? `${img.name.slice(0, 25)}...` : img.name;

                    return (
                      <div
                        key={img.id}
                        className={cn(
                          'rounded-xl border bg-white transition-all',
                          isExpanded
                            ? 'border-neutral-300 shadow-sm'
                            : 'border-[#E4E7EC] hover:border-neutral-300'
                        )}
                      >
                        <div className="relative flex items-center gap-3 p-3.5">
                          <button
                            type="button"
                            onClick={() => toggleImagePreview(img.id)}
                            className="flex h-10 w-10 flex-none items-center justify-center overflow-hidden rounded-lg border border-gray-100 bg-gray-50 cursor-pointer transition-transform hover:scale-[1.02]"
                            aria-label={`View ${img.name}`}
                          >
                            <img
                              src={img.previewUrl}
                              alt={img.name}
                              className="h-full w-full object-cover"
                            />
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleImagePreview(img.id)}
                            className="min-w-0 flex-1 text-left cursor-pointer"
                            title={img.name}
                          >
                            <p className="truncate text-sm font-bold text-gray-900">
                              {displayName}
                            </p>
                            <p className="mt-0.5 text-xs font-semibold text-[#667085]">
                              {img.size} | {img.date}
                            </p>
                          </button>

                          <ImageFileActions
                            imageId={img.id}
                            isExpanded={isExpanded}
                            onView={toggleImagePreview}
                            onDelete={handleRemoveImage}
                          />
                        </div>

                        {isExpanded && (
                          <div className="border-t border-[#E4E7EC] bg-[#F9FAFB] px-3.5 pb-3.5 pt-3">
                            <div className="overflow-hidden rounded-lg border border-neutral-200 bg-white">
                              <img
                                src={img.previewUrl}
                                alt={img.name}
                                className="mx-auto max-h-52 w-full object-contain p-2"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </form>
      </SideDrawer>
    </div>
  );
};

export default JobManagementPage;
