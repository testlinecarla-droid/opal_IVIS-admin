import { usePathname } from 'next/navigation';
import { formatDateOnly, formatVehicleType } from '@/utils/format';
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
import type {
  ApiVehicle,
  VehicleFormState,
  VehicleMasterStatus,
} from '@/types/vehicle.interface';
import type { ApiChargeCategory } from '@/types/charge-category.interface';

import { masterService } from '@/features/masters/api/masters.api';
import { SideDrawer, RequiredStar } from '@/components/ui/SideDrawer';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { CreateButton } from '@/components/ui/CreateButton';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { isValidVin } from '@/utils/validators';
import {
  AuditLogToolbarButton,
  EntityAuditLogView,
  useEntityAuditLogToggle,
} from '@/features/audit-logs/hooks/useEntityAuditLogToggle';

const emptyForm = (): VehicleFormState => ({
  name: '',
  code: '',
  vin_no: '',
  vehicle_type: '',
  charge_category_id: '',
  description: '',
  status: 'Active',
});

const categoryLabel = (
  c: Pick<ApiChargeCategory, 'vehicle_weight' | 'engine_capacity'>
) =>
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

type VehicleFieldKey = 'name' | 'vin_no' | 'vehicle_type' | 'charge_category_id';
type VehicleFieldErrors = Partial<Record<VehicleFieldKey, boolean>>;

const fieldInputClass = (error: boolean) =>
  `w-full px-3.5 py-2.5 border rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none transition-all shadow-sm disabled:bg-neutral-50 ${
    error
      ? 'border-red-300 ring-1 ring-red-200 focus:border-red-300 focus:ring-red-200'
      : 'border-[#d0d5dd] focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400'
  }`;

