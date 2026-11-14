import { toast } from 'sonner';
import { formatDateOnly } from '@/utils/format';
import { Pencil, Trash2, UserX } from 'lucide-react';
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';

import { DrawerMode } from '@/enum/common.enum';
import type { ApiLine, LineListParams } from '@/types/line.interface';
import type { ColumnDef } from '@/types/ui.interfaces';
import type { ApiAdminPc, AdminPcListParams } from '@/types/admin-pc.interface';
import type { ApiCentre } from '@/types/center.interface';
import { getUser } from '@/utils/storage';

import { PERMISSIONS } from '@/constants/permissions';
import { getApiErrorMessage } from '@/lib/apiResponse';

import { cn } from '@/utils/cn';
import { toastLoadApiError } from '@/utils/apiErrorToast';
import { formatIpv4Input, isValidIpv4 } from '@/utils/validators';
import { masterService } from '@/features/masters/api/masters.api';

import { DataTable } from '@/components/ui/DataTable';
import { RowActions } from '@/components/ui/RowActions';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { CreateButton } from '@/components/ui/CreateButton';
import { PermissionGate } from '@/components/PermissionGate';
import { SideDrawer, RequiredStar } from '@/components/ui/SideDrawer';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import {
  AuditLogToolbarButton,
  EntityAuditLogView,
  useEntityAuditLogToggle,
} from '@/features/audit-logs/hooks/useEntityAuditLogToggle';


type MultiSelectOption = {
  label: string;
  value: string;
  /** Shown but not selectable — e.g. a line another Admin PC already uses. */
  disabled?: boolean;
  /** Why it is disabled, shown after the label. */
  hint?: string;
};

