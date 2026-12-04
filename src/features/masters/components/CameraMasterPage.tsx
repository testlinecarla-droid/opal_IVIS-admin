import { toast } from 'sonner';
import { formatDateOnly, formatDateTime } from '@/utils/format';
import { Pencil, Trash2, UserX } from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';

import { PERMISSIONS } from '@/constants/permissions';

import { DrawerMode } from '@/enum/common.enum';
import type { ApiLine } from '@/types/line.interface';
import type { ColumnDef } from '@/types/ui.interfaces';
import type { ApiCamera } from '@/types/camera.interface';
import type { ApiCentre } from '@/types/center.interface';
import { getUser } from '@/utils/storage';

import { DataTable } from '@/components/ui/DataTable';
import { RowActions } from '@/components/ui/RowActions';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { getApiErrorMessage } from '@/lib/apiResponse';
import { toastLoadApiError } from '@/utils/apiErrorToast';
import { formatIpv4Input, isValidIpv4 } from '@/utils/validators';
import { masterService } from '@/features/masters/api/masters.api';
import { SideDrawer, RequiredStar } from '@/components/ui/SideDrawer';
import { CreateButton } from '@/components/ui/CreateButton';
import { PermissionGate } from '@/components/PermissionGate';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { useRef } from 'react';
import {
  AuditLogToolbarButton,
  EntityAuditLogView,
  useEntityAuditLogToggle,
} from '@/features/audit-logs/hooks/useEntityAuditLogToggle';

