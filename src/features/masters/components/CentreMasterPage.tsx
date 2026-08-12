import React, { useState, useEffect, useMemo } from 'react';
import { formatDateOnly } from '@/utils/format';
import { getUser } from '@/utils/storage';
import { masterService } from '@/features/masters/api/masters.api';
import type { ApiCentre } from '@/types/center.interface';
import { getApiErrorMessage } from '@/lib/apiResponse';
import { toastLoadApiError } from '@/utils/apiErrorToast';
import { toast } from 'sonner';
import { Pencil, Trash2, UserX } from 'lucide-react';
import { DataTable } from '@/components/ui/DataTable';
import { RowActions } from '@/components/ui/RowActions';
import type { ColumnDef } from '@/types/ui.interfaces';
import { PermissionGate } from '@/components/PermissionGate';
import { PERMISSIONS } from '@/constants/permissions';
import { SideDrawer, RequiredStar } from '@/components/ui/SideDrawer';
import { CreateButton } from '@/components/ui/CreateButton';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { nextCentreCodePreview } from '@/utils/centreCode';
import { CentreBranchSection } from './CentreBranchSection';
import {
  AuditLogToolbarButton,
  EntityAuditLogView,
  useEntityAuditLogToggle,
} from '@/features/audit-logs/hooks/useEntityAuditLogToggle';

type DrawerMode = 'create' | 'edit' | 'view' | null;