const VehicleMasterPage: React.FC = () => {
  const pathname = usePathname();
  const { showLogs, openLogs, closeLogs } = useEntityAuditLogToggle();
  const [vehicles, setVehicles] = useState<ApiVehicle[]>([]);
  const [categories, setCategories] = useState<ApiChargeCategory[]>([]);
  const [vehicleTypes, setVehicleTypes] = useState<string[]>([]);
  const [categoriesForType, setCategoriesForType] = useState<ApiChargeCategory[]>(
    [],
  );
  const [isLoadingCategoriesForType, setIsLoadingCategoriesForType] =
    useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [drawerMode, setDrawerMode] = useState<DrawerMode | null>(null);
  const [selectedItem, setSelectedItem] = useState<ApiVehicle | null>(null);
  const [formData, setFormData] = useState<VehicleFormState>(emptyForm);
  const [fieldErrors, setFieldErrors] = useState<VehicleFieldErrors>({});

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ApiVehicle | null>(null);

  const [showInactiveModal, setShowInactiveModal] = useState(false);
  const [inactiveTarget, setInactiveTarget] = useState<ApiVehicle | null>(null);

  const clearFieldError = (field: VehicleFieldKey) => {
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: false } : prev));
  };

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

  const fetchVehicleTypes = useCallback(async () => {
    try {
      const types = await masterService.charges.getVehicleTypes();
      setVehicleTypes(types);
    } catch {
      setVehicleTypes([]);
    }
  }, []);

  useEffect(() => {
    void fetchVehicles();
    void fetchCategories();
    void fetchVehicleTypes();
  }, [fetchVehicles, fetchCategories, fetchVehicleTypes]);

  // Load categories mapped to the selected vehicle type from the dedicated API.
  useEffect(() => {
    const type = formData.vehicle_type.trim();
    if (!type) {
      setCategoriesForType([]);
      setIsLoadingCategoriesForType(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setIsLoadingCategoriesForType(true);
      void masterService.charges
        .getCategoriesByVehicleType(type)
        .then((rows) => {
          if (cancelled) return;
          setCategoriesForType(rows);
        })
        .catch(() => {
          if (!cancelled) setCategoriesForType([]);
        })
        .finally(() => {
          if (!cancelled) setIsLoadingCategoriesForType(false);
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [formData.vehicle_type]);

  const vehicleTypeOptions = useMemo(() => {
    const options = vehicleTypes.map((type) => ({ label: formatVehicleType(type), value: type }));
    const current = formData.vehicle_type.trim();
    // Keep a previously saved type visible in edit/view if it is missing from Charges.
    if (
      current &&
      !vehicleTypes.some((t) => t.toLowerCase() === current.toLowerCase())
    ) {
      options.unshift({ label: formatVehicleType(current), value: current });
    }
    return options;
  }, [vehicleTypes, formData.vehicle_type]);

  const categoryOptions = useMemo(() => {
    const options = [...categoriesForType];
    // Keep a previously saved selection visible in edit/view if mapping is missing.
    if (
      formData.charge_category_id &&
      !options.some((c) => c.id === formData.charge_category_id)
    ) {
      const selected = categories.find((c) => c.id === formData.charge_category_id);
      if (selected) options.push(selected);
    }
    return options;
  }, [categoriesForType, categories, formData.charge_category_id]);

  const categorySelectLabel = !formData.vehicle_type.trim()
    ? 'Select Vehicle Type first'
    : isLoadingCategoriesForType
      ? 'Loading categories...'
      : categoryOptions.length === 0
        ? 'No category mapped for this type'
        : 'Select Vehicle Category';
  useEffect(() => {
    setDrawerMode(null);
    setSelectedItem(null);
    setFormData(emptyForm());
    setFieldErrors({});
  }, [pathname]);

  const closeDrawer = () => {
    setDrawerMode(null);
    setSelectedItem(null);
    setFormData(emptyForm());
    setFieldErrors({});
  };
  const openCreate = () => {
    setSelectedItem(null);
    setFormData(emptyForm());
    setFieldErrors({});
    setDrawerMode(DrawerMode.CREATE);
  };
  const openEdit = (item: ApiVehicle) => {
    setSelectedItem(item);
    setFormData(vehicleToForm(item));
    setFieldErrors({});
    setDrawerMode(DrawerMode.EDIT);
  };
  const openView = (item: ApiVehicle) => {
    setSelectedItem(item);
    setFormData(vehicleToForm(item));
    setFieldErrors({});
    setDrawerMode(DrawerMode.VIEW);
  };

  const validateForm = (): boolean => {
    const errors: VehicleFieldErrors = {};
    const vin = formData.vin_no.trim();

    if (!formData.name.trim()) errors.name = true;
    if (!vin || vin.length !== 17 || !isValidVin(vin)) errors.vin_no = true;
    if (!formData.vehicle_type.trim()) errors.vehicle_type = true;
    if (!formData.charge_category_id) errors.charge_category_id = true;

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (!formData.name.trim()) {
        toast.error('Vehicle Model is required.');
      } else if (!vin) {
        toast.error('VIN No/Chasis No is required.');
      } else if (vin.length !== 17 || !isValidVin(vin)) {
        toast.error(
          'VIN No/Chasis No must be exactly 17 characters (letters and digits, no I, O, Q).'
        );
      } else if (!formData.vehicle_type.trim()) {
        toast.error('Vehicle Type is required.');
      } else {
        toast.error('Vehicle Category is required.');
      }
      return false;
    }

    setFieldErrors({});

    const vinDuplicate = vehicles.find(
      (v) => v.vin_no?.toLowerCase() === vin.toLowerCase() && v.id !== selectedItem?.id
    );
    if (vinDuplicate) {
      setFieldErrors({ vin_no: true });
      toast.error('VIN No/Chasis No must be unique.');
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

  const drawerTitle =
    drawerMode === 'create'
      ? 'Add Vehicle'
      : drawerMode === 'edit'
        ? 'Edit Vehicle'
        : 'Vehicle Details';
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
          <span className="font-semibold text-gray-900 text-[13.5px]">
            {String(value)}
          </span>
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
        cell: ({ value }) => (
          <span className="text-gray-900 font-bold">{String(value)}</span>
        ),
        enableSorting: true,
      },
      {
        id: 'vehicle_type',
        header: 'Vehicle Type',
        accessorKey: 'vehicle_type',
        cell: ({ value }) => (
          <span className="text-gray-700 text-[13.5px]">
            {formatVehicleType(value as string) || '—'}
          </span>
        ),
        enableSorting: true,
      },
      {
        id: 'charge_category_id',
        header: 'Vehicle Category',
        accessorKey: 'charge_category_id',
        cell: ({ row: item }) => {
          const cat = categories.find((c) => c.id === item.charge_category_id);
          return (
            <span className="text-gray-700 text-[13.5px]">
              {cat ? categoryLabel(cat) : '—'}
            </span>
          );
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
    [categories]
  );

  const renderFormFields = () => {
    return (
      <div className="space-y-5">
        {/* Vehicle Model */}
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
            Vehicle Model <RequiredStar />
          </label>
          <input
            type="text"
            readOnly={isReadOnly}
            placeholder="e.g. Toyota Camry"
            value={formData.name}
            onChange={(e) => {
              clearFieldError('name');
              setFormData({
                ...formData,
                name: e.target.value.replace(/[^a-zA-Z0-9\s-_]/g, ''),
              });
            }}
            className={fieldInputClass(!!fieldErrors.name)}
          />
        </div>

        {/* VIN No/Chasis No — mandatory, exactly 17 chars (no I/O/Q) */}
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
            VIN No/Chasis No <RequiredStar />
          </label>
          <input
            type="text"
            readOnly={isReadOnly}
            maxLength={17}
            placeholder="Exactly 17 characters"
            value={formData.vin_no}
            onChange={(e) => {
              clearFieldError('vin_no');
              setFormData({
                ...formData,
                vin_no: e.target.value
                  .toUpperCase()
                  .replace(/[^A-HJ-NPR-Z0-9]/g, '')
                  .slice(0, 17),
              });
            }}
            className={fieldInputClass(!!fieldErrors.vin_no)}
          />
        </div>

        {/* Vehicle Type — searchable list from Charges (no create) */}
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
            Vehicle Type <RequiredStar />
          </label>
          <SearchableSelect
            label={
              vehicleTypeOptions.length === 0
                ? 'No vehicle types in Charges'
                : 'Select Vehicle Type'
            }
            searchPlaceholder="Type to search vehicle type..."
            disabled={isReadOnly || vehicleTypes.length === 0}
            value={formData.vehicle_type}
            error={!!fieldErrors.vehicle_type}
            portal={false}
            onChange={(val) => {
              clearFieldError('vehicle_type');
              clearFieldError('charge_category_id');
              setFormData({
                ...formData,
                vehicle_type: val,
                charge_category_id: '',
              });
            }}
            options={vehicleTypeOptions}
            buttonClassName="rounded-xl px-3.5 py-2.5"
          />
        </div>

        {/* Vehicle Category — options from GET categories-by-vehicle-type */}
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
            Vehicle Category <RequiredStar />
          </label>
          <CustomSelect
            label={categorySelectLabel}
            disabled={
              isReadOnly ||
              !formData.vehicle_type.trim() ||
              isLoadingCategoriesForType
            }
            clearable
            value={formData.charge_category_id}
            error={!!fieldErrors.charge_category_id}
            onChange={(val) => {
              clearFieldError('charge_category_id');
              setFormData({ ...formData, charge_category_id: val });
            }}
            options={categoryOptions.map((c) => ({
              label: categoryLabel(c),
              value: c.id,
            }))}
            buttonClassName="rounded-xl px-3.5 py-2.5"
          />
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
              <span className="font-mono font-bold text-neutral-800">
                {selectedItem.id}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-gray-400">Vehicle ID</span>
              <span className="font-mono font-semibold text-neutral-800">
                #{selectedItem.vehicle_id}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-gray-400">Created</span>
              <span className="text-neutral-700">
                {formatCreatedDate(selectedItem.created_at)}
              </span>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="w-full flex flex-col relative">
      {showLogs ? (
        <EntityAuditLogView entityType="Vehicle" onBack={closeLogs} />
      ) : (
      <DataTable
        data={vehicles}
        columns={columns}
        loading={isLoading}
        showColumnVisibility={false}
        searchPlaceholder="Search by"
        animatedSearchHints={[
          'Vehicle Model',
          'Vehicle Code',
          'VIN No/Chasis No',
          'Status',
        ]}
        defaultPageSize={10}
        onRowClick={openView}
        rightElement={
          <div className="flex items-center gap-2">
            <AuditLogToolbarButton onClick={openLogs} />
            <PermissionGate permission={PERMISSIONS.MASTERS_CREATE}>
              <CreateButton label="New Vehicle" onClick={openCreate} />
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
