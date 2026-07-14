import { toast } from 'sonner';
import { formatDateOnly } from '@/utils/format';
import { Pencil, Trash2, UserX } from 'lucide-react';
import React, { useState, useEffect, useMemo } from 'react';

import { DrawerMode } from '@/enum/common.enum';
import type { ColumnDef } from '@/types/ui.interfaces';
import type { ApiChargeCategory } from '@/types/charge-category.interface';

import { getApiErrorMessage } from '@/lib/apiResponse';
import { toastLoadApiError } from '@/utils/apiErrorToast';
import { masterService } from '@/features/masters/api/masters.api';

import { DataTable } from '@/components/ui/DataTable';
import { PERMISSIONS } from '@/constants/permissions';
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

const ChargesCategoryMasterPage: React.FC = () => {
  const { showLogs, openLogs, closeLogs } = useEntityAuditLogToggle();
  const [categories, setCategories] = useState<ApiChargeCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [drawerMode, setDrawerMode] = useState<DrawerMode | null>(null);
  const [selectedItem, setSelectedItem] = useState<ApiChargeCategory | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [showInactiveModal, setShowInactiveModal] = useState(false);
  const [inactiveTarget, setInactiveTarget] = useState<ApiChargeCategory | null>(null);

  const [formData, setFormData] = useState({
    vehicle_weight: '',
    engine_capacity: '',
    fees: '',
    status: 'Active' as 'Active' | 'Inactive',
  });
  const [weightError, setWeightError] = useState(false);
  const [feesError, setFeesError] = useState(false);

  const fetchCategories = async () => {
    setIsLoading(true);
    try {
      const result = await masterService.chargeCategories.getAll({ limit: 1000 });
      setCategories(result.data);
    } catch (err) {
      toastLoadApiError(err, 'Failed to retrieve charge category records.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const resetForm = () => {
    setFormData({
      vehicle_weight: '',
      engine_capacity: '',
      fees: '',
      status: 'Active',
    });
    setWeightError(false);
    setFeesError(false);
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

  const handleOpenEdit = (item: ApiChargeCategory) => {
    setSelectedItem(item);
    setFormData({
      vehicle_weight: item.vehicle_weight,
      engine_capacity: item.engine_capacity ?? '',
      fees: String(item.fees),
      status: item.status,
    });
    setWeightError(false);
    setFeesError(false);
    setDrawerMode(DrawerMode.EDIT);
  };

  const handleOpenView = (item: ApiChargeCategory) => {
    setSelectedItem(item);
    setFormData({
      vehicle_weight: item.vehicle_weight,
      engine_capacity: item.engine_capacity ?? '',
      fees: String(item.fees),
      status: item.status,
    });
    setWeightError(false);
    setFeesError(false);
    setDrawerMode(DrawerMode.VIEW);
  };

  const validateForm = (): boolean => {
    const weight = formData.vehicle_weight.trim();
    const feesVal = parseFloat(formData.fees);
    let weightInvalid = false;
    let feesInvalid = false;
    let toastMessage = '';

    if (!weight) {
      weightInvalid = true;
      toastMessage = 'Vehicle or Equipment Weight is required.';
    }

    if (formData.fees.trim() === '') {
      feesInvalid = true;
      if (!toastMessage) toastMessage = 'Fees is required.';
    } else if (isNaN(feesVal) || feesVal < 0) {
      feesInvalid = true;
      if (!toastMessage) toastMessage = 'Fees must be a valid positive number.';
    }

    setWeightError(weightInvalid);
    setFeesError(feesInvalid);

    if (weightInvalid || feesInvalid) {
      toast.error(toastMessage);
      return false;
    }

    return true;
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    setIsSubmitting(true);
    try {
      await masterService.chargeCategories.create({
        vehicle_weight: formData.vehicle_weight.trim(),
        engine_capacity: formData.engine_capacity.trim() || undefined,
        fees: parseFloat(formData.fees) || 0,
        status: formData.status,
      });
      closeDrawer();
      fetchCategories();
      toast.success('Charge category created successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create charge category.'));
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
      await masterService.chargeCategories.update(selectedItem.id, {
        vehicle_weight: formData.vehicle_weight.trim(),
        engine_capacity: formData.engine_capacity.trim() || undefined,
        fees: parseFloat(formData.fees) || 0,
        status: formData.status,
      });
      closeDrawer();
      fetchCategories();
      toast.success('Charge category updated successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update charge category.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const openInactiveModal = (item: ApiChargeCategory) => {
    if (item.status !== 'Active') {
      toast.info('Only active categories can be set to inactive from this action.');
      return;
    }
    setInactiveTarget(item);
    setShowInactiveModal(true);
  };

  const confirmInactive = async () => {
    if (!inactiveTarget) return;
    setIsSubmitting(true);
    try {
      await masterService.chargeCategories.update(inactiveTarget.id, { status: 'Inactive' });
      setShowInactiveModal(false);
      setInactiveTarget(null);
      fetchCategories();
      toast.success('Charge category set to inactive successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update charge category status.'));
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
      await masterService.chargeCategories.delete(deleteId);
      setShowDeleteModal(false);
      setDeleteId(null);
      fetchCategories();
      toast.success('Charge category deleted successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete charge category.'));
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

  const columns = useMemo<ColumnDef<ApiChargeCategory>[]>(() => [

    {
      id: 'vehicle_weight',
      header: 'Vehicle / Equipment Weight',
      accessorKey: 'vehicle_weight',
      cell: ({ value }) => <span className="font-semibold text-gray-900 text-[13.5px]">{value}</span>,
      enableSorting: true,
      enableHiding: false,
    },
    {
      id: 'engine_capacity',
      header: 'Engine Capacity / Equipment Type',
      accessorKey: 'engine_capacity',
      cell: ({ value }) => <span className="text-gray-600 font-medium">{value ? String(value) : '—'}</span>,
      enableSorting: true,
    },
    {
      id: 'fees',
      header: 'Fees',
      accessorKey: 'fees',
      cell: ({ value }) => <span className="text-gray-800 font-bold font-mono">OMR {Number(value).toFixed(3)}</span>,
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
              variant: 'danger',
            },
          ]}
        />
      ),
    },
  ], []);

  const drawerTitle =
    drawerMode === DrawerMode.CREATE ? 'Add Charge Category' :
      drawerMode === DrawerMode.EDIT ? 'Edit Charge Category' :
        'Charge Category Details';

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
        form="charge-category-master-form"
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
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Vehicle or Equipment Weight <RequiredStar /></label>
        <input
          type="text"
          readOnly={isReadOnly}
          placeholder="e.g. Below 3 Tones"
          value={formData.vehicle_weight}
          onChange={(e) => {
            setWeightError(false);
            setFormData({ ...formData, vehicle_weight: e.target.value.replace(/[^a-zA-Z0-9\s-_]/g, '') });
          }}
          className={`w-full px-3.5 py-2.5 border rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none transition-all shadow-sm disabled:bg-neutral-50 ${
            weightError
              ? 'border-red-300 ring-1 ring-red-200 focus:border-red-300 focus:ring-red-200'
              : 'border-[#d0d5dd] focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400'
          }`}
        />
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Engine Capacity or Equipment Type</label>
        <input
          type="text"
          readOnly={isReadOnly}
          placeholder="e.g. Less than 1500cc"
          value={formData.engine_capacity}
          onChange={(e) => setFormData({ ...formData, engine_capacity: e.target.value.replace(/[^a-zA-Z0-9\s-_]/g, '') })}
          className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm disabled:bg-neutral-50"
        />
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Fees (OMR) <RequiredStar /></label>
        <input
          type="number"
          step="0.001"
          min="0"
          readOnly={isReadOnly}
          placeholder="0.000"
          value={formData.fees}
          onChange={(e) => {
            setFeesError(false);
            setFormData({ ...formData, fees: e.target.value });
          }}
          className={`w-full px-3.5 py-2.5 border rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none transition-all shadow-sm disabled:bg-neutral-50 ${
            feesError
              ? 'border-red-300 ring-1 ring-red-200 focus:border-red-300 focus:ring-red-200'
              : 'border-[#d0d5dd] focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400'
          }`}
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

      {drawerMode === DrawerMode.VIEW && selectedItem && (
        <div className="pt-4 space-y-3 border-t border-neutral-100 text-[14px]">
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Record status</span>
            <StatusBadge status={selectedItem.status} />
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Category ID</span>
            <span className="font-mono font-bold text-neutral-800">#{selectedItem.category_id}</span>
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
    <div className="w-full">
      {showLogs ? (
        <EntityAuditLogView entityType="ChargeCategory" onBack={closeLogs} />
      ) : (
      <DataTable
        data={categories}
        columns={columns}
        loading={isLoading}
        showColumnVisibility={false}
        searchPlaceholder="Search category"
        animatedSearchHints={['Weight', 'Capacity']}
        filterFields={[{ id: 'status', label: 'Status', selectType: 'single' }]}
        defaultPageSize={8}
        onRowClick={handleOpenView}
        rightElement={
          <div className="flex items-center gap-2">
            <AuditLogToolbarButton onClick={openLogs} />
            <PermissionGate permission={PERMISSIONS.MASTERS_CREATE}>
              <CreateButton label="Add Category" onClick={handleOpenAddModal} />
            </PermissionGate>
          </div>
        }
      />
      )}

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
          <form id="charge-category-master-form" onSubmit={drawerMode === DrawerMode.CREATE ? handleCreate : handleEditSave}>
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
        title="Delete Charge Category"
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
        title="Inactive Charge Category"
        message="Do you want to set this charge category to Inactive?"
        confirmText="Yes, Inactive"
        isSubmitting={isSubmitting}
      />
    </div>
  );
};

export default ChargesCategoryMasterPage;
