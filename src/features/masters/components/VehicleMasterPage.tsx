import { usePathname } from 'next/navigation';
import { formatDateOnly } from '@/utils/format';
import React, { useCallback, useEffect, useMemo, useState } from 'react';

import { toast } from 'sonner';
import { Pencil, Trash2, UserX } from 'lucide-react';

import { DataTable } from '@/components/ui/DataTable';
import { getApiErrorMessage } from '@/lib/apiResponse';
import { RowActions } from '@/components/ui/RowActions';
import { toastLoadApiError } from '@/utils/apiErrorToast';
import { VehicleStatusBadge } from '@/features/masters/components/VehicleStatusBadge';

import { PERMISSIONS } from '@/constants/permissions';
import { PermissionGate } from '@/components/PermissionGate';

import { DrawerMode } from '@/enum/common.enum';
import type { ColumnDef } from '@/types/ui.interfaces';
import type { ApiVehicle, VehicleFormState, VehicleMasterStatus } from '@/types/vehicle.interface';
import type { ApiChargeCategory } from '@/types/charge-category.interface';


import { masterService } from '@/features/masters/api/masters.api';
import { SideDrawer, RequiredStar } from '@/components/ui/SideDrawer';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { CreateButton } from '@/components/ui/CreateButton';
import { isValidVin } from '@/utils/validators';
import { generateVehicleCodePreview } from '@/utils/vehicleCode';


const emptyForm = (): VehicleFormState => ({
  name: '',
  code: '',
  vin_no: '',
  vehicle_type: '',
  charge_category_id: '',
  description: '',
  status: 'Active',
});

const categoryLabel = (c: Pick<ApiChargeCategory, 'vehicle_weight' | 'engine_capacity'>) =>
  c.engine_capacity ? `${c.vehicle_weight} – ${c.engine_capacity}` : c.vehicle_weight;

function formatCreatedDate(iso: string): string {
  return formatDateOnly(iso);
}

function vehicleToForm(item: ApiVehicle): VehicleFormState {
  return {
    name: item.name,
    code: item.code,
    vin_no: item.vin_no ?? '',
    vehicle_type: item.vehicle_type ?? '',
    charge_category_id: item.charge_category_id ?? '',
    description: item.description ?? '',
    status: item.status,
  };
}