const CentreMasterPage: React.FC = () => {
  const { showLogs, openLogs, closeLogs } = useEntityAuditLogToggle();
  const [centres, setCentres] = useState<ApiCentre[]>([]);

  const user = useMemo(() => getUser(), []);
  // Only a Super Admin manages the centre list. Everyone else is scoped to the
  // centre they are assigned to, and cannot create new ones.
  const isGlobalActor = useMemo(() => user?.access_scope === 'global', [user]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Drawer & Modal States
  const [drawerMode, setDrawerMode] = useState<DrawerMode>(null);
  const [selectedItem, setSelectedItem] = useState<ApiCentre | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [showInactiveModal, setShowInactiveModal] = useState(false);
  const [inactiveTarget, setInactiveTarget] = useState<ApiCentre | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    description: '',
    status: 'Active' as 'Active' | 'Inactive',
    provider_branch_code: '',
  });
  const [nameError, setNameError] = useState(false);

  // Fetch centres on component mount
  const fetchCentres = async () => {
    setIsLoading(true);
    try {
      const result = await masterService.centres.getAll({
        nonPaginated: true,
      });
      setCentres(
        isGlobalActor
          ? result.data
          : result.data.filter((c) => c.id === user?.center_id),
      );
    } catch (err) {
      toastLoadApiError(err, 'Failed to retrieve center records.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCentres();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGlobalActor, user?.center_id]);

  const resetForm = () => {
    setFormData({
      name: '',
      code: '',
      description: '',
      status: 'Active',
      provider_branch_code: '',
    });
    setNameError(false);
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

  const handleOpenEdit = (item: ApiCentre) => {
    setSelectedItem(item);
    setFormData({
      name: item.centre_name,
      code: item.code,
      description: item.description || '',
      status: item.status,
      provider_branch_code: item.provider_branch_code || '',
    });
    setNameError(false);
    setDrawerMode('edit');
  };

  const handleOpenView = (item: ApiCentre) => {
    setSelectedItem(item);
    setFormData({
      name: item.centre_name,
      code: item.code,
      description: item.description || '',
      status: item.status,
      provider_branch_code: item.provider_branch_code || '',
    });
    setNameError(false);
    setDrawerMode('view');
  };

  const validateForm = (): boolean => {
    const name = formData.name.trim();
    if (!name) {
      setNameError(true);
      toast.error('Name is required.');
      return false;
    }
    // Duplicate centre names are not allowed (case-insensitive).
    const duplicate = centres.find(
      (c) => c.centre_name.trim().toLowerCase() === name.toLowerCase() && c.id !== selectedItem?.id,
    );
    if (duplicate) {
      setNameError(true);
      toast.error('A centre with this name already exists.');
      return false;
    }
    setNameError(false);
    return true;
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    setIsSubmitting(true);

    try {
      await masterService.centres.create({
        centre_name: formData.name.trim(),
        description: formData.description.trim() || undefined,
        status: formData.status,
        provider_branch_code: formData.provider_branch_code || undefined,
      });
      closeDrawer();
      fetchCentres();
      toast.success('Center master record created successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create center record.'));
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
      await masterService.centres.update(selectedItem.id, {
        centre_name: formData.name.trim(),
        description: formData.description.trim() || undefined,
        status: formData.status,
        // Empty string clears the link; null tells the API to unset it.
        provider_branch_code: formData.provider_branch_code || null,
      });
      closeDrawer();
      fetchCentres();
      toast.success('Center master record updated successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update center record.'));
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
      await masterService.centres.delete(deleteId);
      setShowDeleteModal(false);
      setDeleteId(null);
      fetchCentres();
      toast.success('Center record deleted successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete center record.'));
      setShowDeleteModal(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const openInactiveModal = (item: ApiCentre) => {
    if (item.status !== 'Active') {
      toast.info('Only active centers can be set to inactive.');
      return;
    }
    setInactiveTarget(item);
    setShowInactiveModal(true);
  };

  const confirmInactive = async () => {
    if (!inactiveTarget) return;
    setIsSubmitting(true);
    try {
      await masterService.centres.update(inactiveTarget.id, { status: 'Inactive' });
      setShowInactiveModal(false);
      setInactiveTarget(null);
      fetchCentres();
      toast.success('Center set to inactive successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update center status.'));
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

  const columns = useMemo<ColumnDef<ApiCentre>[]>(() => [
    {
      id: 'centre_name',
      header: 'Name',
      accessorKey: 'centre_name',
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
      id: 'provider_branch_code',
      header: 'Branch',
      accessorKey: 'provider_branch_code',
      cell: ({ value }) =>
        value ? (
          <span className="font-mono font-semibold text-gray-700">
            {String(value)}
          </span>
        ) : (
          <span className="text-[12px] font-medium text-amber-600">
            Not linked
          </span>
        ),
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
            // Deactivating or deleting a centre is a Super Admin action — a
            // centre admin editing their own centre must not be able to
            // remove the thing they are scoped to.
            ...(isGlobalActor
              ? [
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
                ]
              : []),
          ]}
        />
      ),
    },
  ], [isGlobalActor]);

  const drawerTitle =
    drawerMode === 'create'
      ? 'Add Center'
      : drawerMode === 'edit'
        ? 'Edit Center'
        : 'Center Details';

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
          form="center-master-form"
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
          readOnly={isReadOnly}
          placeholder="Enter name"
          value={formData.name}
          onChange={(e) => {
            setNameError(false);
            setFormData({ ...formData, name: e.target.value.replace(/[^a-zA-Z\s]/g, '') });
          }}
          className={`w-full px-3.5 py-2.5 border rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none transition-all shadow-sm disabled:bg-neutral-50 ${
            nameError
              ? 'border-red-300 ring-1 ring-red-200 focus:border-red-300 focus:ring-red-200'
              : 'border-[#d0d5dd] focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400'
          }`}
        />
      </div>
      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
          Code
          <span className="ml-1.5 text-[11.5px] font-normal text-slate-400">auto-generated</span>
        </label>
        <input
          type="text"
          readOnly
          value={drawerMode === 'create' ? nextCentreCodePreview(centres) : formData.code}
          className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] font-mono font-semibold text-[#101828] bg-neutral-50 focus:outline-none shadow-sm"
        />
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Description</label>
        <textarea
          rows={3}
          readOnly={isReadOnly}
          placeholder="Enter description"
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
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

      {/* Appointment-provider branch, chosen from the provider's live
          directory. Saved with the rest of the form — a single global key
          serves every branch, so switching is just changing a value. */}
      <CentreBranchSection
        centreId={selectedItem?.id ?? ''}
        value={formData.provider_branch_code}
        onChange={(branchCode) =>
          setFormData((prev) => ({
            ...prev,
            provider_branch_code: branchCode,
          }))
        }
        readOnly={isReadOnly}
      />

      {drawerMode === 'view' && selectedItem && (
        <div className="pt-2 space-y-3 border-t border-neutral-100 text-[14px]">
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Record status</span>
            <StatusBadge status={selectedItem.status} />
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Branch code</span>
            <span className="font-mono font-bold text-neutral-800">
              {selectedItem.provider_branch_code || 'Not linked'}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Record ID</span>
            <span className="font-mono font-bold text-neutral-800">{selectedItem.id}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Center ID</span>
            <span className="font-mono font-bold text-neutral-800">#{selectedItem.centre_id}</span>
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
        <EntityAuditLogView entityType="Centre" onBack={closeLogs} />
      ) : (
      <DataTable
        data={centres}
        columns={columns}
        loading={isLoading}
        showColumnVisibility={false}
        searchPlaceholder="Search by"
        animatedSearchHints={['Name', 'Code', 'Description', 'Status']}
        filterFields={[{ id: 'status', label: 'Status', selectType: 'single' }]}
        defaultPageSize={8}
        onRowClick={handleOpenView}
        rightElement={
          <div className="flex items-center gap-2">
            <AuditLogToolbarButton onClick={openLogs} />
            {isGlobalActor && (
              <PermissionGate permission={PERMISSIONS.MASTERS_CREATE}>
                <CreateButton label="Add Center" onClick={handleOpenAddModal} />
              </PermissionGate>
            )}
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
          <form id="center-master-form" onSubmit={drawerMode === 'create' ? handleCreate : handleEditSave}>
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
        title="Delete Center Master"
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
        title="Inactive Center"
        message="Do you want to set this Center to Inactive?"
        confirmText="Yes, Inactive"
        isSubmitting={isSubmitting}
      />
    </div>
  );
};

export default CentreMasterPage;
