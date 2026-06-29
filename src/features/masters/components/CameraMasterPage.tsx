import { toast } from 'sonner';
import { formatDateOnly } from '@/utils/format';
import { Pencil, Trash2, UserX } from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';

import { PERMISSIONS } from '@/constants/permissions';

import { DrawerMode } from '@/enum/common.enum';
import type { ApiLine } from '@/types/line.interface';
import type { ColumnDef } from '@/types/ui.interfaces';
import type { ApiCamera } from '@/types/camera.interface';

import { DataTable } from '@/components/ui/DataTable';
import { RowActions } from '@/components/ui/RowActions';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { CustomSelect } from '@/components/ui/CustomSelect';

import { getApiErrorMessage } from '@/lib/apiResponse';
import { toastLoadApiError } from '@/utils/apiErrorToast';
import { masterService } from '@/features/masters/api/masters.api';
import { SideDrawer, RequiredStar } from '@/components/ui/SideDrawer';
import { PermissionGate } from '@/components/PermissionGate';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';

const CameraMasterPage: React.FC = () => {
  const [cameras, setCameras] = useState<ApiCamera[]>([]);
  const [lines, setLines] = useState<ApiLine[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [drawerMode, setDrawerMode] = useState<DrawerMode | null>(null);
  const [selectedItem, setSelectedItem] = useState<ApiCamera | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [showInactiveModal, setShowInactiveModal] = useState(false);
  const [inactiveTarget, setInactiveTarget] = useState<ApiCamera | null>(null);

  const [formData, setFormData] = useState({
    camera_name: '',
    code: '',
    line_id: '',
    ip_address: '',
    port: 80,
    username: '',
    password: '',
    integration_method: 'ftp' as 'ftp' | 'http',
    ftp_directory: '',
    description: '',
    status: 'Active' as 'Active' | 'Inactive',
  });

  const INTEGRATION_METHOD_OPTIONS = [
    { label: 'FTP', value: 'ftp' },
    { label: 'HTTP', value: 'http' },
  ];

  const activeLines = lines.filter((line) => line.status === 'Active');
  const lineSelectOptions = activeLines.map((line) => ({
    label: line.centre?.name ? `${line.name} (${line.centre.name})` : line.name,
    value: line.id,
  }));

  const fetchLines = async () => {
    try {
      const response = await masterService.lines.getAll({ nonPaginated: true });
      setLines(response.data);
    } catch {
      setLines([]);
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

  useEffect(() => { fetchLines(); fetchCameras() }, []);

  const resetForm = () => {
    setFormData({
      camera_name: '',
      code: '',
      line_id: '',
      ip_address: '',
      port: 80,
      username: '',
      password: '',
      integration_method: 'ftp' as 'ftp' | 'http',
      ftp_directory: '',
      description: '',
      status: 'Active',
    });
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
    setFormData({
      camera_name: item.camera_name,
      code: item.code,
      line_id: item.line_id,
      ip_address: item.ip_address,
      port: item.port,
      username: item.username ?? '',
      password: item.password ?? '',
      integration_method: (item.integration_method ?? 'ftp') as 'ftp' | 'http',
      ftp_directory: item.ftp_directory || '',
      description: item.description || '',
      status: item.status,
    });
    setDrawerMode(DrawerMode.EDIT);
  };

  const handleOpenView = (item: ApiCamera) => {
    setSelectedItem(item);
    setFormData({
      camera_name: item.camera_name,
      code: item.code,
      line_id: item.line_id,
      ip_address: item.ip_address,
      port: item.port,
      username: item.username ?? '',
      password: item.password ?? '',
      integration_method: (item.integration_method ?? 'ftp') as 'ftp' | 'http',
      ftp_directory: item.ftp_directory || '',
      description: item.description || '',
      status: item.status,
    });
    setDrawerMode(DrawerMode.VIEW);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.line_id) { toast.error('Please select a line.'); return; }
    if (formData.integration_method === 'ftp' && !formData.ftp_directory.trim()) {
      toast.error('FTP Directory is required when integration method is FTP.');
      return;
    }
    setIsSubmitting(true);
    try {
      await masterService.cameras.create({
        camera_name: formData.camera_name.trim(),
        code: formData.code.trim(),
        line_id: formData.line_id,
        ip_address: formData.ip_address.trim(),
        port: Number(formData.port),
        username: formData.username.trim(),
        password: formData.password,
        integration_method: formData.integration_method,
        ftp_directory: formData.ftp_directory.trim() || undefined,
        description: formData.description.trim() || undefined,
        status: formData.status,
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
    if (!formData.line_id) { toast.error('Please select a line.'); return; }
    if (formData.integration_method === 'ftp' && !formData.ftp_directory.trim()) {
      toast.error('FTP Directory is required when integration method is FTP.');
      return;
    }
    setIsSubmitting(true);
    try {
      await masterService.cameras.update(selectedItem.id, {
        camera_name: formData.camera_name.trim(),
        code: formData.code.trim(),
        line_id: formData.line_id,
        ip_address: formData.ip_address.trim(),
        port: Number(formData.port),
        username: formData.username.trim(),
        password: formData.password,
        integration_method: formData.integration_method,
        ftp_directory: formData.ftp_directory.trim() || undefined,
        description: formData.description.trim() || undefined,
        status: formData.status,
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

  const inputClass = 'w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm';
  const readOnlyClass = 'w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] bg-neutral-50';

  const columns = useMemo<ColumnDef<ApiCamera>[]>(() => [
    {
      id: 'camera_name',
      header: 'Name',
      accessorKey: 'camera_name',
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
      id: 'line',
      header: 'Line',
      cell: ({ row }) => (
        <span className="text-gray-600 font-semibold">
          {row.line?.name
            ? `${row.line.name}${row.line.centre?.name ? ` (${row.line.centre.name})` : ''}`
            : '—'}
        </span>
      ),
      enableSorting: false,
    },
    {
      id: 'ip_address',
      header: 'IP Address',
      accessorKey: 'ip_address',
      cell: ({ value }) => <span className="font-mono text-gray-600 text-[13px]">{value || '—'}</span>,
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
    drawerMode === DrawerMode.CREATE ? 'Add Camera' :
      drawerMode === DrawerMode.EDIT ? 'Edit Camera' :
        'Camera Details';

  const isReadOnly = drawerMode === DrawerMode.VIEW;
  const drawerOpen = drawerMode !== null;

  const drawerFooter = drawerMode === DrawerMode.VIEW ? (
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
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Name <RequiredStar /></label>
        <input
          type="text"
          required
          readOnly={isReadOnly}
          placeholder="Enter name"
          value={formData.camera_name}
          onChange={(e) => setFormData({ ...formData, camera_name: e.target.value })}
          className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm disabled:bg-neutral-50"
        />
      </div>
      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Code <RequiredStar /></label>
        <input
          type="text"
          required
          readOnly={isReadOnly}
          placeholder="Enter code"
          value={formData.code}
          onChange={(e) => setFormData({ ...formData, code: e.target.value })}
          className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm disabled:bg-neutral-50"
        />
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Line <RequiredStar /></label>
        {isReadOnly ? (
          <input
            type="text"
            readOnly
            value={
              selectedItem?.line?.name
                ? `${selectedItem.line.name}${selectedItem.line.centre?.name ? ` (${selectedItem.line.centre.name})` : ''}`
                : formData.line_id
            }
            className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] bg-neutral-50"
          />
        ) : (
          <CustomSelect
            label="Select Line"
            value={formData.line_id}
            onChange={(val) => setFormData({ ...formData, line_id: val })}
            options={lineSelectOptions}
          />
        )}
      </div>

      {/* IP Address + Port */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">IP Address <RequiredStar /></label>
          <input
            type="text"
            readOnly={isReadOnly}
            placeholder="192.168.1.100"
            value={formData.ip_address}
            onChange={(e) => setFormData({ ...formData, ip_address: e.target.value })}
            className={`${inputClass} read-only:bg-neutral-50`}
          />
        </div>
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Port <RequiredStar /></label>
          <input
            type="number"
            min={1}
            max={65535}
            readOnly={isReadOnly}
            placeholder="80"
            value={formData.port}
            onChange={(e) => setFormData({ ...formData, port: Number(e.target.value) })}
            className={`${inputClass} read-only:bg-neutral-50`}
          />
        </div>
      </div>

      {/* Username + Password (ISAPI credentials) */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Username</label>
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
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Password</label>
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
            <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Integration Method</label>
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
            onChange={(val) => setFormData({
              ...formData,
              integration_method: val as 'ftp' | 'http',
              ftp_directory: val === 'http' ? '' : formData.ftp_directory,
            })}
          />
        )}
      </div>

      {/* Row 6: FTP Directory — only when FTP is selected */}
      {(formData.integration_method === 'ftp' || (isReadOnly && formData.ftp_directory)) && (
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
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Description</label>
        <textarea
          readOnly={isReadOnly}
          placeholder={isReadOnly ? '' : 'Enter description'}
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          rows={3}
          className={`${isReadOnly ? readOnlyClass : inputClass} resize-none`}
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
              <span className="text-neutral-700">{formatDate(selectedItem.last_event_at)}</span>
            </div>
          )}
          {selectedItem.last_health_check && (
            <div className="flex justify-between gap-4">
              <span className="text-gray-400">Last Health Check</span>
              <span className="text-neutral-700">{formatDate(selectedItem.last_health_check)}</span>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Record ID</span>
            <span className="font-mono font-bold text-neutral-800">{selectedItem.id}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Camera ID</span>
            <span className="font-mono font-bold text-neutral-800">#{selectedItem.camera_id}</span>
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
          <PermissionGate permission={PERMISSIONS.MASTERS_CREATE}>
            <button
              onClick={handleOpenAddModal}
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#171717] hover:bg-neutral-800 text-white font-semibold text-[13.5px] rounded-xl transition-all cursor-pointer shadow-sm shrink-0"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5H4.5" />
              </svg>
              <span>Add Camera</span>
            </button>
          </PermissionGate>
        }
      />

      <SideDrawer
        open={drawerOpen}
        onOpenChange={(open: boolean) => { if (!open) closeDrawer(); }}
        title={drawerTitle}
        size="md"
        showCloseButton={false}
        bodyClassName="pt-6"
        footer={drawerFooter}
      >
        {drawerMode === DrawerMode.VIEW ? (
          renderFormFields()
        ) : (
          <form id="camera-master-form" autoComplete="off" onSubmit={drawerMode === DrawerMode.CREATE ? handleCreate : handleEditSave}>
            {/* Decoy fields to absorb Chrome credential autofill (off-screen, not display:none). */}
            <input
              type="text"
              name="username"
              autoComplete="username"
              tabIndex={-1}
              aria-hidden="true"
              style={{ position: 'absolute', top: 0, left: 0, height: 0, width: 0, opacity: 0, pointerEvents: 'none' }}
            />
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              tabIndex={-1}
              aria-hidden="true"
              style={{ position: 'absolute', top: 0, left: 0, height: 0, width: 0, opacity: 0, pointerEvents: 'none' }}
            />
            {renderFormFields()}
          </form>
        )}
      </SideDrawer>

      <ConfirmationModal
        variant="danger"
        isOpen={showDeleteModal}
        onClose={() => { setShowDeleteModal(false); setDeleteId(null); }}
        onConfirm={confirmDelete}
        title="Delete Camera Record"
        message="Are you sure you want to delete this record? This action cannot be undone."
        isSubmitting={isSubmitting}
      />

      <ConfirmationModal
        variant="warning"
        isOpen={showInactiveModal}
        onClose={() => { setShowInactiveModal(false); setInactiveTarget(null); }}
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
