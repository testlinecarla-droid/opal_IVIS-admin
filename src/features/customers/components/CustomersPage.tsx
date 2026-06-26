import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
import { shouldShowApiErrorToast } from '@/lib/apiResponse';
import { DataTable } from '@/components/ui/DataTable';
import { RowActions } from '@/components/ui/RowActions';
import { PermissionGate } from '@/components/PermissionGate';
import { PERMISSIONS } from '@/constants/permissions';
import type { ColumnDef } from '@/types/ui.interfaces';
import { useCustomers } from '../hooks/useCustomers';
import { CustomerDrawer } from './CustomerDrawer';
import { emptyCustomerForm, type CustomerFormState, type CustomerListItem } from '../types';

const CustomersPage: React.FC = () => {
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

  const updateForm = <K extends keyof CustomerFormState>(key: K, value: CustomerFormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleDrawerOpenChange = (open: boolean) => {
    setShowDrawer(open);
    if (!open) setForm(emptyCustomerForm());
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customer_name.trim() || !form.phone.trim()) {
      toast.error('Customer name and phone are required');
      return;
    }
    const ok = await createCustomer({
      customer_name: form.customer_name.trim(),
      phone: form.phone.trim(),
      alternate_phone: form.alternate_phone.trim() || undefined,
      owner_name: form.owner_name.trim() || undefined,
      owner_phone_number: form.owner_phone_number.trim() || undefined,
      id_number: form.id_number.trim() || undefined,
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
      id: 'idNumber',
      header: 'ID Number',
      accessorKey: 'idNumber',
      cell: ({ value }) => <span className="text-[#475467] font-normal">{value}</span>,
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
      cell: ({ value }) => <span className="text-[#475467] font-mono text-[13px] tracking-tight">{value}</span>,
      enableSorting: false,
    },
    {
      id: 'vehicle',
      header: 'Vehicle',
      accessorKey: 'vehicle',
      cell: ({ value }) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-[12px] font-bold bg-neutral-50 border border-neutral-100 text-neutral-700">
          {value}
        </span>
      ),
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
              onClick: async () => {
                if (confirm(`Are you sure you want to delete customer ${row.name}?`)) {
                  const ok = await removeCustomer(row.id);
                  if (ok) toast.success('Customer deleted');
                  else toast.error('Failed to delete customer');
                }
              },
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
      <DataTable
        loading={isLoading}
        data={customers}
        columns={columns}
        showColumnVisibility={false}
        searchPlaceholder="Search By"
        animatedSearchHints={['Name', 'Phone', 'Plate', 'Vehicle']}
        rightElement={
          <PermissionGate permission={PERMISSIONS.CUSTOMERS_CREATE}>
            <button
              type="button"
              onClick={() => setShowDrawer(true)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#101828] hover:bg-neutral-800 text-white font-semibold text-[13.5px] rounded-xl transition-all cursor-pointer shadow-sm disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5H4.5" />
              </svg>
              <span>New Customer</span>
            </button>
          </PermissionGate>
        }
      />

      <CustomerDrawer
        open={showDrawer}
        onOpenChange={handleDrawerOpenChange}
        onSubmit={handleCreate}
        form={form}
        onFormChange={updateForm}
        isSubmitting={isSubmitting}
      />
    </div>
  );
};

export default CustomersPage;
