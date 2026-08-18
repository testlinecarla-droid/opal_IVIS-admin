import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { DataTable } from '@/components/ui/DataTable';
import { RowActions } from '@/components/ui/RowActions';
import { CreateButton } from '@/components/ui/CreateButton';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { PermissionGate } from '@/components/PermissionGate';

import { useCustomers } from '../hooks/useCustomers';
import { PERMISSIONS } from '@/constants/permissions';

import { CustomerDrawer } from './CustomerDrawer';
import { isValidMulkiyaId } from '@/utils/validators';
import type { ColumnDef } from '@/types/ui.interfaces';
import { shouldShowApiErrorToast } from '@/lib/apiResponse';
import { emptyCustomerForm, type CustomerFormState, type CustomerListItem } from '../types';
import {
  AuditLogToolbarButton,
  EntityAuditLogView,
  useEntityAuditLogToggle,
} from '@/features/audit-logs/hooks/useEntityAuditLogToggle';

const CustomersPage: React.FC = () => {
  const { showLogs, openLogs, closeLogs } = useEntityAuditLogToggle();
  const {
    items: customers,
    createCustomer,
    removeCustomer,
    error,
    isLoading,
    isSubmitting,
  } = useCustomers();

  const [showDrawer, setShowDrawer] = useState(false);
  const [form, setForm] = useState<CustomerFormState>(emptyCustomerForm);

  // Delete confirmation — holds the row so the prompt can name the customer.
  const [deleteTarget, setDeleteTarget] = useState<CustomerListItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const confirmDeleteCustomer = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const ok = await removeCustomer(deleteTarget.id);
      if (ok) toast.success('Customer deleted');
      else toast.error('Failed to delete customer');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const updateForm = <K extends keyof CustomerFormState>(key: K, value: CustomerFormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleDrawerOpenChange = (open: boolean) => {
    setShowDrawer(open);
    if (!open) setForm(emptyCustomerForm());
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.owner_name.trim() || !form.owner_phone_number.trim()) {
      toast.error('Owner name and phone are required');
      return;
    }
    if (form.mulkiya_id.trim() && !isValidMulkiyaId(form.mulkiya_id)) {
      toast.error('Mulkiya ID must be 11 characters: 10 digits and 1 letter.');
      return;
    }
    const ok = await createCustomer({
      owner_name: form.owner_name.trim(),
      owner_phone_number: form.owner_phone_number.trim(),
      driver_name: form.driver_name.trim() || undefined,
      driver_phone_number: form.driver_phone_number.trim() || undefined,
      mulkiya_id: form.mulkiya_id.trim() || undefined,
      chassis_no: form.chassis_no.trim() || undefined,
      plate_number: form.plate_number.trim() || undefined,
      plate_color: form.plate_color.trim() || undefined,
    });
    if (ok) {
      toast.success('Customer created');
      handleDrawerOpenChange(false);
    } else if (shouldShowApiErrorToast(error)) {
      toast.error(error!);
    }
  };

  // Preset list of gorgeous background colors for customer initial avatars
  const avatarColors: { [key: string]: string } = {
    'A': 'bg-[#eff6ff] text-[#1d4ed8] border-[#bfdbfe]',
    'S': 'bg-[#ecfdf5] text-[#047857] border-[#a7f3d0]',
    'F': 'bg-[#fdf2f8] text-[#be185d] border-[#fbcfe8]',
    'M': 'bg-[#fff7ed] text-[#c2410c] border-[#ffedd5]',
    'Y': 'bg-[#faf5ff] text-[#6b21a8] border-[#e9d5ff]',
    'H': 'bg-[#f0fdf4] text-[#15803d] border-[#bbf7d0]',
    'K': 'bg-[#fff1f2] text-[#be123c] border-[#fecdd3]',
    'J': 'bg-[#f5f5f4] text-[#44403c] border-[#e7e5e4]',
  };

  const getAvatarColor = (name: string): string => {
    const char = name.charAt(0).toUpperCase();
    return avatarColors[char] || 'bg-neutral-100 text-neutral-600 border-neutral-200';
  };

  // Define Columns Definition for reusable DataTable
  const columns: ColumnDef<CustomerListItem>[] = [
    {
      id: 'idNumber',
      header: 'ID Number',
      accessorKey: 'idNumber',
      cell: ({ value }) => <span className="text-[#475467] font-normal">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'customer',
      header: 'Customer',
      accessorKey: 'name',
      cell: ({ row }) => {
        const initials = row.name.charAt(0).toUpperCase();
        const colorClasses = getAvatarColor(row.name);
        return (
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-full border flex items-center justify-center font-bold text-[12.5px] shadow-sm shrink-0 select-none ${colorClasses}`}>
              {initials}
            </div>
            <span className="font-bold text-[#101828]">{row.name}</span>
          </div>
        );
      },
      enableSorting: true,
      enableHiding: false, // Core field, cannot be hidden
    },
    {
      id: 'phone',
      header: 'Phone',
      accessorKey: 'phone',
      cell: ({ value }) => <span className="text-[#475467] font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'plate',
      header: 'Plate',
      accessorKey: 'plate',
      cell: ({ value }) => <span className="text-[#101828] font-bold">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'chassis',
      header: 'Chassis',
      accessorKey: 'chassis',
      cell: ({ value }) => <span className="text-[#475467] font-medium">{value}</span>,
      enableSorting: false,
    },
    {
      id: 'vehicle',
      header: 'Vehicle Type',
      accessorKey: 'vehicle',
      cell: ({ value }) => <span className="text-[#475467] font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => (
        <RowActions
          actions={[
            {
              id: 'delete',
              label: 'Delete',
              icon: <Trash2 className="w-4 h-4 text-rose-500" />,
              onClick: () => setDeleteTarget(row),
              variant: 'danger' as const,
            },
          ]}
        />
      ),
    }
  ];

  useEffect(() => {
    if (shouldShowApiErrorToast(error)) {
      toast.error(error!);
    }
  }, [error]);

  return (
    <div className="w-full flex flex-col relative">
      {showLogs ? (
        <EntityAuditLogView entityType="Customer" onBack={closeLogs} />
      ) : (
        <DataTable
          loading={isLoading}
          data={customers}
          columns={columns}
          showColumnVisibility={false}
          searchPlaceholder="Search By"
          animatedSearchHints={['Name', 'Phone', 'Plate', 'Vehicle']}
          rightElement={
            <div className="flex items-center gap-2">
              <AuditLogToolbarButton onClick={openLogs} />
              <PermissionGate permission={PERMISSIONS.CUSTOMERS_CREATE}>
                <CreateButton label="New Customer" onClick={() => setShowDrawer(true)} />
              </PermissionGate>
            </div>
          }
        />
      )}

      <CustomerDrawer
        open={showDrawer}
        onOpenChange={handleDrawerOpenChange}
        onSubmit={handleCreate}
        form={form}
        onFormChange={updateForm}
        isSubmitting={isSubmitting}
      />

      <ConfirmationModal
        variant="danger"
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDeleteCustomer()}
        title="Delete Customer"
        message={`This will permanently delete customer **${deleteTarget?.name ?? ''}**. **This action cannot be undone.**`}
        confirmText="Yes, Delete"
        isSubmitting={deleting}
      />
    </div>
  );
};

export default CustomersPage;
