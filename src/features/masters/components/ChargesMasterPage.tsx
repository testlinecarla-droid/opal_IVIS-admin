import React, { useState, useEffect, useMemo, useRef } from 'react';
import { toast } from 'sonner';
import { Pencil, Trash2 } from 'lucide-react';
import { DataTable } from '@/components/ui/DataTable';
import { RowActions } from '@/components/ui/RowActions';
import type { ColumnDef } from '@/types/ui.interfaces';
import { PermissionGate } from '@/components/PermissionGate';
import { PERMISSIONS } from '@/constants/permissions';
import { SideDrawer, RequiredStar } from '@/components/ui/SideDrawer';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { masterService } from '@/features/masters/api/masters.api';
import type { ApiCentre } from '@/types/center.interface';
import type { ApiVehicle } from '@/types/vehicle.interface';
import { cn } from '@/utils/cn';
import { StatusBadge } from '@/components/ui/StatusBadge';

export interface Charge {
  id: string;
  centerName: string;
  vehicleType: string;
  category: string;
  centerCharges: number;
  ropCharges: number;
  validateTo: string;
  status: 'Active' | 'Inactive';
  vatPercent: number;
  isEnabled: boolean;
  grandTotal: number;
  created_at: string;
}

type DrawerMode = 'create' | 'edit' | 'view' | null;

const CATEGORY_OPTIONS = [
  'Private',
  'Commercial',
  'Diplomatic',
  'Government',
];

// Premium Custom Select Component to match AdminPcMasterPage and LineMasterPage designs
function CustomSelect({ label, options, value, onChange, disabled }: {
  label: string;
  options: { label: string; value: string }[];
  value: string;
  onChange: (val: string) => void;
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

  const selectedOption = options.find(opt => opt.value === value);

  return (
    <div className="relative w-full text-left" ref={ref}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between w-full bg-white border border-[#d0d5dd] text-[#101828] text-sm font-semibold rounded-xl px-3.5 py-2.5 hover:bg-neutral-50 transition-all shadow-sm cursor-pointer disabled:bg-neutral-50 disabled:text-neutral-400 disabled:cursor-not-allowed"
      >
        <span className={cn('truncate', !selectedOption && 'italic font-normal text-slate-400')}>{selectedOption ? selectedOption.label : label}</span>
        <svg className="w-4 h-4 ml-2 text-gray-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && !disabled && (
        <div className="absolute left-0 mt-1.5 w-full bg-white border border-neutral-200 rounded-xl shadow-lg py-1.5 z-50 animate-fadeInMenu text-left max-h-60 overflow-y-auto">
          {options.length === 0 ? (
            <div className="px-4 py-2.5 text-sm font-semibold text-neutral-400 text-center">No data</div>
          ) : (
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
          )}
        </div>
      )}
    </div>
  );
}

