import { cn } from '@/utils/cn';
import { formatDateOnly, formatVehicleType } from '@/utils/format';
import { toast } from 'sonner';
import { Pencil, Trash2, UserX } from 'lucide-react';
import { useState, useEffect, useMemo, useRef } from 'react';

import { PERMISSIONS } from '@/constants/permissions';
import { masterService } from '@/features/masters/api/masters.api';

import type { ApiCharge } from '@/types/charge.interface';
import type { ApiCentre } from '@/types/center.interface';
import type { ApiChargeCategory } from '@/types/charge-category.interface';

import { getApiErrorMessage } from '@/lib/apiResponse';
import { toastLoadApiError } from '@/utils/apiErrorToast';

import { DrawerMode } from '@/enum/common.enum';
import type { ColumnDef } from '@/types/ui.interfaces';

import { DataTable } from '@/components/ui/DataTable';
import { RowActions } from '@/components/ui/RowActions';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { PermissionGate } from '@/components/PermissionGate';
import { SideDrawer, RequiredStar } from '@/components/ui/SideDrawer';
import { CreateButton } from '@/components/ui/CreateButton';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import {
  AuditLogToolbarButton,
  EntityAuditLogView,
  useEntityAuditLogToggle,
} from '@/features/audit-logs/hooks/useEntityAuditLogToggle';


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

const chargeCategoryLabel = (c: Pick<ApiChargeCategory, 'vehicle_weight' | 'engine_capacity'>) =>
  c.engine_capacity ? `${c.vehicle_weight} – ${c.engine_capacity}` : c.vehicle_weight;