function CustomMultiSelect({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: { label: string; value: string }[];
  value: string[];
  onChange: (val: string[]) => void;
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

  const selectedOptions = options.filter((opt) => value.includes(opt.value));
  const displayText =
    selectedOptions.length > 0
      ? selectedOptions.map((opt) => opt.label).join(', ')
      : label;

  const handleToggle = (val: string) => {
    if (value.includes(val)) {
      onChange(value.filter((v) => v !== val));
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
        className="flex items-center justify-between w-full bg-white border border-[#d0d5dd] text-[#101828] text-sm font-normal rounded-xl px-3.5 py-2.5 hover:bg-neutral-50 transition-all shadow-sm cursor-pointer disabled:bg-neutral-50 disabled:text-neutral-400 disabled:cursor-not-allowed"
      >
        <span className="truncate">{displayText}</span>
        <svg
          className="w-4 h-4 ml-2 text-gray-500 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && !disabled && (
        <div className="absolute left-0 mt-1.5 w-full bg-white border border-neutral-200 rounded-xl shadow-lg py-1.5 z-50 animate-fadeInMenu text-left max-h-60 overflow-y-auto">
          {options.length === 0 ? (
            <div className="px-3.5 py-2 text-sm text-gray-500 italic">
              No options available
            </div>
          ) : (
            options.map((opt) => {
              const checked = value.includes(opt.value);
              return (
                <div
                  key={opt.value}
                  onClick={() => handleToggle(opt.value)}
                  className="flex items-center gap-3 px-3.5 py-2 hover:bg-neutral-50 cursor-pointer transition-all"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    readOnly
                    className="w-4 h-4 rounded text-black border-neutral-300 focus:ring-0 cursor-pointer"
                  />
                  <span className="text-sm font-medium text-neutral-700 select-none">
                    {opt.label}
                  </span>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

type CameraFieldKey =
  | 'camera_name'
  | 'code'
  | 'center_id'
  | 'line_ids'
  | 'ip_address'
  | 'port'
  | 'ftp_directory';
type CameraFieldErrors = Partial<Record<CameraFieldKey, boolean>>;

const fieldInputClass = (error: boolean) =>
  `w-full px-3.5 py-2.5 border rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none transition-all shadow-sm disabled:bg-neutral-50 read-only:bg-neutral-50 ${
    error
      ? 'border-red-300 ring-1 ring-red-200 focus:border-red-300 focus:ring-red-200'
      : 'border-[#d0d5dd] focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400'
  }`;

const CameraMasterPage: React.FC = () => {
  const { showLogs, openLogs, closeLogs } = useEntityAuditLogToggle();
  const [cameras, setCameras] = useState<ApiCamera[]>([]);
  const [lines, setLines] = useState<ApiLine[]>([]);
  const [centres, setCentres] = useState<ApiCentre[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const user = useMemo(() => getUser(), []);
  const isGlobalActor = useMemo(() => user?.access_scope === 'global', [user]);

  const [drawerMode, setDrawerMode] = useState<DrawerMode | null>(null);
  const [selectedItem, setSelectedItem] = useState<ApiCamera | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [showInactiveModal, setShowInactiveModal] = useState(false);
  const [inactiveTarget, setInactiveTarget] = useState<ApiCamera | null>(null);

  const [formData, setFormData] = useState({
    camera_name: '',
    code: '',
    line_ids: [] as string[],
    ip_address: '',
    port: 80,
    username: '',
    password: '',
    integration_method: 'ftp' as 'ftp' | 'http',
    ftp_directory: '',
    description: '',
    status: 'Active' as 'Active' | 'Inactive',
    rop_enabled: true,
    center_id: '',
  });
  const [fieldErrors, setFieldErrors] = useState<CameraFieldErrors>({});

  const clearFieldError = (field: CameraFieldKey) => {
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: false } : prev));
  };

  // Get all line IDs that are already assigned to other active cameras
  const assignedLineIds = useMemo(() => {
    const ids = new Set<string>();
    cameras.forEach((camera) => {
      // Ignore current camera being edited
      if (selectedItem && camera.id === selectedItem.id) {
        return;
      }
      if (camera.status === 'Active' && camera.lines) {
        camera.lines.forEach((l) => ids.add(l.id));
      } else if (camera.status === 'Active' && camera.line_id) {
        ids.add(camera.line_id);
      }
    });
    return ids;
  }, [cameras, selectedItem]);

  // Filter lines to exclude already assigned ones and only show lines from the selected centre
  const availableLineOptions = useMemo(() => {
    return lines
      .filter(
        (l) =>
          l.status === 'Active' &&
          l.centre_id === formData.center_id &&
          !assignedLineIds.has(l.id)
      )
      .map((l) => ({
        label: l.centre?.centre_name
          ? `${l.name} (${l.centre.centre_name})`
          : l.name,
        value: l.id,
      }));
  }, [lines, assignedLineIds, formData.center_id]);

  const INTEGRATION_METHOD_OPTIONS = [
    { label: 'FTP', value: 'ftp' },
    { label: 'HTTP', value: 'http' },
  ];

  const handleCenterChange = (centerId: string) => {
    clearFieldError('center_id');
    clearFieldError('line_ids');
    setFormData((prev) => ({
      ...prev,
      center_id: centerId,
      line_ids: [],
    }));
  };

  const fetchLines = async () => {
    try {
      const response = await masterService.lines.getAll({ nonPaginated: true });
      setLines(response.data);
    } catch {
      setLines([]);
    }
  };

  const fetchCentres = async () => {
    try {
      const response = await masterService.centres.getAll({ nonPaginated: true });
      setCentres(response.data);
    } catch {
      setCentres([]);
    }
  };

  const fetchCameras = async () => {
    setIsLoading(true);
    try {
      const result = await masterService.cameras.getAll({ limit: 1000 });
      setCameras(result.data);
    } catch (err) {
      toastLoadApiError(err, 'Failed to retrieve Camera records.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLines();
    fetchCameras();
    fetchCentres();
  }, []);

  const resetForm = () => {
    setFormData({
      camera_name: '',
      code: '',
      line_ids: [],
      ip_address: '',
      port: 80,
      username: '',
      password: '',
      integration_method: 'ftp' as 'ftp' | 'http',
      ftp_directory: '',
      description: '',
      status: 'Active',
      rop_enabled: true,
      center_id: isGlobalActor ? '' : user?.center_id || '',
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

  const handleOpenEdit = (item: ApiCamera) => {
    setSelectedItem(item);
    const itemCenterId = item.lines?.[0]?.centre?.id || item.line?.centre_id || '';
    setFormData({
      camera_name: item.camera_name,
      code: item.code,
      line_ids: item.line_ids || (item.line_id ? [item.line_id] : []),
      ip_address: item.ip_address,
      port: item.port,
      username: item.username ?? '',
      password: item.password ?? '',
      integration_method: (item.integration_method ?? 'ftp') as 'ftp' | 'http',
      ftp_directory: item.ftp_directory || '',
      description: item.description || '',
      status: item.status,
      rop_enabled: item.rop_enabled !== false,
      center_id: itemCenterId,
    });
    setFieldErrors({});
    setDrawerMode(DrawerMode.EDIT);
  };

  const handleOpenView = (item: ApiCamera) => {
    setSelectedItem(item);
    const itemCenterId = item.lines?.[0]?.centre?.id || item.line?.centre_id || '';
    setFormData({
      camera_name: item.camera_name,
      code: item.code,
      line_ids: item.line_ids || (item.line_id ? [item.line_id] : []),
      ip_address: item.ip_address,
      port: item.port,
      username: item.username ?? '',
      password: item.password ?? '',
      integration_method: (item.integration_method ?? 'ftp') as 'ftp' | 'http',
      ftp_directory: item.ftp_directory || '',
      description: item.description || '',
      status: item.status,
      rop_enabled: item.rop_enabled !== false,
      center_id: itemCenterId,
    });
    setFieldErrors({});
    setDrawerMode(DrawerMode.VIEW);
  };

  const validateForm = (): boolean => {
    const errors: CameraFieldErrors = {};
    const ipAddress = formData.ip_address.trim();
    const port = Number(formData.port);

    if (!formData.camera_name.trim()) errors.camera_name = true;
    if (!formData.code.trim()) errors.code = true;
    if (isGlobalActor && !formData.center_id) errors.center_id = true;
    if (!formData.line_ids || formData.line_ids.length === 0) errors.line_ids = true;
    if (!isValidIpv4(ipAddress)) errors.ip_address = true;
    if (isNaN(port) || port < 1 || port > 65535) errors.port = true;
    if (formData.integration_method === 'ftp' && !formData.ftp_directory.trim()) {
      errors.ftp_directory = true;
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (!formData.camera_name.trim()) {
        toast.error('Camera Name is required.');
      } else if (!formData.code.trim()) {
        toast.error('Camera Code is required.');
      } else if (isGlobalActor && !formData.center_id) {
        toast.error('Please select a center.');
      } else if (!formData.line_ids || formData.line_ids.length === 0) {
        toast.error('Please assign at least one line.');
      } else if (!ipAddress) {
        toast.error('IP Address is required.');
      } else if (!isValidIpv4(ipAddress)) {
        toast.error('Enter a valid IPv4 address (e.g. 192.168.1.100).');
      } else if (isNaN(port) || port < 1 || port > 65535) {
        toast.error('Port must be a number between 1 and 65535.');
      } else {
        toast.error('FTP Directory is required when integration method is FTP.');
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
      await masterService.cameras.create({
        camera_name: formData.camera_name.trim(),
        code: formData.code.trim(),
        line_ids: formData.line_ids,
        ip_address: formData.ip_address.trim(),
        port: Number(formData.port),
        username: formData.username.trim(),
        password: formData.password,
        integration_method: formData.integration_method,
        ftp_directory: formData.ftp_directory.trim() || undefined,
        description: formData.description.trim() || undefined,
        status: formData.status,
        rop_enabled: formData.rop_enabled,
      });
      closeDrawer();
      fetchCameras();
      toast.success('Camera master record created successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create Camera record.'));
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
      await masterService.cameras.update(selectedItem.id, {
        camera_name: formData.camera_name.trim(),
        code: formData.code.trim(),
        line_ids: formData.line_ids,
        ip_address: formData.ip_address.trim(),
        port: Number(formData.port),
        username: formData.username.trim(),
        password: formData.password,
        integration_method: formData.integration_method,
        ftp_directory: formData.ftp_directory.trim() || undefined,
        description: formData.description.trim() || undefined,
        status: formData.status,
        rop_enabled: formData.rop_enabled,
      });
      closeDrawer();
      fetchCameras();
      toast.success('Camera master record updated successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update Camera record.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const openInactiveModal = (item: ApiCamera) => {
    if (item.status !== 'Active') {
      toast.info('Only active cameras can be set to inactive from this action.');
      return;
    }
    setInactiveTarget(item);
    setShowInactiveModal(true);
  };

  const confirmInactive = async () => {
    if (!inactiveTarget) return;
    setIsSubmitting(true);
    try {
      await masterService.cameras.update(inactiveTarget.id, { status: 'Inactive' });
      setShowInactiveModal(false);
      setInactiveTarget(null);
      fetchCameras();
      toast.success('Camera set to inactive successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update camera status.'));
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
      await masterService.cameras.delete(deleteId);
      setShowDeleteModal(false);
      setDeleteId(null);
      fetchCameras();
      toast.success('Camera record deleted successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete Camera record.'));
      setShowDeleteModal(false);
      setDeleteId(null);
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

  const inputClass =
    'w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm';
  const readOnlyClass =
    'w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] bg-neutral-50';

  const columns = useMemo<ColumnDef<ApiCamera>[]>(
    () => [
      {
        id: 'camera_name',
        header: 'Name',
        accessorKey: 'camera_name',
        cell: ({ value }) => (
          <span className="font-semibold text-gray-900 text-[13.5px]">{value}</span>
        ),
        enableSorting: true,
        enableHiding: false,
      },
      {
        id: 'code',
        header: 'Code',
        accessorKey: 'code',
        cell: ({ value }) => (
          <span className="text-gray-600 font-medium font-mono">{value}</span>
        ),
        enableSorting: true,
      },
      {
        id: 'line',
        header: 'Line(s)',
        cell: ({ row }) => (
          <span className="text-gray-600 font-semibold">
            {row.lines && row.lines.length > 0
              ? row.lines.map((l) => l.name).join(', ')
              : row.line?.name
                ? `${row.line.name}${row.line.centre?.centre_name ? ` (${row.line.centre.centre_name})` : ''}`
                : '—'}
          </span>
        ),
        enableSorting: false,
      },
      {
        id: 'ip_address',
        header: 'IP Address',
        accessorKey: 'ip_address',
        cell: ({ value }) => (
          <span className="font-mono text-gray-600 text-[13px]">{value || '—'}</span>
        ),
        enableSorting: false,
      },
      {
        id: 'status',
        header: 'Status',
        accessorKey: 'status',
        /*
         * Reachability, not the record flag.
         *
         * Every row read "Active" because that is the master's enabled/disabled
         * field, which an operator sets once and never looks at again. The
         * question this column is actually asked is whether the camera is
         * answering right now — the health checker already writes `is_online`
         * on a schedule, so surface that instead.
         *
         * A disabled camera still shows Inactive: it is not offline, it is
         * switched off, and the health checker does not poll it at all.
         */
        cell: ({ row }) => (
          <div className="flex flex-col gap-0.5">
            <StatusBadge
              status={
                row.status === 'Inactive'
                  ? 'Inactive'
                  : row.is_online
                    ? 'Online'
                    : 'Offline'
              }
            />
            {row.status !== 'Inactive' && row.last_health_check && (
              <span className="text-[11px] text-gray-400">
                Checked {formatDateTime(row.last_health_check)}
              </span>
            )}
            {row.rop_enabled === false && (
              <span className="w-fit text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
                ROP off
              </span>
            )}
          </div>
        ),
        enableSorting: true,
      },
      {
        id: 'created_at',
        header: 'Created',
        accessorKey: 'created_at',
        cell: ({ value }) => (
          <span className="text-gray-600 font-medium">{formatDate(value)}</span>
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
    ],
    []
  );

  const drawerTitle =
    drawerMode === DrawerMode.CREATE
      ? 'Add Camera'
      : drawerMode === DrawerMode.EDIT
        ? 'Edit Camera'
        : 'Camera Details';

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
          form="camera-master-form"
          disabled={isSubmitting}
          className="px-6 py-2 bg-[#1f2937] hover:bg-[#111827] text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer disabled:opacity-60"
        >
          {isSubmitting ? 'Saving...' : 'Save'}
        </button>
      </div>
    );

  const renderFormFields = () => (
    <div className="space-y-5">
      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
          Name <RequiredStar />
        </label>
        <input
          type="text"
          readOnly={isReadOnly}
          placeholder="Enter name"
          value={formData.camera_name}
          onChange={(e) =>
            setFormData({
              ...formData,
              camera_name: e.target.value.replace(/[^a-zA-Z0-9\s-_]/g, ''),
            })
          }
          className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm disabled:bg-neutral-50"
        />
      </div>
      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
          Code <RequiredStar />
        </label>
        <input
          type="text"
          readOnly={isReadOnly}
          placeholder="Enter code"
          value={formData.code}
          onChange={(e) =>
            setFormData({
              ...formData,
              code: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''),
            })
          }
          className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm disabled:bg-neutral-50"
        />
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
          Center <RequiredStar />
        </label>
        {isReadOnly || !isGlobalActor ? (
          <CustomSelect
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
          <CustomSelect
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
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
          Line(s) <RequiredStar />
        </label>
        {isReadOnly ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
            {Array.isArray(formData.line_ids) && formData.line_ids.length > 0 ? (
              formData.line_ids.map((id) => {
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
              <span className="text-gray-500 italic text-[13px]">No lines assigned</span>
            )}
          </div>
        ) : (
          <CustomMultiSelect
            label="Select Line(s)"
            value={formData.line_ids}
            error={!!fieldErrors.line_ids}
            onChange={(val) => {
              clearFieldError('line_ids');
              setFormData({ ...formData, line_ids: val });
            }}
            options={availableLineOptions}
          />
        )}
      </div>

      {/* IP Address + Port */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
            IP Address <RequiredStar />
          </label>
          <input
            type="text"
            readOnly={isReadOnly}
            placeholder="192.168.1.100"
            maxLength={15}
            value={formData.ip_address}
            onChange={(e) => {
              clearFieldError('ip_address');
              setFormData({ ...formData, ip_address: formatIpv4Input(e.target.value) });
            }}
            className={fieldInputClass(!!fieldErrors.ip_address)}
          />
        </div>
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
            Port <RequiredStar />
          </label>
          <input
            type="number"
            min={1}
            max={65535}
            readOnly={isReadOnly}
            placeholder="80"
            value={formData.port}
            onChange={(e) => {
              clearFieldError('port');
              setFormData({ ...formData, port: Number(e.target.value) });
            }}
            className={fieldInputClass(!!fieldErrors.port)}
          />
        </div>
      </div>

      {/* Username + Password (ISAPI credentials) */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
            Username
          </label>
          <input
            type="text"
            name="camera_username"
            autoComplete="off"
            readOnly={isReadOnly}
            placeholder="admin"
            value={formData.username}
            onChange={(e) => setFormData({ ...formData, username: e.target.value })}
            className={`${inputClass} read-only:bg-neutral-50`}
          />
        </div>
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
            Password
          </label>
          <input
            type="password"
            name="camera_password"
            autoComplete="new-password"
            readOnly={isReadOnly}
            placeholder="••••••••"
            value={formData.password}
            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            className={`${inputClass} read-only:bg-neutral-50`}
          />
        </div>
      </div>

      {/* Row 5: Integration Method */}
      <div>
        {isReadOnly ? (
          <>
            <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
              Integration Method
            </label>
            <input
              type="text"
              readOnly
              value={formData.integration_method.toUpperCase()}
              className={readOnlyClass}
            />
          </>
        ) : (
          <CustomSelect
            label="Integration Method"
            options={INTEGRATION_METHOD_OPTIONS}
            value={formData.integration_method}
            onChange={(val) => {
              clearFieldError('ftp_directory');
              setFormData({
                ...formData,
                integration_method: val as 'ftp' | 'http',
                ftp_directory: val === 'http' ? '' : formData.ftp_directory,
              });
            }}
          />
        )}
      </div>

      {/* Row 6: FTP Directory — only when FTP is selected */}
      {(formData.integration_method === 'ftp' ||
        (isReadOnly && formData.ftp_directory)) && (
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
            FTP Directory {!isReadOnly && <RequiredStar />}
          </label>
          <input
            type="text"
            readOnly={isReadOnly}
            placeholder={isReadOnly ? '' : '/cameras/gate1'}
            value={formData.ftp_directory}
            onChange={(e) => setFormData({ ...formData, ftp_directory: e.target.value })}
            className={isReadOnly ? readOnlyClass : inputClass}
          />
        </div>
      )}

      {/* Row 7: Description */}
      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
          Description
        </label>
        <textarea
          readOnly={isReadOnly}
          placeholder={isReadOnly ? '' : 'Enter description'}
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          rows={3}
          className={`${isReadOnly ? readOnlyClass : inputClass} resize-none`}
        />
      </div>

      {/* ROP on/off for every vehicle this camera captures. */}
      <div className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 bg-[#F9FAFB] px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-gray-900">ROP Verification</p>
          <p className="text-xs text-gray-500 mt-0.5">
            {formData.rop_enabled
              ? 'Vehicles captured by this camera are verified with ROP.'
              : 'ROP lookup is skipped for vehicles captured by this camera.'}
          </p>
        </div>
        <ToggleSwitch
          hideLabel
          label="ROP Verification"
          checked={formData.rop_enabled}
          disabled={isReadOnly}
          onChange={(val) => setFormData((prev) => ({ ...prev, rop_enabled: val }))}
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

      {/* Metadata (view only) */}
      {drawerMode === DrawerMode.VIEW && selectedItem && (
        <div className="pt-2 space-y-3 border-t border-neutral-100 text-[14px]">
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Record status</span>
            <StatusBadge status={selectedItem.status} />
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Online status</span>
            <StatusBadge status={selectedItem.is_online ? 'Active' : 'Inactive'} />
          </div>
          {selectedItem.last_event_at && (
            <div className="flex justify-between gap-4">
              <span className="text-gray-400">Last Event</span>
              <span className="text-neutral-700">
                {formatDate(selectedItem.last_event_at)}
              </span>
            </div>
          )}
          {selectedItem.last_health_check && (
            <div className="flex justify-between gap-4">
              <span className="text-gray-400">Last Health Check</span>
              <span className="text-neutral-700">
                {formatDate(selectedItem.last_health_check)}
              </span>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Record ID</span>
            <span className="font-mono font-bold text-neutral-800">
              {selectedItem.id}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Camera ID</span>
            <span className="font-mono font-bold text-neutral-800">
              #{selectedItem.camera_id}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Created Date</span>
            <span className="text-neutral-700">
              {formatDate(selectedItem.created_at)}
            </span>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="w-full flex flex-col relative">
      {showLogs ? (
        <EntityAuditLogView entityType="Camera" onBack={closeLogs} />
      ) : (
        <DataTable
          data={cameras}
          columns={columns}
          loading={isLoading}
          showColumnVisibility={false}
          searchPlaceholder="Search by"
          animatedSearchHints={['Name', 'Code', 'Type', 'Status']}
          filterFields={[{ id: 'status', label: 'Status', selectType: 'single' }]}
          defaultPageSize={8}
          onRowClick={handleOpenView}
          rightElement={
            <div className="flex items-center gap-2">
              <AuditLogToolbarButton onClick={openLogs} />
              <PermissionGate permission={PERMISSIONS.MASTERS_CREATE}>
                <CreateButton label="Add Camera" onClick={handleOpenAddModal} />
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
        {drawerMode === DrawerMode.VIEW ? (
          renderFormFields()
        ) : (
          <form
            id="camera-master-form"
            autoComplete="off"
            onSubmit={drawerMode === DrawerMode.CREATE ? handleCreate : handleEditSave}
          >
            {/* Decoy fields to absorb Chrome credential autofill (off-screen, not display:none). */}
            <input
              type="text"
              name="username"
              autoComplete="username"
              tabIndex={-1}
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                height: 0,
                width: 0,
                opacity: 0,
                pointerEvents: 'none',
              }}
            />
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              tabIndex={-1}
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                height: 0,
                width: 0,
                opacity: 0,
                pointerEvents: 'none',
              }}
            />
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
        title="Delete Camera Record"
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
        title="Inactive Camera"
        message="Do you want to set this Camera to Inactive?"
        confirmText="Yes, Inactive"
        isSubmitting={isSubmitting}
      />
    </div>
  );
};

export default CameraMasterPage;