const ChargesMasterPage: React.FC = () => {
  // Persistence via localStorage for prototyping
  const [charges, setCharges] = useState<Charge[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('charges_master_data');
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch {
          return [];
        }
      }
    }
    return [];
  });

  const [centres, setCentres] = useState<ApiCentre[]>([]);
  const [vehicles, setVehicles] = useState<ApiVehicle[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Drawer & Modal States
  const [drawerMode, setDrawerMode] = useState<DrawerMode>(null);
  const [selectedItem, setSelectedItem] = useState<Charge | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    centerName: '',
    vehicleType: '',
    category: '',
    centerCharges: '',
    ropCharges: '',
    validateTo: '',
    status: 'Active' as 'Active' | 'Inactive',
    vatPercent: '5', // Default standard 5% VAT
    isEnabled: true,
  });

  // Fetch active centers and vehicles from backend APIs
  const fetchOptions = async () => {
    setIsLoading(true);
    try {
      const [centresRes, vehiclesRes] = await Promise.all([
        masterService.centres.getAll({ nonPaginated: true }),
        masterService.vehicles.getAll({ nonPaginated: true }),
      ]);
      setCentres(centresRes.data.filter((c) => c.status === 'Active'));
      setVehicles(vehiclesRes.data.filter((v) => v.status === 'Active'));
    } catch {
      toast.error('Failed to load centers and vehicles data.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void fetchOptions();
  }, []);

  // Save changes to localStorage when state changes
  useEffect(() => {
    localStorage.setItem('charges_master_data', JSON.stringify(charges));
  }, [charges]);

  // Compute Grand Total dynamically based on Center Charges + ROP Charges + VAT
  const computedGrandTotal = useMemo(() => {
    const center = parseFloat(formData.centerCharges) || 0;
    const rop = parseFloat(formData.ropCharges) || 0;
    const vat = parseFloat(formData.vatPercent) || 0;
    const subtotal = center + rop;
    const total = subtotal * (1 + vat / 100);
    return total.toFixed(3);
  }, [formData.centerCharges, formData.ropCharges, formData.vatPercent]);

  const resetForm = () => {
    setFormData({
      centerName: '',
      vehicleType: '',
      category: '',
      centerCharges: '',
      ropCharges: '',
      validateTo: '',
      status: 'Active',
      vatPercent: '5',
      isEnabled: true,
    });
  };

  const closeDrawer = () => {
    setDrawerMode(null);
    setSelectedItem(null);
    resetForm();
  };

  const handleOpenAddModal = () => {
    resetForm();
    setDrawerMode('create');
  };

  const handleOpenEdit = (item: Charge) => {
    setSelectedItem(item);
    setFormData({
      centerName: item.centerName,
      vehicleType: item.vehicleType,
      category: item.category,
      centerCharges: String(item.centerCharges),
      ropCharges: String(item.ropCharges),
      validateTo: item.validateTo,
      status: item.status,
      vatPercent: String(item.vatPercent),
      isEnabled: item.isEnabled,
    });
    setDrawerMode('edit');
  };

  const handleOpenView = (item: Charge) => {
    setSelectedItem(item);
    setFormData({
      centerName: item.centerName,
      vehicleType: item.vehicleType,
      category: item.category,
      centerCharges: String(item.centerCharges),
      ropCharges: String(item.ropCharges),
      validateTo: item.validateTo,
      status: item.status,
      vatPercent: String(item.vatPercent),
      isEnabled: item.isEnabled,
    });
    setDrawerMode('view');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const nextNum = charges.length > 0 
        ? Math.max(...charges.map(c => parseInt(c.id.replace('CHG-', '')))) + 1 
        : 1;
      const nextId = `CHG-${String(nextNum).padStart(3, '0')}`;

      const newCharge: Charge = {
        id: nextId,
        centerName: formData.centerName,
        vehicleType: formData.vehicleType,
        category: formData.category,
        centerCharges: parseFloat(formData.centerCharges) || 0,
        ropCharges: parseFloat(formData.ropCharges) || 0,
        validateTo: formData.validateTo,
        status: formData.status,
        vatPercent: parseFloat(formData.vatPercent) || 0,
        isEnabled: formData.isEnabled,
        grandTotal: parseFloat(computedGrandTotal) || 0,
        created_at: new Date().toISOString(),
      };

      setCharges([newCharge, ...charges]);
      closeDrawer();
      toast.success('Charge master record created successfully.');
    } catch {
      toast.error('Failed to create charge record.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    setIsSubmitting(true);

    try {
      setCharges(charges.map(c => c.id === selectedItem.id ? {
        ...c,
        centerName: formData.centerName,
        vehicleType: formData.vehicleType,
        category: formData.category,
        centerCharges: parseFloat(formData.centerCharges) || 0,
        ropCharges: parseFloat(formData.ropCharges) || 0,
        validateTo: formData.validateTo,
        status: formData.status,
        vatPercent: parseFloat(formData.vatPercent) || 0,
        isEnabled: formData.isEnabled,
        grandTotal: parseFloat(computedGrandTotal) || 0,
      } : c));
      closeDrawer();
      toast.success('Charge master record updated successfully.');
    } catch {
      toast.error('Failed to update charge record.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openDeleteModal = (id: string) => {
    setDeleteId(id);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setIsSubmitting(true);
    try {
      setCharges(charges.filter(c => c.id !== deleteId));
      setShowDeleteModal(false);
      setDeleteId(null);
      toast.success('Charge record deleted successfully.');
    } catch {
      toast.error('Failed to delete charge record.');
      setShowDeleteModal(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '—';
    try {
      return new Date(dateStr).toISOString().split('T')[0];
    } catch {
      return dateStr;
    }
  };

  const columns = useMemo<ColumnDef<Charge>[]>(() => [
    {
      id: 'centerName',
      header: 'Center Name',
      accessorKey: 'centerName',
      cell: ({ value }) => <span className="font-semibold text-gray-900">{value || 'Global'}</span>,
      enableSorting: true,
      enableHiding: false,
    },
    {
      id: 'vehicleType',
      header: 'Vehicle Type',
      accessorKey: 'vehicleType',
      cell: ({ value }) => <span className="text-gray-600 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'category',
      header: 'Category',
      accessorKey: 'category',
      cell: ({ value }) => <span className="text-gray-600 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      cell: ({ value }) => <StatusBadge status={value} />,
      enableSorting: true,
    },
    {
      id: 'validateTo',
      header: 'Validate To',
      accessorKey: 'validateTo',
      cell: ({ value }) => (
        <span className="text-gray-600 font-medium">
          {formatDate(value)}
        </span>
      ),
      enableSorting: true,
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      enableHiding: false,
      cell: ({ row: item }) => (
        <RowActions
          actions={[
            {
              id: 'edit',
              label: 'Edit Record',
              icon: <Pencil className="w-4 h-4 text-slate-500" />,
              onClick: () => handleOpenEdit(item),
            },
            {
              id: 'delete',
              label: 'Delete',
              icon: <Trash2 className="w-4 h-4 text-rose-500" />,
              onClick: () => openDeleteModal(item.id),
              variant: 'danger' as const,
            },
          ]}
        />
      ),
    },
  ], []);

  const drawerTitle =
    drawerMode === 'create'
      ? 'Add Charge'
      : drawerMode === 'edit'
        ? 'Edit Charge'
        : 'Charge Details';

  const isReadOnly = drawerMode === 'view';
  const drawerOpen = drawerMode !== null;

  const drawerFooter =
    drawerMode === 'view' ? (
      <div className="flex items-center justify-end w-full">
        <button
          type="button"
          onClick={closeDrawer}
          className="px-6 py-2 bg-[#1f2937] hover:bg-[#111827] text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer"
        >
          Close
        </button>
      </div>
    ) : (
      <div className="flex items-center justify-end gap-3 w-full">
        <button
          type="button"
          onClick={closeDrawer}
          className="px-6 py-2 border border-red-500 text-red-500 hover:bg-red-50 font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          form="charge-master-form"
          disabled={isSubmitting}
          className="px-6 py-2 bg-[#1f2937] hover:bg-[#111827] text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer disabled:opacity-60"
        >
          {isSubmitting ? 'Saving...' : 'Save'}
        </button>
      </div>
    );

  const renderFormFields = () => (
    <div className="space-y-5 text-left">
      <div className="grid grid-cols-2 gap-4 animate-fadeIn">
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Center Name</label>
          {isReadOnly ? (
            <input
              type="text"
              readOnly
              value={formData.centerName || 'Global'}
              className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] bg-neutral-50"
            />
          ) : (
            <CustomSelect
              label={centres.length === 0 ? "Select Center" : "Select Center"}
              value={formData.centerName}
              onChange={(val) => setFormData({ ...formData, centerName: val })}
              options={centres.map((c) => ({ label: c.name, value: c.name }))}
              disabled={isReadOnly}
            />
          )}
        </div>

        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Vehicle Type <RequiredStar /></label>
          {isReadOnly ? (
            <input
              type="text"
              readOnly
              value={formData.vehicleType}
              className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] bg-neutral-50"
            />
          ) : (
            <CustomSelect
              label={vehicles.length === 0 ? "Select Vehicle Type" : "Select Vehicle Type"}
              value={formData.vehicleType}
              onChange={(val) => setFormData({ ...formData, vehicleType: val })}
              options={vehicles.map((v) => ({ label: v.name, value: v.name }))}
              disabled={isReadOnly}
            />
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Category <RequiredStar /></label>
          {isReadOnly ? (
            <input
              type="text"
              readOnly
              value={formData.category}
              className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] bg-neutral-50"
            />
          ) : (
            <CustomSelect
              label="Select Category"
              value={formData.category}
              onChange={(val) => setFormData({ ...formData, category: val })}
              options={CATEGORY_OPTIONS.map((opt) => ({ label: opt, value: opt }))}
              disabled={isReadOnly}
            />
          )}
        </div>

        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Valid From <RequiredStar /></label>
          {isReadOnly ? (
            <input
              type="text"
              readOnly
              value={formData.validateTo}
              className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] bg-neutral-50"
            />
          ) : (
            <input
              type="date"
              required
              value={formData.validateTo}
              onChange={(e) => setFormData({ ...formData, validateTo: e.target.value })}
              onPointerDown={(e) => {
                if (e.currentTarget === e.target) {
                  e.stopPropagation();
                }
              }}
              onClick={(e) => {
                try {
                  e.currentTarget.showPicker?.();
                } catch {
                  // showPicker throws if the picker is already open
                }
              }}
              className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm cursor-pointer [&::-webkit-calendar-picker-indicator]:cursor-pointer"
            />
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Center Charges (OMR) <RequiredStar /></label>
          <input
            type="number"
            step="0.001"
            min="0"
            required
            readOnly={isReadOnly}
            placeholder="0.000"
            value={formData.centerCharges}
            onChange={(e) => setFormData({ ...formData, centerCharges: e.target.value })}
            className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm disabled:bg-neutral-50"
          />
        </div>

        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">ROP Charges (OMR) <RequiredStar /></label>
          <input
            type="number"
            step="0.001"
            min="0"
            required
            readOnly={isReadOnly}
            placeholder="0.000"
            value={formData.ropCharges}
            onChange={(e) => setFormData({ ...formData, ropCharges: e.target.value })}
            className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm disabled:bg-neutral-50"
          />
        </div>

        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">VAT (%) <RequiredStar /></label>
          <input
            type="number"
            step="0.1"
            min="0"
            required
            readOnly={isReadOnly}
            placeholder="5.0"
            value={formData.vatPercent}
            onChange={(e) => setFormData({ ...formData, vatPercent: e.target.value })}
            className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm disabled:bg-neutral-50"
          />
        </div>
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Grand Total (inc. VAT)</label>
        <input
          type="text"
          readOnly
          disabled
          value={`OMR ${computedGrandTotal}`}
          className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] bg-neutral-50 font-bold"
        />
      </div>

      <div className="flex items-center justify-between py-2 border-t border-neutral-100">
        <div className="flex flex-col text-left">
          <span className="text-[14px] font-semibold text-[#344054]">Status (Active/Inactive)</span>
          <span className="text-[12.5px] text-[#667085]">Set the operational status of the charge record</span>
        </div>
        <button
          type="button"
          disabled={isReadOnly}
          onClick={() =>
            setFormData({
              ...formData,
              status: formData.status === 'Active' ? 'Inactive' : 'Active',
            })
          }
          className="focus:outline-none cursor-pointer disabled:opacity-50"
          aria-label="Toggle status"
        >
          <div className={`relative w-13 h-7 rounded-full transition-colors duration-200 ease-in-out border ${formData.status === 'Active'
            ? 'bg-[#171717] border-[#171717]'
            : 'bg-[#f2f4f7] border-[#d0d5dd]'
            }`}>
            <div className={`absolute top-0.75 left-0.75 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-in-out ${formData.status === 'Active' ? 'translate-x-6' : 'translate-x-0'
              }`} />
          </div>
        </button>
      </div>

      {/* <div className="flex items-center justify-between py-2 border-t border-b border-neutral-100">
        <div className="flex flex-col text-left">
          <span className="text-[14px] font-semibold text-[#344054]">Enable/Disable</span>
          <span className="text-[12.5px] text-[#667085]">Turn this specific charge configuration on or off</span>
        </div>
        <button
          type="button"
          disabled={isReadOnly}
          onClick={() =>
            setFormData({
              ...formData,
              isEnabled: !formData.isEnabled,
            })
          }
          className="focus:outline-none cursor-pointer disabled:opacity-50"
          aria-label="Toggle enablement"
        >
          <div className={`relative w-13 h-7 rounded-full transition-colors duration-200 ease-in-out border ${formData.isEnabled
            ? 'bg-[#171717] border-[#171717]'
            : 'bg-[#f2f4f7] border-[#d0d5dd]'
            }`}>
            <div className={`absolute top-0.75 left-0.75 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-in-out ${formData.isEnabled ? 'translate-x-6' : 'translate-x-0'
              }`} />
          </div>
        </button>
      </div> */}

      {drawerMode === 'view' && selectedItem && (
        <div className="pt-2 space-y-3 text-[14px]">
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Record ID</span>
            <span className="font-mono font-bold text-neutral-800">{selectedItem.id}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Center Charges</span>
            <span className="text-neutral-700">OMR {selectedItem.centerCharges.toFixed(3)}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">ROP Charges</span>
            <span className="text-neutral-700">OMR {selectedItem.ropCharges.toFixed(3)}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">VAT (%)</span>
            <span className="text-neutral-700">{selectedItem.vatPercent}%</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Grand Total (inc. VAT)</span>
            <span className="font-bold text-neutral-900">OMR {selectedItem.grandTotal.toFixed(3)}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Created Date</span>
            <span className="text-neutral-700">{formatDate(selectedItem.created_at)}</span>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="w-full flex flex-col relative animate-fadeIn">
      <DataTable
        data={charges}
        columns={columns}
        loading={isLoading}
        showColumnVisibility={false}
        searchPlaceholder="Search by"
        animatedSearchHints={['Center Name', 'Vehicle Type', 'Category', 'Status']}
        defaultPageSize={8}
        onRowClick={handleOpenView}
        rightElement={
          <PermissionGate permission={PERMISSIONS.MASTERS_CREATE}>
            <button
              onClick={handleOpenAddModal}
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#171717] hover:bg-neutral-800 text-white font-semibold text-[13.5px] rounded-xl transition-all cursor-pointer shadow-sm shrink-0"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5H4.5" />
              </svg>
              <span>Add Charge</span>
            </button>
          </PermissionGate>
        }
      />

      <SideDrawer
        open={drawerOpen}
        onOpenChange={(open) => {
          if (!open) closeDrawer();
        }}
        title={drawerTitle}
        size="md"
        showCloseButton={false}
        bodyClassName="pt-6"
        footer={drawerFooter}
      >
        {drawerMode === 'view' ? (
          renderFormFields()
        ) : (
          <form id="charge-master-form" onSubmit={drawerMode === 'create' ? handleCreate : handleEditSave}>
            {renderFormFields()}
          </form>
        )}
      </SideDrawer>

      <ConfirmationModal
        variant="danger"
        isOpen={showDeleteModal}
        onClose={() => {
          setShowDeleteModal(false);
          setDeleteId(null);
        }}
        onConfirm={confirmDelete}
        title="Delete Charge Record"
        message="Are you sure you want to delete this record? This action cannot be undone."
        isSubmitting={isSubmitting}
      />
    </div>
  );
};

export default ChargesMasterPage;