const VehicleMasterPage: React.FC = () => {
  const pathname = usePathname();
  const [vehicles, setVehicles] = useState<ApiVehicle[]>([]);
  const [categories, setCategories] = useState<ApiChargeCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [drawerMode, setDrawerMode] = useState<DrawerMode | null>(null);
  const [selectedItem, setSelectedItem] = useState<ApiVehicle | null>(null);
  const [formData, setFormData] = useState<VehicleFormState>(emptyForm);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ApiVehicle | null>(null);

  const [showInactiveModal, setShowInactiveModal] = useState(false);
  const [inactiveTarget, setInactiveTarget] = useState<ApiVehicle | null>(null);

  const fetchVehicles = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await masterService.vehicles.getAll({ nonPaginated: true });
      setVehicles(result.data);
    } catch (err) {
      toastLoadApiError(err, 'Failed to retrieve vehicle masters.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    try {
      const result = await masterService.chargeCategories.getAll({ limit: 1000 });
      setCategories(result.data.filter((c) => c.status === 'Active'));
    } catch {
      /* category dropdown will just be empty */
    }
  }, []);

  useEffect(() => { void fetchVehicles(); void fetchCategories() }, [fetchVehicles, fetchCategories]);
  useEffect(() => { setDrawerMode(null); setSelectedItem(null); setFormData(emptyForm()) }, [pathname]);

  const closeDrawer = () => { setDrawerMode(null); setSelectedItem(null); setFormData(emptyForm()) };
  const openCreate = () => { setSelectedItem(null); setFormData(emptyForm()); setDrawerMode(DrawerMode.CREATE) };
  const openEdit = (item: ApiVehicle) => { setSelectedItem(item); setFormData(vehicleToForm(item)); setDrawerMode(DrawerMode.EDIT) };
  const openView = (item: ApiVehicle) => { setSelectedItem(item); setFormData(vehicleToForm(item)); setDrawerMode(DrawerMode.VIEW) };

  const validateForm = (): boolean => {
    if (!formData.name.trim()) {
      toast.error('Vehicle Model is required.');
      return false;
    }

    if (!formData.vehicle_type.trim()) {
      toast.error('Vehicle Type is required.');
      return false;
    }

    if (!formData.charge_category_id) {
      toast.error('Vehicle Category is required.');
      return false;
    }

    const vin = formData.vin_no.trim();
    if (!vin) {
      toast.error('VIN No/Chasis No is required.');
      return false;
    }

    if (!isValidVin(vin)) {
      toast.error('VIN must be a valid 17-character VIN (letters and digits, no I, O, Q).');
      return false;
    }

    const vinDuplicate = vehicles.find(
      (v) =>
        v.vin_no?.toLowerCase() === vin.toLowerCase() &&
        v.id !== selectedItem?.id
    );
    if (vinDuplicate) {
      toast.error('VIN No/Chasis No must be unique.');
      return false;
    }

    // A vehicle is identified by its type + category (its generated code); block
    // creating another with the same combination.
    const category = categories.find((c) => c.id === formData.charge_category_id);
    const code = generateVehicleCodePreview(formData.vehicle_type, category?.vehicle_weight);
    const typeDuplicate = vehicles.find(
      (v) => v.code?.toUpperCase() === code && v.id !== selectedItem?.id,
    );
    if (typeDuplicate) {
      toast.error('A vehicle for this type and category already exists.');
      return false;
    }

    return true;
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    setIsSubmitting(true);
    try {
      await masterService.vehicles.create({
        name: formData.name.trim(),
        vin_no: formData.vin_no.trim(),
        vehicle_type: formData.vehicle_type,
        charge_category_id: formData.charge_category_id,
        description: formData.description.trim() || undefined,
        status: formData.status,
      });
      closeDrawer();
      await fetchVehicles();
      toast.success('Vehicle master created successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create vehicle master.'));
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
      await masterService.vehicles.update(selectedItem.id, {
        name: formData.name.trim(),
        vin_no: formData.vin_no.trim(),
        vehicle_type: formData.vehicle_type,
        charge_category_id: formData.charge_category_id,
        description: formData.description.trim() || undefined,
        status: formData.status,
      });
      closeDrawer();
      await fetchVehicles();
      toast.success('Vehicle master updated successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update vehicle master.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const openDeleteModal = (item: ApiVehicle) => {
    setDeleteTarget(item);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsSubmitting(true);
    try {
      await masterService.vehicles.delete(deleteTarget.id);
      setShowDeleteModal(false);
      setDeleteTarget(null);
      await fetchVehicles();
      toast.success('Vehicle master deleted successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete vehicle master.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const openInactiveModal = (item: ApiVehicle) => {
    if (item.status !== 'Active') {
      toast.info('Only active vehicles can be suspended from this action.');
      return;
    }
    setInactiveTarget(item);
    setShowInactiveModal(true);
  };

  const confirmInactive = async () => {
    if (!inactiveTarget) return;
    setIsSubmitting(true);
    try {
      await masterService.vehicles.update(inactiveTarget.id, { status: 'Suspended' });
      setShowInactiveModal(false);
      setInactiveTarget(null);
      await fetchVehicles();
      toast.success('Vehicle suspended successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update vehicle status.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const drawerTitle = drawerMode === 'create' ? 'Add Vehicle' : drawerMode === 'edit' ? 'Edit Vehicle' : 'Vehicle Details';
  const isReadOnly = drawerMode === 'view';
  const drawerOpen = drawerMode !== null;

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
        form="vehicle-master-form"
        disabled={isSubmitting}
        className="px-6 py-2 bg-[#1f2937] hover:bg-[#111827] text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer disabled:opacity-60"
      >
        {isSubmitting ? 'Saving...' : 'Save'}
      </button>
    </div>
  );

  const columns = useMemo<ColumnDef<ApiVehicle>[]>(
    () => [
      {
        id: 'name',
        header: 'Vehicle Model',
        accessorKey: 'name',
        cell: ({ value }) => (
          <span className="font-semibold text-gray-900 text-[13.5px]">{String(value)}</span>
        ),
        enableSorting: true,
      },
      {
        id: 'vin_no',
        header: 'VIN No/Chasis No',
        accessorKey: 'vin_no',
        cell: ({ value }) => (
          <span className="font-semibold text-gray-900">
            {value ? String(value) : '—'}
          </span>
        ),
        enableSorting: true,
      },
      {
        id: 'code',
        header: 'Vehicle Code',
        accessorKey: 'code',
        cell: ({ value }) => <span className="text-gray-900 font-bold">{String(value)}</span>,
        enableSorting: true,
      },
      {
        id: 'vehicle_type',
        header: 'Vehicle Type',
        accessorKey: 'vehicle_type',
        cell: ({ value }) => <span className="text-gray-700 text-[13.5px]">{value ? String(value) : '—'}</span>,
        enableSorting: true,
      },
      {
        id: 'charge_category_id',
        header: 'Vehicle Category',
        accessorKey: 'charge_category_id',
        cell: ({ row: item }) => {
          const cat = categories.find((c) => c.id === item.charge_category_id);
          return <span className="text-gray-700 text-[13.5px]">{cat ? categoryLabel(cat) : '—'}</span>;
        },
        enableSorting: false,
      },
      {
        id: 'status',
        header: 'Status',
        accessorKey: 'status',
        cell: ({ value }) => <VehicleStatusBadge status={value as VehicleMasterStatus} />,
        enableSorting: true,
      },
      {
        id: 'created_at',
        header: 'Created',
        accessorKey: 'created_at',
        cell: ({ value }) => (
          <span className="text-gray-900">{formatCreatedDate(String(value))}</span>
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
                onClick: () => openEdit(item),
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
                onClick: () => openDeleteModal(item),
                variant: 'danger' as const,
              },
            ]}
          />
        ),
      },
    ],
    [categories],
  );

  const renderFormFields = () => {
    const selectedCategory = categories.find((c) => c.id === formData.charge_category_id);
    const previewCode = generateVehicleCodePreview(
      formData.vehicle_type,
      selectedCategory?.vehicle_weight,
    );
    return (
    <div className="space-y-5">
      {/* Vehicle Model */}
      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
          Vehicle Model <RequiredStar />
        </label>
        <input
          type="text"
          required
          readOnly={isReadOnly}
          placeholder="e.g. Toyota Camry"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value.replace(/[^a-zA-Z0-9\s-_]/g, '') })}
          className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm disabled:bg-neutral-50"
        />
      </div>

      {/* Vehicle Code — auto-generated from Vehicle Type + Category (read-only) */}
      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
          Vehicle Code
          <span className="ml-1.5 text-[11.5px] font-normal text-slate-400">auto-generated</span>
        </label>
        <input
          type="text"
          readOnly
          placeholder="Set Vehicle Type + Category below"
          value={isReadOnly ? formData.code : previewCode}
          className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] font-mono font-semibold text-[#101828] placeholder-[#98a2b3] bg-neutral-50 focus:outline-none shadow-sm"
        />
      </div>

      {/* VIN No/Chasis No */}
      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
          VIN No/Chasis No <RequiredStar />
        </label>
        <input
          type="text"
          required
          readOnly={isReadOnly}
          placeholder="17-char Alphanumeric"
          value={formData.vin_no}
          onChange={(e) => setFormData({ ...formData, vin_no: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })}
          className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm disabled:bg-neutral-50"
        />
      </div>

      {/* Vehicle Type — free text (sourced from ANPR / ROP / appointment, not a fixed list) */}
      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
          Vehicle Type <RequiredStar />
        </label>
        <input
          type="text"
          required
          readOnly={isReadOnly}
          value={formData.vehicle_type}
          onChange={(e) => setFormData({ ...formData, vehicle_type: e.target.value.replace(/[^a-zA-Z\s]/g, '') })}
          placeholder="e.g. sedan, suv, truck"
          className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] bg-white focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm disabled:bg-neutral-50 read-only:bg-neutral-50"
        />
      </div>

      {/* Vehicle Category (Charge Category master) */}
      <div>
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
          Vehicle Category <RequiredStar />
        </label>
        <select
          disabled={isReadOnly}
          value={formData.charge_category_id}
          onChange={(e) => setFormData({ ...formData, charge_category_id: e.target.value })}
          className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] bg-white focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm disabled:bg-neutral-50"
        >
          <option value="">Select Vehicle Category</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{categoryLabel(c)}</option>
          ))}
        </select>
      </div>

      {/* Active Status (Create & Edit modes only) */}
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
        <div className="pt-4 space-y-3 border-t border-neutral-100 text-[14px]">
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Record status</span>
            <VehicleStatusBadge status={selectedItem.status} />
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Record ID</span>
            <span className="font-mono font-bold text-neutral-800">{selectedItem.id}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Vehicle ID</span>
            <span className="font-mono font-semibold text-neutral-800">#{selectedItem.vehicle_id}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Created</span>
            <span className="text-neutral-700">{formatCreatedDate(selectedItem.created_at)}</span>
          </div>
        </div>
      )}
    </div>
    );
  };

  return (
    <div className="w-full flex flex-col relative">
      <DataTable
        data={vehicles}
        columns={columns}
        loading={isLoading}
        showColumnVisibility={false}
        searchPlaceholder="Search by"
        animatedSearchHints={['Vehicle Model', 'Vehicle Code', 'VIN No/Chasis No', 'Status']}
        defaultPageSize={10}
        onRowClick={openView}
        rightElement={
          <PermissionGate permission={PERMISSIONS.MASTERS_CREATE}>
            <CreateButton label="New Vehicle" onClick={openCreate} />
          </PermissionGate>
        }
      />

      <SideDrawer
        open={drawerOpen}
        onOpenChange={(open) => {
          if (!open) closeDrawer();
        }}
        title={drawerTitle}
        size="sm"
        showCloseButton={false}
        bodyClassName="pt-6"
        footer={drawerFooter}
      >
        {drawerMode === 'view' ? (
          renderFormFields()
        ) : (
          <form
            id="vehicle-master-form"
            onSubmit={drawerMode === 'create' ? handleCreate : handleEditSave}
          >
            {renderFormFields()}
          </form>
        )}
      </SideDrawer>

      <ConfirmationModal
        variant="danger"
        isOpen={showDeleteModal}
        onClose={() => {
          setShowDeleteModal(false);
          setDeleteTarget(null);
        }}
        onConfirm={confirmDelete}
        title="Delete Vehicle"
        message="Are you sure you want to delete this Vehicle? This action cannot be undone."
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
        title="Inactive Vehicle"
        message="Do you want Inactive this Vehicle?"
        confirmText="Yes, Suspend"
        isSubmitting={isSubmitting}
      />
    </div>
  );
};

export default VehicleMasterPage;
