import { toast } from 'sonner';
import { formatDateOnly } from '@/utils/format';
import { Pencil, Trash2, UserX } from 'lucide-react';
import React, { useState, useEffect, useMemo } from 'react';

import { DrawerMode } from '@/enum/common.enum';
import type { ColumnDef } from '@/types/ui.interfaces';
import type { ApiPaymentType } from '@/types/payment-type.interface';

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

const PaymentTypeMasterPage: React.FC = () => {
  const { showLogs, openLogs, closeLogs } = useEntityAuditLogToggle();
  const [paymentTypes, setPaymentTypes] = useState<ApiPaymentType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [drawerMode, setDrawerMode] = useState<DrawerMode | null>(null);
  const [selectedItem, setSelectedItem] = useState<ApiPaymentType | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [showInactiveModal, setShowInactiveModal] = useState(false);
  const [inactiveTarget, setInactiveTarget] = useState<ApiPaymentType | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    status: 'Active' as 'Active' | 'Inactive',
  });
  const [fieldErrors, setFieldErrors] = useState<{ name?: boolean; code?: boolean }>({});

  const clearFieldError = (field: 'name' | 'code') => {
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: false } : prev));
  };

  const fieldInputClass = (error: boolean) =>
    `w-full px-3.5 py-2.5 border rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none transition-all shadow-sm disabled:bg-neutral-50 ${
      error
        ? 'border-red-300 ring-1 ring-red-200 focus:border-red-300 focus:ring-red-200'
        : 'border-[#d0d5dd] focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400'
    }`;

  const fetchPaymentTypes = async () => {
    setIsLoading(true);
    try {
      const result = await masterService.paymentTypes.getAll({ limit: 1000 });
      setPaymentTypes(result.data);
    } catch (err) {
      toastLoadApiError(err, 'Failed to retrieve payment type records.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchPaymentTypes(); }, []);

  const resetForm = () => {
    setFormData({ name: '', code: '', status: 'Active' });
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

  const handleOpenEdit = (item: ApiPaymentType) => {
    setSelectedItem(item);
    setFormData({ name: item.name, code: item.code, status: item.status });
    setFieldErrors({});
    setDrawerMode(DrawerMode.EDIT);
  };

  const handleOpenView = (item: ApiPaymentType) => {
    setSelectedItem(item);
    setFormData({ name: item.name, code: item.code, status: item.status });
    setFieldErrors({});
    setDrawerMode(DrawerMode.VIEW);
  };

  const validateForm = (): boolean => {
    const errors: { name?: boolean; code?: boolean } = {};
    if (!formData.name.trim()) errors.name = true;
    if (!formData.code.trim()) errors.code = true;

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      toast.error(!formData.name.trim() ? 'Name is required.' : 'Code is required.');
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
      await masterService.paymentTypes.create({
        name: formData.name.trim(),
        code: formData.code.trim(),
        status: formData.status,
      });
      closeDrawer();
      fetchPaymentTypes();
      toast.success('Payment type created successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create payment type.'));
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
      await masterService.paymentTypes.update(selectedItem.id, {
        name: formData.name.trim(),
        code: formData.code.trim(),
        status: formData.status,
      });
      closeDrawer();
      fetchPaymentTypes();
      toast.success('Payment type updated successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update payment type.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const openInactiveModal = (item: ApiPaymentType) => {
    if (item.status !== 'Active') {
      toast.info('Only active payment types can be set to inactive from this action.');
      return;
    }
    setInactiveTarget(item);
    setShowInactiveModal(true);
  };

  const confirmInactive = async () => {
    if (!inactiveTarget) return;
    setIsSubmitting(true);
    try {
      await masterService.paymentTypes.update(inactiveTarget.id, { status: 'Inactive' });
      setShowInactiveModal(false);
      setInactiveTarget(null);
      fetchPaymentTypes();
      toast.success('Payment type set to inactive successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update payment type status.'));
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
      await masterService.paymentTypes.delete(deleteId);
      setShowDeleteModal(false);
      setDeleteId(null);
      fetchPaymentTypes();
      toast.success('Payment type deleted successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete payment type.'));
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

  const columns = useMemo<ColumnDef<ApiPaymentType>[]>(() => [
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
  ], []);

  const drawerTitle =
    drawerMode === DrawerMode.CREATE ? 'Add Payment Type'
      : drawerMode === DrawerMode.EDIT ? 'Edit Payment Type'
        : 'Payment Type Details';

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
          form="payment-type-master-form"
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
          value={formData.name}
          onChange={(e) => {
            clearFieldError('name');
            setFormData({ ...formData, name: e.target.value.replace(/[^a-zA-Z\s]/g, '') });
          }}
          className={fieldInputClass(!!fieldErrors.name)}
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
          onChange={(e) => {
            clearFieldError('code');
            setFormData({ ...formData, code: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '') });
          }}
          className={fieldInputClass(!!fieldErrors.code)}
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
            <span className="text-gray-400">Payment Type #</span>
            <span className="text-neutral-700 font-medium">{selectedItem.payment_type_id}</span>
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
        <EntityAuditLogView entityType="PaymentType" onBack={closeLogs} />
      ) : (
      <DataTable
        data={paymentTypes}
        columns={columns}
        loading={isLoading}
        showColumnVisibility={false}
        searchPlaceholder="Search by"
        animatedSearchHints={['Name', 'Code', 'Status']}
        filterFields={[{ id: 'status', label: 'Status', selectType: 'single' }]}
        defaultPageSize={8}
        onRowClick={handleOpenView}
        rightElement={
          <div className="flex items-center gap-2">
            <AuditLogToolbarButton onClick={openLogs} />
            <PermissionGate permission={PERMISSIONS.MASTERS_CREATE}>
              <CreateButton label="Add Payment Type" onClick={handleOpenAddModal} />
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
          <form id="payment-type-master-form" onSubmit={drawerMode === DrawerMode.CREATE ? handleCreate : handleEditSave}>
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
        title="Delete Payment Type"
        message="Are you sure you want to delete this payment type? This action cannot be undone."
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
        title="Inactive Payment Type"
        message="Do you want to set this Payment Type to Inactive?"
        confirmText="Yes, Inactive"
        isSubmitting={isSubmitting}
      />
    </div>
  );
};

export default PaymentTypeMasterPage;