function CustomMultiSelect({ label, options, value, onChange, disabled, error, emptyText = 'No data', allDisabledText }: {
  label: string;
  options: MultiSelectOption[];
  value: string[];
  onChange: (val: string[]) => void;
  disabled?: boolean;
  error?: boolean;
  /** Shown when there are no options at all. */
  emptyText?: string;
  /** Shown above the list when every option is disabled. */
  allDisabledText?: string;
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

  const selectedOptions = options.filter(opt => value.includes(opt.value));
  const displayText = selectedOptions.length > 0
    ? selectedOptions.map(opt => opt.label).join(', ')
    : label;

  const allDisabled = options.length > 0 && options.every((opt) => opt.disabled);

  const handleToggle = (val: string) => {
    if (options.find((opt) => opt.value === val)?.disabled) return;
    if (value.includes(val)) {
      onChange(value.filter(v => v !== val));
    } else {
      onChange([...value, val]);
    }
  };

  return (
    <div className="relative w-full text-left" ref={ref}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'flex items-center justify-between w-full bg-white border text-[#101828] text-sm font-normal rounded-xl px-3.5 py-2.5 hover:bg-neutral-50 transition-all shadow-sm cursor-pointer disabled:bg-neutral-50 disabled:text-neutral-400 disabled:cursor-not-allowed',
          error ? 'border-red-300 ring-1 ring-red-200' : 'border-[#d0d5dd]',
        )}
      >
        <span className="truncate">{displayText}</span>
        <svg className="w-4 h-4 ml-2 text-gray-500 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && !disabled && (
        <div className="absolute left-0 mt-1.5 w-full bg-white border border-neutral-200 rounded-xl shadow-lg py-1.5 z-50 animate-fadeInMenu text-left max-h-60 overflow-y-auto">
          {options.length === 0 ? (
            <div className="px-4 py-2.5 text-sm font-semibold text-neutral-400 text-center">{emptyText}</div>
          ) : (
            <>
              {allDisabled && allDisabledText && (
                <div className="px-4 py-2 text-[12.5px] font-medium text-amber-700 bg-amber-50 border-b border-amber-100">
                  {allDisabledText}
                </div>
              )}
              {options.map(opt => {
                const isSelected = value.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={opt.disabled}
                    aria-disabled={opt.disabled}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleToggle(opt.value);
                    }}
                    className={cn(
                      "flex items-center justify-between w-full px-4 py-2.5 text-sm font-semibold transition-colors text-left first:rounded-t-xl last:rounded-b-xl",
                      opt.disabled
                        ? "text-neutral-400 cursor-not-allowed"
                        : isSelected
                          ? "bg-neutral-100 text-[#101828] cursor-pointer"
                          : "text-[#344054] hover:bg-neutral-50 cursor-pointer"
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className={cn(
                        "w-4 h-4 border rounded shrink-0 flex items-center justify-center transition-colors",
                        opt.disabled ? "border-neutral-200 bg-neutral-100" : isSelected ? "bg-[#101828] border-[#101828]" : "border-neutral-300",
                      )}>
                        {isSelected && (
                          <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </div>
                      <span className="truncate">
                        {opt.label}
                        {opt.hint && <span className="font-medium text-neutral-400"> — {opt.hint}</span>}
                      </span>
                    </div>
                  </button>
                );
              })}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function CustomSingleSelect({ label, options, value, onChange, disabled, error }: {
  label: string;
  options: { label: string, value: string }[];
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
  const displayText = selectedOption ? selectedOption.label : label;

  const handleSelect = (val: string) => {
    onChange(val);
    setIsOpen(false);
  };

  return (
    <div className="relative w-full text-left" ref={ref}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'flex items-center justify-between w-full bg-white border text-[#101828] text-sm font-normal rounded-xl px-3.5 py-2.5 hover:bg-neutral-50 transition-all shadow-sm cursor-pointer disabled:bg-neutral-50 disabled:text-neutral-400 disabled:cursor-not-allowed',
          error ? 'border-red-300 ring-1 ring-red-200' : 'border-[#d0d5dd]',
        )}
      >
        <span className="truncate">{displayText}</span>
        <svg className="w-4 h-4 ml-2 text-gray-500 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && !disabled && (
        <div className="absolute left-0 mt-1.5 w-full bg-white border border-neutral-200 rounded-xl shadow-lg py-1.5 z-50 animate-fadeInMenu text-left max-h-60 overflow-y-auto">
          {options.length === 0 ? (
            <div className="px-4 py-2.5 text-sm font-semibold text-neutral-400 text-center">No data</div>
          ) : (
            options.map(opt => {
              const isSelected = value === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleSelect(opt.value);
                  }}
                  className={cn(
                    "flex items-center justify-between w-full px-4 py-2.5 text-sm font-semibold cursor-pointer transition-colors text-left first:rounded-t-xl last:rounded-b-xl",
                    isSelected ? "bg-neutral-100 text-[#101828]" : "text-[#344054] hover:bg-neutral-50"
                  )}
                >
                  <span>{opt.label}</span>
                  {isSelected && (
                    <svg className="w-4 h-4 text-gray-700" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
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

type AdminPcFieldKey = 'name' | 'ip_address' | 'center_id' | 'line_id';
type AdminPcFieldErrors = Partial<Record<AdminPcFieldKey, boolean>>;

const fieldInputClass = (error: boolean) =>
  `w-full px-3.5 py-2.5 border rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none transition-all shadow-sm read-only:bg-neutral-50 ${
    error
      ? 'border-red-300 ring-1 ring-red-200 focus:border-red-300 focus:ring-red-200'
      : 'border-[#d0d5dd] focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400'
  }`;

const AdminPcMasterPage: React.FC = () => {
  const { showLogs, openLogs, closeLogs } = useEntityAuditLogToggle();
  const [pcs, setPcs] = useState<ApiAdminPc[]>([]);
  const [lines, setLines] = useState<ApiLine[]>([]);
  const [centres, setCentres] = useState<ApiCentre[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const user = useMemo(() => getUser(), []);
  const isGlobalActor = useMemo(() => user?.access_scope === 'global', [user]);

  // Drawer & Modal States
  const [drawerMode, setDrawerMode] = useState<DrawerMode | null>(null);
  const [selectedItem, setSelectedItem] = useState<ApiAdminPc | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [showInactiveModal, setShowInactiveModal] = useState(false);
  const [inactiveTarget, setInactiveTarget] = useState<ApiAdminPc | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    ip_address: '',
    line_id: [] as string[],
    description: '',
    center_id: '',
    status: 'Active' as 'Active' | 'Inactive',
  });
  const [fieldErrors, setFieldErrors] = useState<AdminPcFieldErrors>({});

  const clearFieldError = (field: AdminPcFieldKey) => {
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: false } : prev));
  };

  // A line belongs to at most one active Admin PC (enforced again by the
  // backend). Map each line another active PC already holds to that PC's code,
  // so the picker can say who has it rather than silently hiding it. The PC
  // being edited is skipped — its own lines must stay selectable.
  const lineOwnerCodes = useMemo(() => {
    const owners = new Map<string, string>();
    pcs.forEach((pc) => {
      if (selectedItem && pc.id === selectedItem.id) {
        return;
      }
      if (pc.status === 'Active' && pc.lines) {
        pc.lines.forEach((l) => owners.set(l.id, pc.code));
      }
    });
    return owners;
  }, [pcs, selectedItem]);

  const selectedCenterId = isGlobalActor ? formData.center_id : (user?.center_id || '');

  // The selected centre's lines. Lines held by another PC are listed but
  // disabled, with the holder named.
  const availableLineOptions = useMemo<MultiSelectOption[]>(() => {
    return lines
      .filter((l) => !selectedCenterId || l.centre_id === selectedCenterId)
      .map((l) => {
        const owner = lineOwnerCodes.get(l.id);
        return {
          label: l.centre?.centre_name
            ? `${l.name} (${l.centre.centre_name})`
            : l.name,
          value: l.id,
          disabled: owner !== undefined,
          hint: owner !== undefined ? `used by ${owner}` : undefined,
        };
      });
  }, [lines, lineOwnerCodes, selectedCenterId]);

  const fetchCentres = async () => {
    try {
      const response = await masterService.centres.getAll({ nonPaginated: true });
      setCentres(response.data.filter((c) => c.status === 'Active'));
    } catch {
      setCentres([]);
    }
  };

  const fetchLines = async () => {
    try {
      const params: LineListParams = { nonPaginated: true };
      if (!isGlobalActor && user?.center_id) {
        params.centre_id = user.center_id;
      }
      const response = await masterService.lines.getAll(params);
      setLines(response.data.filter((l) => l.status === 'Active'));
    } catch {
      setLines([]);
    }
  };

  const fetchPcs = async () => {
    setIsLoading(true);
    try {
      const params: AdminPcListParams = { limit: 1000 };
      if (!isGlobalActor && user?.center_id) {
        params.center_id = user.center_id;
      }
      const result = await masterService.pcs.getAll(params);
      setPcs(result.data);
    } catch (err) {
      toastLoadApiError(err, 'Failed to retrieve Admin PC records.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void fetchLines();
    void fetchPcs();
    void fetchCentres();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCenterChange = (centerId: string) => {
    clearFieldError('center_id');
    clearFieldError('line_id');
    setFormData((prev) => ({
      ...prev,
      center_id: centerId,
      line_id: [],
    }));
  };

  const resetForm = () => {
    setFormData({
      name: '',
      code: '',
      ip_address: '',
      line_id: [],
      description: '',
      center_id: user?.center_id || '',
      status: 'Active',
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

  const handleOpenEdit = (item: ApiAdminPc) => {
    setSelectedItem(item);
    setFormData({
      name: item.name,
      code: item.code,
      ip_address: item.ip_address,
      line_id: item.line_ids ?? [],
      description: item.description || '',
      center_id: item.center_id || '',
      status: item.status,
    });
    setFieldErrors({});
    setDrawerMode(DrawerMode.EDIT);
  };

  const handleOpenView = (item: ApiAdminPc) => {
    setSelectedItem(item);
    setFormData({
      name: item.name,
      code: item.code,
      ip_address: item.ip_address,
      line_id: item.line_ids ?? [],
      description: item.description || '',
      center_id: item.center_id || '',
      status: item.status,
    });
    setFieldErrors({});
    setDrawerMode(DrawerMode.VIEW);
  };

  const validateForm = (): boolean => {
    const errors: AdminPcFieldErrors = {};
    const ipAddress = formData.ip_address.trim();

    if (!formData.name.trim()) errors.name = true;
    if (!isValidIpv4(ipAddress)) errors.ip_address = true;
    if (isGlobalActor && !formData.center_id) errors.center_id = true;
    if (!formData.line_id || formData.line_id.length === 0) errors.line_id = true;

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (!formData.name.trim()) {
        toast.error('Name is required.');
      } else if (!ipAddress) {
        toast.error('IP Address is required.');
      } else if (!isValidIpv4(ipAddress)) {
        toast.error('Enter a valid IPv4 address (e.g. 192.168.1.100).');
      } else if (isGlobalActor && !formData.center_id) {
        toast.error('Please select a center.');
      } else {
        toast.error('Please assign at least one line.');
      }
      return false;
    }

    setFieldErrors({});
    return true;
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    const ipAddress = formData.ip_address.trim();
    setIsSubmitting(true);
    try {
      await masterService.pcs.create({
        name: formData.name.trim(),
        ip_address: ipAddress,
        line_ids: formData.line_id,
        description: formData.description.trim() || undefined,
        center_id: isGlobalActor ? formData.center_id : (user?.center_id || undefined),
        status: formData.status,
      });
      closeDrawer();
      fetchPcs();
      toast.success('Admin PC master record created successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create Admin PC record.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    if (!validateForm()) return;
    const ipAddress = formData.ip_address.trim();
    setIsSubmitting(true);
    try {
      await masterService.pcs.update(selectedItem.id, {
        name: formData.name.trim(),
        ip_address: ipAddress,
        line_ids: formData.line_id,
        description: formData.description.trim() || undefined,
        center_id: isGlobalActor ? formData.center_id : (user?.center_id || undefined),
        status: formData.status,
      });
      closeDrawer();
      fetchPcs();
      toast.success('Admin PC master record updated successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update Admin PC record.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const openInactiveModal = (item: ApiAdminPc) => {
    if (item.status !== 'Active') {
      toast.info('Only active records can be set to inactive from this action.');
      return;
    }
    setInactiveTarget(item);
    setShowInactiveModal(true);
  };

  const confirmInactive = async () => {
    if (!inactiveTarget) return;
    setIsSubmitting(true);
    try {
      await masterService.pcs.update(inactiveTarget.id, { status: 'Inactive' });
      setShowInactiveModal(false);
      setInactiveTarget(null);
      fetchPcs();
      toast.success('Admin PC set to inactive successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update Admin PC status.'));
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
    try {
      await masterService.pcs.delete(deleteId);
      setShowDeleteModal(false);
      setDeleteId(null);
      fetchPcs();
      toast.success('Admin PC record deleted successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete Admin PC record.'));
      setShowDeleteModal(false);
      setDeleteId(null);
    }
  };

  const formatDate = useCallback((dateStr: string) => {
    if (!dateStr) return '—';
    try {
      return formatDateOnly(dateStr);
    } catch {
      return dateStr;
    }
  }, []);

  const columns = useMemo<ColumnDef<ApiAdminPc>[]>(() => {
    const cols: ColumnDef<ApiAdminPc>[] = [
      {
        id: 'name',
        header: 'Name',
        accessorKey: 'name',
        cell: ({ value }) => <span className="font-semibold text-gray-900 text-[13.5px]">{value}</span>,
        enableSorting: true,
        enableHiding: false,
      },
      {
        id: 'code',
        header: 'Code',
        accessorKey: 'code',
        cell: ({ value }) => <span className="text-gray-600 font-medium font-mono">{value}</span>,
        enableSorting: true,
      },
    ];

    if (isGlobalActor) {
      cols.push({
        id: 'centre',
        header: 'Center',
        cell: ({ row }) => (
          <span className="text-gray-600 font-semibold">
            {row.centre?.centre_name || '—'}
          </span>
        ),
        enableSorting: false,
      });
    }

    cols.push(
      {
        id: 'ip_address',
        header: 'IP Address',
        accessorKey: 'ip_address',
        cell: ({ value }) => <span className="text-gray-600 font-medium font-mono">{value}</span>,
        enableSorting: true,
      },
      {
        id: 'line',
        header: 'Line',
        cell: ({ row }) => (
          <span className="text-gray-600 font-semibold">
            {row.lines && row.lines.length > 0
              ? row.lines.map((l) => l.name).join(', ')
              : '—'}
          </span>
        ),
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
        id: 'created_at',
        header: 'Created',
        accessorKey: 'created_at',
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
      }
    );

    return cols;
  }, [isGlobalActor, formatDate]);

  const isReadOnly = drawerMode === 'view';
  const drawerOpen = drawerMode !== null;

  const drawerTitle =
    drawerMode === 'create' ? 'Add Admin PC'
      : drawerMode === 'edit' ? 'Edit Admin PC'
        : 'Admin PC Details';

  const drawerFooter = drawerMode === 'view' ? (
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
        form="admin-pc-master-form"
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
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Name <RequiredStar /></label>
        <input
          type="text"
          readOnly={isReadOnly}
          placeholder="Enter name"
          value={formData.name}
          onChange={(e) => {
            clearFieldError('name');
            setFormData({ ...formData, name: e.target.value.replace(/[^a-zA-Z0-9\s-_]/g, '') });
          }}
          className={fieldInputClass(!!fieldErrors.name)}
        />
      </div>

      {(drawerMode === 'edit' || drawerMode === 'view') && (
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Code</label>
          <input
            type="text"
            readOnly
            value={formData.code}
            className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] bg-neutral-50 focus:outline-none cursor-not-allowed shadow-sm"
          />
        </div>
      )}

      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">IP Address <RequiredStar /></label>
        <input
          type="text"
          readOnly={isReadOnly}
          inputMode="decimal"
          autoComplete="off"
          placeholder="192.168.1.100"
          maxLength={15}
          value={formData.ip_address}
          onChange={(e) => {
            clearFieldError('ip_address');
            setFormData({ ...formData, ip_address: formatIpv4Input(e.target.value) });
          }}
          className={`${fieldInputClass(!!fieldErrors.ip_address)} font-mono`}
        />
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Center <RequiredStar /></label>
        {isReadOnly || !isGlobalActor ? (
          <CustomSingleSelect
            label="Select Center"
            value={formData.center_id || user?.center_id || ''}
            onChange={() => {}}
            disabled={true}
            error={!!fieldErrors.center_id}
            options={centres.map((c) => ({
              label: c.centre_name,
              value: c.id,
            }))}
          />
        ) : (
          <CustomSingleSelect
            label="Select Center"
            value={formData.center_id}
            onChange={(val) => handleCenterChange(val)}
            error={!!fieldErrors.center_id}
            options={centres.map((c) => ({
              label: c.centre_name,
              value: c.id,
            }))}
          />
        )}
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Line <RequiredStar /></label>
        {isReadOnly ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
            {Array.isArray(formData.line_id) && formData.line_id.length > 0 ? (
              formData.line_id.map((id) => {
                const line = lines.find((l) => l.id === id);
                const label = line
                  ? line.centre?.centre_name
                    ? `${line.name} (${line.centre.centre_name})`
                    : line.name
                  : id;
                return (
                  <div
                    key={id}
                    className="flex items-center justify-between px-3.5 py-2 border border-neutral-200 bg-neutral-50 rounded-xl text-[13px] font-medium text-neutral-600 shadow-sm"
                  >
                    <span className="truncate">{label}</span>
                  </div>
                );
              })
            ) : (
              <span className="text-[14.5px] text-gray-500 italic">—</span>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <CustomMultiSelect
              label="Select Line(s)"
              value={formData.line_id as string[]}
              error={!!fieldErrors.line_id}
              onChange={(val) => {
                clearFieldError('line_id');
                setFormData({ ...formData, line_id: val });
              }}
              options={availableLineOptions}
              emptyText={selectedCenterId ? 'This centre has no active lines.' : 'Select a center first.'}
              allDisabledText={
                selectedCenterId
                  ? 'All lines at this centre are assigned to other Admin PCs.'
                  : 'All lines are assigned to other Admin PCs.'
              }
            />
            {Array.isArray(formData.line_id) && formData.line_id.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                {formData.line_id.map((id) => {
                  const line = lines.find((l) => l.id === id);
                  const label = line
                    ? line.centre?.centre_name
                      ? `${line.name} (${line.centre.centre_name})`
                      : line.name
                    : id;
                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between px-3.5 py-2 border border-[#d0d5dd] bg-white hover:bg-neutral-50 rounded-xl text-[13px] font-semibold text-neutral-700 shadow-sm transition-all"
                    >
                      <span className="truncate pr-2">{label}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const current = formData.line_id as string[];
                          setFormData({
                            ...formData,
                            line_id: current.filter((v) => v !== id),
                          });
                        }}
                        className="text-neutral-400 hover:text-red-500 transition-colors p-0.5 cursor-pointer shrink-0"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Description</label>
        <textarea
          readOnly={isReadOnly}
          placeholder="Enter description"
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          rows={3}
          className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm resize-none read-only:bg-neutral-50"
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

      {drawerMode === 'view' && selectedItem && (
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
            <span className="text-gray-400">PC ID</span>
            <span className="font-mono font-bold text-neutral-800">#{selectedItem.admin_pc_id}</span>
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
        <EntityAuditLogView entityType="AdminPc" onBack={closeLogs} />
      ) : (
      <DataTable
        data={pcs}
        columns={columns}
        loading={isLoading}
        showColumnVisibility={false}
        searchPlaceholder="Search by"
        animatedSearchHints={['Name', 'Code', 'IP Address', 'Center', 'Status']}
        filterFields={[{ id: 'status', label: 'Status', selectType: 'single' }]}
        defaultPageSize={8}
        onRowClick={handleOpenView}
        rightElement={
          <div className="flex items-center gap-2">
            <AuditLogToolbarButton onClick={openLogs} />
            <PermissionGate permission={PERMISSIONS.MASTERS_CREATE}>
              <CreateButton label="Add Admin PC" onClick={handleOpenAddModal} />
            </PermissionGate>
          </div>
        }
      />
      )}

      <SideDrawer
        open={drawerOpen}
        onOpenChange={(open: boolean) => {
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
          <form id="admin-pc-master-form" onSubmit={drawerMode === 'create' ? handleCreate : handleEditSave}>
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
        title="Delete Admin PC"
        message="Are you sure you want to delete this record? This action cannot be undone."
        isSubmitting={isSubmitting}
      />

      <ConfirmationModal
        variant="warning"
        isOpen={showInactiveModal}
        onClose={() => {
          setShowInactiveModal(false);
          setInactiveTarget(null);
        }}
        onConfirm={confirmInactive}
        title="Inactive Admin PC"
        message="Do you want to set this Admin PC to Inactive?"
        confirmText="Yes, Inactive"
        isSubmitting={isSubmitting}
      />
    </div>
  );
};

export default AdminPcMasterPage;