function CustomSelect({ label, options, value, onChange, disabled, error }: {
  label: string;
  options: { label: string; value: string }[];
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
  error?: boolean;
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
    <div className="relative w-full text-left" ref={ref}>      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'flex items-center justify-between w-full bg-white border text-[#101828] text-sm font-normal rounded-lg px-3.5 py-2.5 hover:bg-neutral-50 transition-all shadow-sm cursor-pointer disabled:bg-neutral-50 disabled:text-neutral-400 disabled:cursor-not-allowed',
          error ? 'border-red-300 ring-1 ring-red-200' : 'border-[#d0d5dd]',
        )}
      >
        <span className={cn('truncate', !selectedOption && 'font-normal text-slate-400')}>
          {selectedOption ? selectedOption.label : label}
        </span>
        <svg className="w-4 h-4 ml-2 text-gray-500 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>
 
      {isOpen && !disabled && (
        <div className="absolute left-0 mt-1.5 w-full bg-white border border-neutral-200 rounded-lg shadow-lg py-1.5 z-50 animate-fadeInMenu text-left max-h-60 overflow-y-auto">
          {options.length === 0 ? (
            <div className="px-4 py-2.5 text-sm font-semibold text-neutral-400 text-center">No data</div>
          ) : (
            options.map(opt => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => { onChange(opt.value); setIsOpen(false); }}
                  className={cn(
                    'flex items-center justify-between w-full px-4 py-2.5 text-sm font-semibold cursor-pointer transition-colors text-left first:rounded-t-lg last:rounded-b-lg',
                    isSelected ? 'bg-neutral-100 text-[#101828]' : 'text-[#344054] hover:bg-neutral-50',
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

type ChargeFieldKey =
  | 'vehicle_type'
  | 'charge_category_id'
  | 'center_charges'
  | 'rop_charges'
  | 'category_charges'
  | 'vat_percent'
  | 'validate_to';
type ChargeFieldErrors = Partial<Record<ChargeFieldKey, boolean>>;

const fieldInputClass = (error: boolean) =>
  `w-full px-3.5 py-2.5 border rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none transition-all shadow-sm read-only:bg-neutral-50 ${
    error
      ? 'border-red-300 ring-1 ring-red-200 focus:border-red-300 focus:ring-red-200'
      : 'border-[#d0d5dd] focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400'
  }`;

const ChargesMasterPage: React.FC = () => {
  const { showLogs, openLogs, closeLogs } = useEntityAuditLogToggle();
  const [charges, setCharges] = useState<ApiCharge[]>([]);
  const [centres, setCentres] = useState<ApiCentre[]>([]);
  const [categories, setCategories] = useState<ApiChargeCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [drawerMode, setDrawerMode] = useState<DrawerMode | null>(null);
  const [selectedItem, setSelectedItem] = useState<ApiCharge | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [showInactiveModal, setShowInactiveModal] = useState(false);
  const [inactiveTarget, setInactiveTarget] = useState<ApiCharge | null>(null);

  const [formData, setFormData] = useState({
    centre_id: '',
    vehicle_type: '',
    charge_category_id: '',
    center_charges: '',
    rop_charges: '',
    category_charges: '',
    vat_percent: '5',
    validate_to: '',
    status: 'Active' as 'Active' | 'Inactive',
    is_enabled: 'true',
  });
  const [fieldErrors, setFieldErrors] = useState<ChargeFieldErrors>({});

  const clearFieldError = (field: ChargeFieldKey) => {
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: false } : prev));
  };

  const fetchCharges = async () => {
    setIsLoading(true);
    try {
      const result = await masterService.charges.getAll({ limit: 1000 });
      setCharges(result.data);
    } catch (err) {
      toastLoadApiError(err, 'Failed to retrieve charge records.');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchCentres = async () => {
    try {
      const result = await masterService.centres.getAll({ nonPaginated: true });
      setCentres(result.data.filter(c => c.status === 'Active'));
    } catch {
      toast.error('Failed to load centres.');
    }
  };

  const fetchCategories = async () => {
    try {
      const result = await masterService.chargeCategories.getAll({ limit: 1000 });
      setCategories(result.data.filter(c => c.status === 'Active'));
    } catch {
      toast.error('Failed to load charge categories.');
    }
  };

  useEffect(() => { void fetchCharges(); void fetchCentres(); void fetchCategories() }, []);

  const computedGrandTotal = useMemo(() => {
    const center = parseFloat(formData.center_charges) || 0;
    const rop = parseFloat(formData.rop_charges) || 0;
    const categoryCharges = parseFloat(formData.category_charges) || 0;
    const vat = parseFloat(formData.vat_percent) || 0;
    return ((center + rop + categoryCharges) * (1 + vat / 100)).toFixed(3);
  }, [formData.center_charges, formData.rop_charges, formData.category_charges, formData.vat_percent]);

  const resetForm = () => {
    setFormData({
      centre_id: '',
      vehicle_type: '',
      charge_category_id: '',
      center_charges: '',
      rop_charges: '',
      category_charges: '',
      vat_percent: '5',
      validate_to: '',
      status: 'Active',
      is_enabled: 'true',
    });
    setFieldErrors({});
  };

  const closeDrawer = () => {
    setDrawerMode(null);
    setSelectedItem(null);
    resetForm();
  };

  const handleOpenAddModal = () => {
    resetForm();
    setDrawerMode(DrawerMode.CREATE);
  };

  const handleOpenEdit = (item: ApiCharge) => {
    setSelectedItem(item);
    setFormData({
      centre_id: item.centre_id ?? '',
      vehicle_type: item.vehicle_type,
      charge_category_id: item.charge_category_id ?? '',
      center_charges: String(item.center_charges),
      rop_charges: String(item.rop_charges),
      category_charges: String(item.category_charges),
      vat_percent: String(item.vat_percent),
      validate_to: item.validate_to.split('T')[0],
      status: item.status,
      is_enabled: String(item.is_enabled),
    });
    setFieldErrors({});
    setDrawerMode(DrawerMode.EDIT);
  };

  const handleOpenView = (item: ApiCharge) => {
    setSelectedItem(item);
    setFormData({
      centre_id: item.centre_id ?? '',
      vehicle_type: item.vehicle_type,
      charge_category_id: item.charge_category_id ?? '',
      center_charges: String(item.center_charges),
      rop_charges: String(item.rop_charges),
      category_charges: String(item.category_charges),
      vat_percent: String(item.vat_percent),
      validate_to: item.validate_to.split('T')[0],
      status: item.status,
      is_enabled: String(item.is_enabled),
    });
    setFieldErrors({});
    setDrawerMode(DrawerMode.VIEW);
  };

  const validateForm = (): boolean => {
    const errors: ChargeFieldErrors = {};
    const centerVal = parseFloat(formData.center_charges);
    const ropVal = parseFloat(formData.rop_charges);
    const categoryChargesVal = parseFloat(formData.category_charges);
    const vatVal = parseFloat(formData.vat_percent);

    if (!formData.vehicle_type.trim()) errors.vehicle_type = true;
    if (!formData.charge_category_id) errors.charge_category_id = true;
    if (formData.center_charges.trim() === '' || isNaN(centerVal) || centerVal < 0) {
      errors.center_charges = true;
    }
    if (formData.rop_charges.trim() === '' || isNaN(ropVal) || ropVal < 0) {
      errors.rop_charges = true;
    }
    if (formData.category_charges.trim() === '' || isNaN(categoryChargesVal) || categoryChargesVal < 0) {
      errors.category_charges = true;
    }
    if (formData.vat_percent.trim() === '' || isNaN(vatVal) || vatVal < 0) {
      errors.vat_percent = true;
    }
    if (!formData.validate_to) errors.validate_to = true;

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (!formData.vehicle_type.trim()) {
        toast.error('Vehicle Type is required.');
      } else if (!formData.charge_category_id) {
        toast.error('Charge Category is required.');
      } else if (formData.center_charges.trim() === '') {
        toast.error('Center Charges is required.');
      } else if (isNaN(centerVal) || centerVal < 0) {
        toast.error('Center Charges must be a valid positive number.');
      } else if (formData.rop_charges.trim() === '') {
        toast.error('ROP Charges is required.');
      } else if (isNaN(ropVal) || ropVal < 0) {
        toast.error('ROP Charges must be a valid positive number.');
      } else if (formData.category_charges.trim() === '') {
        toast.error('Category Charges is required.');
      } else if (isNaN(categoryChargesVal) || categoryChargesVal < 0) {
        toast.error('Category Charges must be a valid positive number.');
      } else if (formData.vat_percent.trim() === '') {
        toast.error('VAT Percent is required.');
      } else if (isNaN(vatVal) || vatVal < 0) {
        toast.error('VAT Percent must be a valid positive number.');
      } else {
        toast.error('Validation Period (Validate To) is required.');
      }
      return false;
    }

    setFieldErrors({});
    return true;
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    setIsSubmitting(true);
    try {
      await masterService.charges.create({
        ...(formData.centre_id ? { centre_id: formData.centre_id } : {}),
        vehicle_type: formData.vehicle_type,
        charge_category_id: formData.charge_category_id,
        center_charges: parseFloat(formData.center_charges) || 0,
        rop_charges: parseFloat(formData.rop_charges) || 0,
        category_charges: parseFloat(formData.category_charges) || 0,
        vat_percent: parseFloat(formData.vat_percent) || 0,
        validate_to: formData.validate_to,
        status: formData.status,
        is_enabled: formData.is_enabled === 'true',
      });
      closeDrawer();
      void fetchCharges();
      toast.success('Charge record created successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create charge record.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    if (!validateForm()) return;
    setIsSubmitting(true);
    try {
      await masterService.charges.update(selectedItem.id, {
        centre_id: formData.centre_id || undefined,
        vehicle_type: formData.vehicle_type,
        charge_category_id: formData.charge_category_id,
        center_charges: parseFloat(formData.center_charges) || 0,
        rop_charges: parseFloat(formData.rop_charges) || 0,
        category_charges: parseFloat(formData.category_charges) || 0,
        vat_percent: parseFloat(formData.vat_percent) || 0,
        validate_to: formData.validate_to,
        status: formData.status,
        is_enabled: formData.is_enabled === 'true',
      });
      closeDrawer();
      void fetchCharges();
      toast.success('Charge record updated successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update charge record.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const openInactiveModal = (item: ApiCharge) => {
    if (item.status !== 'Active') {
      toast.info('Only active charges can be set to inactive from this action.');
      return;
    }
    setInactiveTarget(item);
    setShowInactiveModal(true);
  };

  const confirmInactive = async () => {
    if (!inactiveTarget) return;
    setIsSubmitting(true);
    try {
      await masterService.charges.update(inactiveTarget.id, { status: 'Inactive' });
      setShowInactiveModal(false);
      setInactiveTarget(null);
      void fetchCharges();
      toast.success('Charge set to inactive successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update charge status.'));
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
      await masterService.charges.delete(deleteId);
      setShowDeleteModal(false);
      setDeleteId(null);
      void fetchCharges();
      toast.success('Charge record deleted successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete charge record.'));
      setShowDeleteModal(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '—';
    try {
      return formatDateOnly(dateStr);
    } catch {
      return dateStr;
    }
  };

  const centreOptions = useMemo(
    () => [
      { label: 'Global (all centres)', value: '' },
      ...centres.map(c => ({ label: c.centre_name, value: c.id })),
    ],
    [centres],
  );

  const categoryOptions = useMemo(
    () => categories.map(c => ({ label: chargeCategoryLabel(c), value: c.id })),
    [categories],
  );

  const categoryDisplay = (item: ApiCharge): string =>
    item.chargeCategory ? chargeCategoryLabel(item.chargeCategory) : (item.category ?? '—');

  const columns = useMemo<ColumnDef<ApiCharge>[]>(() => [
    {
      id: 'centre',
      header: 'Centre Name',
      accessorKey: 'centre',
      cell: ({ row: item }) => (
        <span className="font-semibold text-gray-900">{item.centre?.centre_name ?? 'Global'}</span>
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      id: 'vehicle_type',
      header: 'Vehicle Type',
      accessorKey: 'vehicle_type',
      cell: ({ row: item }) => (
        <span className="text-gray-600 font-medium">{formatVehicleType(item.vehicle_type) || '—'}</span>
      ),
      enableSorting: false,
    },
    {
      id: 'category',
      header: 'Category',
      accessorKey: 'category',
      cell: ({ row: item }) => <span className="text-gray-600 font-medium">{categoryDisplay(item)}</span>,
      enableSorting: false,
    },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      cell: ({ value }) => <StatusBadge status={value} />,
      enableSorting: true,
    },
    {
      id: 'validate_to',
      header: 'Validate To',
      accessorKey: 'validate_to',
      cell: ({ value }) => <span className="text-gray-600 font-medium">{formatDate(value)}</span>,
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
              id: 'inactive',
              label: 'Inactive',
              icon: <UserX className="w-4 h-4 text-slate-500" />,
              onClick: () => openInactiveModal(item),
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
    drawerMode === DrawerMode.CREATE ? 'Add Charge'
      : drawerMode === DrawerMode.EDIT ? 'Edit Charge'
        : 'Charge Details';

  const isReadOnly = drawerMode === DrawerMode.VIEW;
  const drawerOpen = drawerMode !== null;

  const drawerFooter =
    drawerMode === DrawerMode.VIEW ? (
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
      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Center Name</label>
        {isReadOnly ? (
          <input
            type="text"
            readOnly
            value={selectedItem?.centre?.centre_name ?? 'Global'}
            className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] bg-neutral-50"
          />
        ) : (
          <CustomSelect
            label="Select Center"
            value={formData.centre_id}
            onChange={(val) => setFormData({ ...formData, centre_id: val })}
            options={centreOptions}
          />
        )}
      </div>


      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
          Vehicle Type <RequiredStar />
        </label>
        {isReadOnly ? (
          <input
            type="text"
            readOnly
            value={formData.vehicle_type}
            className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] bg-neutral-50"
          />
        ) : (
          <input
            type="text"
            placeholder="e.g. Sedan, SUV, Truck"
            value={formData.vehicle_type}
            onChange={(e) => {
              clearFieldError('vehicle_type');
              setFormData({ ...formData, vehicle_type: e.target.value.replace(/[^a-zA-Z\s]/g, '') });
            }}
            className={fieldInputClass(!!fieldErrors.vehicle_type)}
          />
        )}
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
          Category <RequiredStar />
        </label>
        {isReadOnly ? (
          <input
            type="text"
            readOnly
            value={selectedItem ? categoryDisplay(selectedItem) : ''}
            className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] bg-neutral-50"
          />
        ) : (
          <CustomSelect
            label="Select Category"
            value={formData.charge_category_id}
            error={!!fieldErrors.charge_category_id}
            onChange={(val) => {
              clearFieldError('charge_category_id');
              setFormData({ ...formData, charge_category_id: val });
            }}
            options={categoryOptions}
          />
        )}
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
          Center Charges (OMR) <RequiredStar />
        </label>
        <input
          type="number"
          step="0.001"
          min="0"
          readOnly={isReadOnly}
          placeholder="0.000"
          value={formData.center_charges}
          onChange={(e) => {
            clearFieldError('center_charges');
            setFormData({ ...formData, center_charges: e.target.value });
          }}
          className={fieldInputClass(!!fieldErrors.center_charges)}
        />
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
          ROP Charges (OMR) <RequiredStar />
        </label>
        <input
          type="number"
          step="0.001"
          min="0"
          readOnly={isReadOnly}
          placeholder="0.000"
          value={formData.rop_charges}
          onChange={(e) => {
            clearFieldError('rop_charges');
            setFormData({ ...formData, rop_charges: e.target.value });
          }}
          className={fieldInputClass(!!fieldErrors.rop_charges)}
        />
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
          Category Charges (OMR) <RequiredStar />
        </label>
        <input
          type="number"
          step="0.001"
          min="0"
          readOnly={isReadOnly}
          placeholder="0.000"
          value={formData.category_charges}
          onChange={(e) => {
            clearFieldError('category_charges');
            setFormData({ ...formData, category_charges: e.target.value });
          }}
          className={fieldInputClass(!!fieldErrors.category_charges)}
        />
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
          VAT (%) <RequiredStar />
        </label>
        <input
          type="number"
          step="0.1"
          min="0"
          max="100"
          readOnly={isReadOnly}
          placeholder="5.0"
          value={formData.vat_percent}
          onChange={(e) => {
            clearFieldError('vat_percent');
            setFormData({ ...formData, vat_percent: e.target.value });
          }}
          className={fieldInputClass(!!fieldErrors.vat_percent)}
        />
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
          Valid To <RequiredStar />
        </label>
        {isReadOnly ? (
          <input
            type="text"
            readOnly
            value={formData.validate_to}
            className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] bg-neutral-50"
          />
        ) : (
          <input
            type="date"
            value={formData.validate_to}
            onChange={(e) => {
              clearFieldError('validate_to');
              setFormData({ ...formData, validate_to: e.target.value });
            }}
            onClick={(e) => { try { e.currentTarget.showPicker?.(); } catch { /* already open */ } }}
            className={`${fieldInputClass(!!fieldErrors.validate_to)} cursor-pointer [&::-webkit-calendar-picker-indicator]:cursor-pointer`}
          />
        )}
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
          Grand Total (inc. VAT)
        </label>
        <input
          type="text"
          readOnly
          disabled
          value={`OMR ${isReadOnly && selectedItem ? Number(selectedItem.grand_total).toFixed(3) : computedGrandTotal}`}
          className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] bg-neutral-50 font-bold"
        />
      </div>

      {!isReadOnly && (
        <ToggleSwitch
          label="Status"
          checked={formData.status === 'Active'}
          onChange={(val) =>
            setFormData((prev) => ({
              ...prev,
              status: val ? 'Active' : 'Inactive',
            }))
          }
        />
      )}

      {/* <div className="flex items-center justify-between py-2 border-t border-b border-neutral-100">
        <div className="flex flex-col text-left">
          <span className="text-[14px] font-semibold text-[#344054]">Enable/Disable</span>
          <span className="text-[12.5px] text-[#667085]">Turn this specific charge configuration on or off</span>
        </div>
      )}

      {/* View mode metadata */}
      {drawerMode === DrawerMode.VIEW && selectedItem && (
        <div className="pt-2 space-y-3 border-t border-neutral-100 text-[14px]">
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Record status</span>
            <StatusBadge status={selectedItem.status} />
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Record ID</span>
            <span className="font-mono font-bold text-neutral-800">{selectedItem.id}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Charge ID</span>
            <span className="font-mono font-bold text-neutral-800">#{selectedItem.charge_id}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Grand Total</span>
            <span className="font-bold text-neutral-900">OMR {Number(selectedItem.grand_total).toFixed(3)}</span>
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
      {showLogs ? (
        <EntityAuditLogView entityType="Charge" onBack={closeLogs} />
      ) : (
      <DataTable
        data={charges}
        columns={columns}
        loading={isLoading}
        showColumnVisibility={false}
        searchPlaceholder="Search by"
        animatedSearchHints={['Centre Name', 'Vehicle Type', 'Category', 'Status']}
        filterFields={[
          { id: 'status', label: 'Status', selectType: 'single' },
        ]}
        defaultPageSize={8}
        onRowClick={handleOpenView}
        rightElement={
          <div className="flex items-center gap-2">
            <AuditLogToolbarButton onClick={openLogs} />
            <PermissionGate permission={PERMISSIONS.MASTERS_CREATE}>
              <CreateButton label="Add Charge" onClick={handleOpenAddModal} />
            </PermissionGate>
          </div>
        }
      />
      )}

      <SideDrawer
        open={drawerOpen}
        onOpenChange={(open) => { if (!open) closeDrawer(); }}
        title={drawerTitle}
        size="md"
        showCloseButton={false}
        bodyClassName="pt-6"
        footer={drawerFooter}
      >
        {drawerMode === DrawerMode.VIEW ? (
          renderFormFields()
        ) : (
          <form id="charge-master-form" onSubmit={drawerMode === DrawerMode.CREATE ? handleCreate : handleEditSave}>
            {renderFormFields()}
          </form>
        )}
      </SideDrawer>

      <ConfirmationModal
        variant="danger"
        isOpen={showDeleteModal}
        onClose={() => { setShowDeleteModal(false); setDeleteId(null); }}
        onConfirm={confirmDelete}
        title="Delete Charge Record"
        message="Are you sure you want to delete this record? This action cannot be undone."
        isSubmitting={isSubmitting}
      />

      <ConfirmationModal
        variant="warning"
        isOpen={showInactiveModal}
        onClose={() => { setShowInactiveModal(false); setInactiveTarget(null); }}
        onConfirm={confirmInactive}
        title="Inactive Charge"
        message="Do you want to set this Charge to Inactive?"
        confirmText="Yes, Inactive"
        isSubmitting={isSubmitting}
      />
    </div>
  );
};

export default ChargesMasterPage;
