"use client";

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PermissionGate } from '@/components/PermissionGate';
import { PERMISSIONS } from '@/constants/permissions';
import { toast } from 'sonner';
import { useJobs } from '../hooks/useJobs';
import type { JobTabFilter, JobListItem } from '../types';
import { DataTable } from '@/components/ui/DataTable';
import { SideDrawer, RequiredStar } from '@/components/ui/SideDrawer';
import { FilterDropdown } from '@/components/ui/FilterDropdown';
import { ROUTES } from '@/constants/routes';
import { cn } from '@/utils/cn';
import { MASTER_LOOKUP_PRESETS, useMasterLookups } from '@/hooks/useMasterLookups';
import { masterService } from '@/features/masters/api/masters.api';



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
        className="flex items-center justify-between w-full bg-white border border-[#D0D5DD] text-[#101828] text-sm font-semibold rounded-xl px-3.5 py-2.5 hover:bg-neutral-50 transition-all shadow-sm cursor-pointer"
      >
        <span className={cn('truncate', !selectedOption && 'text-neutral-400 font-medium')}>
          {selectedOption ? selectedOption.label : label}
        </span>
        <svg className="w-4 h-4 ml-2 text-gray-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute left-0 mt-1.5 w-full bg-white border border-neutral-200 rounded-xl shadow-lg py-1.5 z-50 animate-fadeInMenu text-left max-h-60 overflow-y-auto">
          {options.length > 0 ? (
            options.map(opt => {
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

  // Load master lookups dynamically
  const { centres } = useMasterLookups({ include: MASTER_LOOKUP_PRESETS.jobs });
  const activeCentres = (centres || []).filter((c) => c.status === 'Active');

  // Filter states
  const [activeFilters, setActiveFilters] = useState<Record<string, string[]>>({
    center: [],
    line: [],
    source: [],
    ropApiStatus: [],
  });

  const getFilterOptions = (key: keyof JobListItem) => {
    const values = Array.from(
      new Set(
        (jobsApi.allItems || [])
          .map((item) => String(item[key] || ''))
          .filter(Boolean)
      )
    ).sort();
    return values.map((val) => ({ label: val, value: val }));
  };

  const filteredJobs = (jobsApi.items || []).filter((job) => {
    if (activeFilters.center?.length > 0 && !activeFilters.center.includes(job.center)) return false;
    if (activeFilters.line?.length > 0 && !activeFilters.line.includes(job.line)) return false;
    if (activeFilters.source?.length > 0 && !activeFilters.source.includes(job.source)) return false;
    if (activeFilters.ropApiStatus?.length > 0 && !activeFilters.ropApiStatus.includes(job.ropApiStatus)) return false;
    return true;
  });

  // Form states for New Job
  const [newVehicle, setNewVehicle] = useState('');
  const [newCustomer, setNewCustomer] = useState('');
  const [newCenter, setNewCenter] = useState('');
  const [newLine, setNewLine] = useState('');
  const [lineOptions, setLineOptions] = useState<{ label: string; value: string }[]>([]);

  const centerOptions = activeCentres.map((c) => ({ label: c.name, value: c.id }));

  useEffect(() => {
    const fetchLinesForCentre = async () => {
      if (!newCenter) {
        setLineOptions([]);
        return;
      }

      try {
        const response = await masterService.lines.getAll({
          nonPaginated: true,
          centre_id: newCenter,
        });
        setLineOptions(
          response.data
            .filter((l) => l.status === 'Active')
            .map((l) => ({ label: l.name, value: l.id })),
        );
      } catch (err) {
        console.error('Failed to load lines for centre:', err);
        setLineOptions([]);
      }
    };

    void fetchLinesForCentre();
  }, [newCenter]);

  const handleOpenNewJob = () => {
    setNewVehicle('');
    setNewCustomer('');
    setNewCenter('');
    setNewLine('');
    setShowNewJobModal(true);
  };

  const handleCreateJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCenter) {
      toast.error('Please select a center');
      return;
    }
    if (!newLine) {
      toast.error('Please select a line');
      return;
    }
    toast('Jobs are created when a payment is marked Paid');
    setShowNewJobModal(false);
  };

  const columns = [
    {
      header: 'Job ID',
      accessorKey: 'displayId',
      cell: ({ row }: any) => (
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
      cell: ({ row }: any) => (
        <div className="flex items-center justify-end gap-3" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={(e) => {
              e.stopPropagation();
              navigate(ROUTES.JOB_DETAIL.replace(':id', row.id));
            }}
            className="text-slate-500 hover:text-slate-700 transition-colors p-1.5 rounded-md hover:bg-slate-100"
            title="View Details"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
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
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
            </svg>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (confirm(`Are you sure you want to delete inspection job ${row.displayId}?`)) {
                void jobsApi.removeJob(row.id);
              }
            }}
            className="text-rose-500 hover:text-rose-700 transition-colors p-1.5 rounded-md hover:bg-rose-50"
            title="Delete"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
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
        onRowClick={(job: any) => {
          navigate(ROUTES.JOB_DETAIL.replace(':id', job.id));
        }}
        leftElement={
          <div className="flex rounded-lg border border-[#D0D5DD] overflow-hidden bg-white">
            {(['Job Queue', 'Pending', 'In progress', 'Redo Test', 'Completed'] as const).map((tab) => {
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
            })}
          </div>
        }
        filterElement={
          <FilterDropdown
            align="right"
            fields={[
              {
                id: 'center',
                label: 'Center',
                type: 'select',
                selectType: 'multiple',
                options: getFilterOptions('center'),
                value: activeFilters.center
              },
              {
                id: 'line',
                label: 'Line',
                type: 'select',
                selectType: 'multiple',
                options: getFilterOptions('line'),
                value: activeFilters.line
              },
              {
                id: 'source',
                label: 'Source',
                type: 'select',
                selectType: 'multiple',
                options: getFilterOptions('source'),
                value: activeFilters.source
              },
              {
                id: 'ropApiStatus',
                label: 'ROP API Status',
                type: 'select',
                selectType: 'multiple',
                options: getFilterOptions('ropApiStatus'),
                value: activeFilters.ropApiStatus
              }
            ]}
            onChange={(updated) => setActiveFilters(updated)}
          />
        }
        
        rightElement={
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                void jobsApi.fetchList();
                toast.success('Queue refreshed');
              }}
              className="p-1.5 text-[#344054] hover:text-neutral-800 hover:bg-neutral-100 rounded-xl transition-all cursor-pointer shrink-0"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
              </svg>
            </button>
            <PermissionGate permission={PERMISSIONS.JOBS_CREATE}>
              <button
                onClick={handleOpenNewJob}
                className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#171717] hover:bg-neutral-800 text-white font-semibold text-[13.5px] rounded-xl transition-all cursor-pointer shadow-sm shrink-0"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5H4.5" />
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
        title="New Inspection Job"
        size="sm"
        showCloseButton={false}
        bodyClassName="pt-6"
        footer={
          <div className="flex items-center justify-end gap-3 w-full">
            <button
              type="button"
              onClick={() => setShowNewJobModal(false)}
              className="px-6 py-2 border border-slate-200 text-slate-500 hover:bg-neutral-50 font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="new-job-form"
              className="px-6 py-2 bg-[#111827] hover:bg-neutral-800 text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer"
            >
              Create Job
            </button>
          </div>
        }
      >
        <form onSubmit={handleCreateJob} className="space-y-4" id="new-job-form">
          {/* Vehicle */}
          <div>
            <label className="block text-[13.5px] font-semibold text-[#334155] mb-1.5">
              Vehicle (Plate) <RequiredStar />
            </label>
            <input
              type="text"
              placeholder="Enter Plate (e.g. OM-1000)"
              value={newVehicle}
              onChange={(e) => setNewVehicle(e.target.value)}
              required
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-[14px] focus:outline-none focus:border-slate-400 placeholder:text-slate-400 text-slate-800"
            />
          </div>

          {/* Customer */}
          <div>
            <label className="block text-[13.5px] font-semibold text-[#334155] mb-1.5">
              Customer Name <RequiredStar />
            </label>
            <input
              type="text"
              placeholder="Enter Name"
              value={newCustomer}
              onChange={(e) => setNewCustomer(e.target.value)}
              required
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-[14px] focus:outline-none focus:border-slate-400 placeholder:text-slate-400 text-slate-800"
            />
          </div>

          {/* Center */}
          <div>
            <label className="block text-[13.5px] font-semibold text-[#334155] mb-1.5">
              Center <RequiredStar />
            </label>
            <CustomSelect
              label="Select Center"
              value={newCenter}
              onChange={(val) => {
                setNewCenter(val);
                setNewLine('');
              }}
              options={centerOptions}
            />
          </div>

          {/* Line */}
          <div>
            <label className="block text-[13.5px] font-semibold text-[#334155] mb-1.5">
              Line <RequiredStar />
            </label>
            <CustomSelect
              label={newCenter ? 'Select Line' : 'Select centre first'}
              value={newLine}
              onChange={setNewLine}
              options={lineOptions}
            />
          </div>
        </form>
      </SideDrawer>
    </div>
  );
};

export default JobManagementPage;
