import React, { useState, useEffect, useMemo, useRef } from 'react';
import { formatDateOnly } from '@/utils/format';
import { masterService } from '@/features/masters/api/masters.api';
import type { ApiLaneOption, ApiLine } from '@/types/line.interface';
import type { ApiCentre } from '@/types/center.interface';
import { getApiErrorMessage } from '@/lib/apiResponse';
import { toastLoadApiError } from '@/utils/apiErrorToast';
import { toast } from 'sonner';
import { Pencil, Trash2, UserX } from 'lucide-react';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { DataTable } from '@/components/ui/DataTable';
import { RowActions } from '@/components/ui/RowActions';
import type { ColumnDef } from '@/types/ui.interfaces';
import { PermissionGate } from '@/components/PermissionGate';
import { PERMISSIONS } from '@/constants/permissions';
import { cn } from '@/utils/cn';
import { SideDrawer, RequiredStar } from '@/components/ui/SideDrawer';
import { CreateButton } from '@/components/ui/CreateButton';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  AuditLogToolbarButton,
  EntityAuditLogView,
  useEntityAuditLogToggle,
} from '@/features/audit-logs/hooks/useEntityAuditLogToggle';


function CustomSelect({ label, options, value, onChange, disabled, error }: {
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

  return (
    <div className="relative w-full text-left" ref={ref}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'flex items-center justify-between w-full bg-white border text-[#101828] text-sm font-normal rounded-lg px-3.5 py-2.5 hover:bg-neutral-50 transition-all shadow-sm cursor-pointer disabled:bg-neutral-50 disabled:text-neutral-400 disabled:cursor-not-allowed',
          error
            ? 'border-red-300 ring-1 ring-red-200'
            : 'border-[#d0d5dd]',
        )}
      >
        <span className={cn('truncate', !selectedOption && 'font-normal text-slate-400')}>{selectedOption ? selectedOption.label : label}</span>
        <svg className="w-4 h-4 ml-2 text-gray-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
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
                  onClick={() => {
                    onChange(opt.value);
                    setIsOpen(false);
                  }}
                  className={cn(
                    "flex items-center justify-between w-full px-4 py-2.5 text-sm font-semibold cursor-pointer transition-colors text-left first:rounded-t-lg last:rounded-b-lg",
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

type DrawerMode = 'create' | 'edit' | 'view' | null;
type LineFieldKey = 'name' | 'code' | 'centre_id';
type LineFieldErrors = Partial<Record<LineFieldKey, boolean>>;

const fieldInputClass = (error: boolean) =>
  `w-full px-3.5 py-2.5 border rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none transition-all shadow-sm disabled:bg-neutral-50 ${
    error
      ? 'border-red-300 ring-1 ring-red-200 focus:border-red-300 focus:ring-red-200'
      : 'border-[#d0d5dd] focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400'
  }`;

/**
 * Reads the structured 409 the API returns when a lane is already held.
 * Returns null for any other error so ordinary failures still surface as
 * toasts rather than a confirmation prompt.
 */
function getLaneConflict(
  err: unknown,
): { lane_id: string; message: string } | null {
  const body = (err as { response?: { data?: { data?: unknown } } })?.response
    ?.data?.data as
    | { conflict?: string; lane_id?: string; message?: string }
    | undefined;
  if (body?.conflict !== 'LANE_TAKEN') return null;
  return {
    lane_id: body.lane_id ?? '',
    message: body.message ?? 'This lane is already assigned to another line.',
  };
}

const LineMasterPage: React.FC = () => {
  const { showLogs, openLogs, closeLogs } = useEntityAuditLogToggle();
  const [lines, setLines] = useState<ApiLine[]>([]);
  const [centres, setCentres] = useState<ApiCentre[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Drawer & Modal States
  const [drawerMode, setDrawerMode] = useState<DrawerMode>(null);
  const [selectedItem, setSelectedItem] = useState<ApiLine | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [showInactiveModal, setShowInactiveModal] = useState(false);
  const [inactiveTarget, setInactiveTarget] = useState<ApiLine | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    centre_id: '',
    display_order: 1,
    provider_lane_id: '',
    description: '',
    status: 'Active' as 'Active' | 'Inactive',
  });
  const [fieldErrors, setFieldErrors] = useState<LineFieldErrors>({});

  // Provider lanes for the centre selected in the form. Scoped per centre
  // because lanes belong to that centre's branch, so the list changes whenever
  // the centre does.
  const [laneConflict, setLaneConflict] = useState<{
    message: string;
    save: (confirmLaneSwap: boolean) => Promise<unknown>;
  } | null>(null);

  const [lanes, setLanes] = useState<ApiLaneOption[]>([]);
  const [lanesLoading, setLanesLoading] = useState(false);

  useEffect(() => {
    if (!formData.centre_id) {
      setLanes([]);
      return;
    }
    let active = true;
    setLanesLoading(true);
    masterService.centres
      .getLanes(formData.centre_id)
      .then((result) => {
        if (active) setLanes(result);
      })
      .catch(() => {
        // An unreachable provider must not block editing the rest of the line.
        if (active) setLanes([]);
      })
      .finally(() => {
        if (active) setLanesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [formData.centre_id]);

  const laneOptions = useMemo(
    () => [
      { label: 'Not mapped', value: '' },
      ...lanes.map((lane) => ({
        // A lane held by another line is still offered — taking it swaps the
        // two — but the label makes that a visible decision.
        label: lane.held_by_line_code
          ? `${lane.lane_id} — ${lane.name} (currently ${lane.held_by_line_code})`
          : `${lane.lane_id} — ${lane.name}`,
        value: lane.lane_id,
      })),
    ],
    [lanes],
  );

  const laneLabel = lanesLoading
    ? 'Loading lanes…'
    : (laneOptions.find((o) => o.value === formData.provider_lane_id)?.label ??
      'Not mapped');

  const clearFieldError = (field: LineFieldKey) => {
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: false } : prev));
  };

  // Fetch lines on component mount
  const fetchLines = async () => {
    setIsLoading(true);
    try {
      const result = await masterService.lines.getAll({
        nonPaginated: true,
      });
      setLines(result.data);
    } catch (err) {
      toastLoadApiError(err, 'Failed to retrieve line records.');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchCentres = async () => {
    try {
      const result = await masterService.centres.getAll({ nonPaginated: true });
      setCentres(result.data.filter((c) => c.status === 'Active'));
    } catch {
      setCentres([]);
    }
  };

  useEffect(() => {
    void fetchCentres();
    fetchLines();
  }, []);

  const resetForm = () => {
    setFormData({
      name: '',
      code: '',
      centre_id: '',
      display_order: 1,
      provider_lane_id: '',
      description: '',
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
    setDrawerMode('create');
  };

  const handleOpenEdit = (item: ApiLine) => {
    setSelectedItem(item);
    setFormData({
      name: item.name,
      code: item.code,
      centre_id: item.centre_id,
      display_order: item.display_order,
      provider_lane_id: item.provider_lane_id || '',
      description: item.description || '',
      status: item.status,
    });
    setFieldErrors({});
    setDrawerMode('edit');
  };

  const handleOpenView = (item: ApiLine) => {
    setSelectedItem(item);
    setFormData({
      name: item.name,
      code: item.code,
      centre_id: item.centre_id,
      display_order: item.display_order,
      provider_lane_id: item.provider_lane_id || '',
      description: item.description || '',
      status: item.status,
    });
    setFieldErrors({});
    setDrawerMode('view');
  };

  const validateForm = (): boolean => {
    const errors: LineFieldErrors = {};
    if (!formData.name.trim()) errors.name = true;
    if (!formData.code.trim()) errors.code = true;
    if (!formData.centre_id) errors.centre_id = true;

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (!formData.name.trim()) {
        toast.error('Line Name is required.');
      } else if (!formData.code.trim()) {
        toast.error('Line Code is required.');
      } else {
        toast.error('Center selection is required.');
      }
      return false;
    }

    setFieldErrors({});

    const order = Number(formData.display_order);
    if (isNaN(order) || order <= 0) {
      toast.error('Display Order must be a valid positive number.');
      return false;
    }
    return true;
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    setIsSubmitting(true);

    try {
      await masterService.lines.create({
        name: formData.name.trim(),
        code: formData.code.trim(),
        centre_id: formData.centre_id,
        display_order: formData.display_order,
        // Empty clears the mapping; the API treats null as unset.
        provider_lane_id: formData.provider_lane_id.trim().toUpperCase() || null,
        description: formData.description.trim() || undefined,
        status: formData.status,
      });
      closeDrawer();
      fetchLines();
      toast.success('Line master record created successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create line record.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    if (!validateForm()) return;
    setIsSubmitting(true);

    const save = async (confirmLaneSwap: boolean) =>
      masterService.lines.update(selectedItem.id, {
        name: formData.name.trim(),
        code: formData.code.trim(),
        centre_id: formData.centre_id,
        display_order: formData.display_order,
        // Empty clears the mapping; the API treats null as unset.
        provider_lane_id: formData.provider_lane_id.trim().toUpperCase() || null,
        description: formData.description.trim() || undefined,
        status: formData.status,
        ...(confirmLaneSwap ? { confirm_lane_swap: true } : {}),
      });

    try {
      await save(false);
      closeDrawer();
      fetchLines();
      toast.success('Line master record updated successfully.');
    } catch (err) {
      // The API answers 409 LANE_TAKEN when another line already holds the
      // chosen lane. Taking it exchanges the two lanes, so it is a deliberate
      // decision rather than something to apply silently.
      const conflict = getLaneConflict(err);
      if (conflict) {
        setLaneConflict({ message: conflict.message, save });
        setIsSubmitting(false);
        return;
      }
      toast.error(getApiErrorMessage(err, 'Failed to update line record.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const openInactiveModal = (item: ApiLine) => {
    if (item.status !== 'Active') {
      toast.info('Only active lines can be set to inactive.');
      return;
    }
    setInactiveTarget(item);
    setShowInactiveModal(true);
  };

  const confirmInactive = async () => {
    if (!inactiveTarget) return;
    setIsSubmitting(true);
    try {
      await masterService.lines.update(inactiveTarget.id, { status: 'Inactive' });
      setShowInactiveModal(false);
      setInactiveTarget(null);
      fetchLines();
      toast.success('Line set to inactive successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update line status.'));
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
      await masterService.lines.delete(deleteId);
      setShowDeleteModal(false);
      setDeleteId(null);
      fetchLines();
      toast.success('Line record deleted successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete line record.'));
      setShowDeleteModal(false);
      setDeleteId(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatDate = (dateString: string) => {
    try {
      const d = new Date(dateString);
      if (isNaN(d.getTime())) return dateString;
      return formatDateOnly(d.toISOString());
    } catch {
      return dateString;
    }
  };

  const columns = useMemo<ColumnDef<ApiLine>[]>(() => [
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
    {
      id: 'provider_lane_id',
      header: 'Lane',
      accessorKey: 'provider_lane_id',
      cell: ({ value }) =>
        value ? (
          <span className="text-gray-600 font-medium">{String(value)}</span>
        ) : (
          // Unmapped is a real state, not missing data: the centre may not be
          // linked to a provider branch yet.
          <span className="text-gray-300">—</span>
        ),
      enableSorting: true,
    },
    {
      id: 'center',
      header: 'Center',
      cell: ({ row }) => <span className="text-gray-600 font-semibold">{row.centre?.centre_name || '—'}</span>,
      enableSorting: false,
    },

    {
      id: 'description',
      header: 'Description',
      accessorKey: 'description',
      cell: ({ value }) => (
        <span className="text-gray-600 font-medium max-w-72 truncate block" title={value || '—'}>
          {value || '—'}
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
    },
  ], []);

  const drawerTitle =
    drawerMode === 'create'
      ? 'Add Line'
      : drawerMode === 'edit'
        ? 'Edit Line'
        : 'Line Details';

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
          form="line-master-form"
          disabled={isSubmitting}
          className="px-6 py-2 bg-[#1f2937] hover:bg-[#111827] text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer disabled:opacity-60"
        >
          {isSubmitting ? 'Saving...' : 'Save'}
        </button>
      </div>
    );

  const renderFormFields = () => (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Name <RequiredStar /></label>
          <input
            type="text"
            readOnly={isReadOnly}
            placeholder="Enter name"
            value={formData.name}
            onChange={(e) => {
              clearFieldError('name');
              setFormData({ ...formData, name: e.target.value.replace(/[^a-zA-Z0-9\s]/g, '') });
            }}
            className={fieldInputClass(!!fieldErrors.name)}
          />
        </div>
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Code <RequiredStar /></label>
          <input
            type="text"
            readOnly={isReadOnly}
            placeholder="Enter code"
            value={formData.code}
            onChange={(e) => {
              clearFieldError('code');
              setFormData({ ...formData, code: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '') });
            }}
            className={fieldInputClass(!!fieldErrors.code)}
          />
        </div>
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Center <RequiredStar /></label>
        <CustomSelect
          disabled={isReadOnly || isSubmitting || centres.length === 0}
          label="Select center"
          value={formData.centre_id}
          error={!!fieldErrors.centre_id}
          onChange={(val) => {
            clearFieldError('centre_id');
            setFormData({ ...formData, centre_id: val });
          }}
          options={(() => {
            const list = centres.map((center) => ({
              label: center.centre_name,
              value: center.id,
            }));
            if (selectedItem?.centre && !list.some(opt => opt.value === selectedItem.centre_id)) {
              list.push({
                label: `${selectedItem.centre.centre_name} (Inactive)`,
                value: selectedItem.centre_id,
              });
            }
            return list;
          })()}
        />
      </div>



      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
            Display order
          </label>
          <input
            type="number"
            min={1}
            readOnly={isReadOnly}
            value={formData.display_order}
            onChange={(e) =>
              setFormData({
                ...formData,
                display_order: Number(e.target.value) || 1,
              })
            }
            className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm disabled:bg-neutral-50 read-only:bg-neutral-50"
          />
          <p className="mt-1 text-[12px] text-gray-400">
            Position in the queue. Also decides which provider lane this line is
            matched to when a centre is linked.
          </p>
        </div>

        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
            Provider lane
          </label>
          {isReadOnly ? (
            <div className="rounded-xl border border-[#d0d5dd] bg-neutral-50 px-3.5 py-2.5 text-[14px] text-[#101828]">
              {formData.provider_lane_id || 'Not mapped'}
            </div>
          ) : (
            <CustomSelect
              label={laneLabel}
              value={formData.provider_lane_id}
              onChange={(val) =>
                setFormData({ ...formData, provider_lane_id: val })
              }
              options={laneOptions}
              disabled={!formData.centre_id || lanesLoading}
            />
          )}
          <p className="mt-1 text-[12px] text-gray-400">
            {!formData.centre_id
              ? 'Select a centre first.'
              : lanes.length === 0 && !lanesLoading
                ? 'This centre is not linked to a provider branch yet.'
                : "The appointment provider's lane this line runs on."}
          </p>
        </div>
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Description</label>
        <textarea
          readOnly={isReadOnly}
          placeholder="Enter description"
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          rows={3}
          className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all resize-none shadow-sm disabled:bg-neutral-50"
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
            <span className="text-gray-400">Line ID</span>
            <span className="font-mono font-bold text-neutral-800">#{selectedItem.line_id}</span>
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
    <div className="w-full flex flex-col relative">
      {showLogs ? (
        <EntityAuditLogView entityType="Line" onBack={closeLogs} />
      ) : (
      <DataTable
        data={lines}
        columns={columns}
        loading={isLoading}
        showColumnVisibility={false}
        searchPlaceholder="Search by"
        animatedSearchHints={['Name', 'Code', 'Center', 'Status']}
        filterFields={[{ id: 'status', label: 'Status', selectType: 'single' }]}
        defaultPageSize={8}
        onRowClick={handleOpenView}
        rightElement={
          <div className="flex items-center gap-2">
            <AuditLogToolbarButton onClick={openLogs} />
            <PermissionGate permission={PERMISSIONS.MASTERS_CREATE}>
              <CreateButton label="Add Line" onClick={handleOpenAddModal} />
            </PermissionGate>
          </div>
        }
      />
      )}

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
          <form id="line-master-form" onSubmit={drawerMode === 'create' ? handleCreate : handleEditSave}>
            {renderFormFields()}
          </form>
        )}
      </SideDrawer>

      <ConfirmationModal
        variant="warning"
        isOpen={laneConflict !== null}
        onClose={() => setLaneConflict(null)}
        onConfirm={async () => {
          if (!laneConflict) return;
          setIsSubmitting(true);
          try {
            // Re-send with the swap accepted: the two lines exchange lanes, so
            // neither is left unmapped.
            await laneConflict.save(true);
            setLaneConflict(null);
            closeDrawer();
            fetchLines();
            toast.success('Lanes swapped successfully.');
          } catch (err) {
            toast.error(getApiErrorMessage(err, 'Failed to swap lanes.'));
          } finally {
            setIsSubmitting(false);
          }
        }}
        title="Swap lanes?"
        message={laneConflict?.message ?? ''}
        isSubmitting={isSubmitting}
      />

      <ConfirmationModal
        variant="danger"
        isOpen={showDeleteModal}
        onClose={() => {
          setShowDeleteModal(false);
          setDeleteId(null);
        }}
        onConfirm={confirmDelete}
        title="Delete Line Master"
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
        title="Inactive Line"
        message="Do you want to set this Line to Inactive?"
        confirmText="Yes, Inactive"
        isSubmitting={isSubmitting}
      />
    </div>
  );
};

export default LineMasterPage;
