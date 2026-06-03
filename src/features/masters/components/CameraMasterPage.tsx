import React, { useState, useEffect, useMemo, useRef } from 'react';
import { masterService } from '@/features/masters/api/masters.api';
import type { ApiCamera } from '@/types/camera.interface';
import type { ApiLine } from '@/types/line.interface';
import { getApiErrorMessage } from '@/lib/apiResponse';
import { toastLoadApiError } from '@/utils/apiErrorToast';
import { toast } from 'sonner';
import { Eye, Pencil, Trash2 } from 'lucide-react';
import { DataTable } from '@/components/ui/DataTable';
import { RowActions } from '@/components/ui/RowActions';
import type { ColumnDef } from '@/types/ui.interfaces';
import { PermissionGate } from '@/components/PermissionGate';
import { PERMISSIONS } from '@/constants/permissions';
import { cn } from '@/utils/cn';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';

function CustomSelect({ label, options, value, onChange, disabled }: {
  label: string;
  options: { label: string, value: string }[];
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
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
        className="flex items-center justify-between w-full bg-white border border-[#d0d5dd] text-[#101828] text-sm font-semibold rounded-xl px-3.5 py-2.5 hover:bg-neutral-50 transition-all shadow-sm cursor-pointer disabled:bg-neutral-50 disabled:text-neutral-400 disabled:cursor-not-allowed"
      >
        <span className="truncate">{selectedOption ? selectedOption.label : label}</span>
        <svg className="w-4 h-4 ml-2 text-gray-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && !disabled && (
        <div className="absolute left-0 mt-1.5 w-full bg-white border border-neutral-200 rounded-xl shadow-lg py-1.5 z-50 animate-fadeInMenu text-left max-h-60 overflow-y-auto">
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
                    "flex items-center justify-between w-full px-4 py-2.5 text-sm font-semibold cursor-pointer transition-colors text-left first:rounded-t-xl last:rounded-b-xl",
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

const CameraMasterPage: React.FC = () => {
  const [cameras, setCameras] = useState<ApiCamera[]>([]);
  const [lines, setLines] = useState<ApiLine[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Drawer & Modal States
  const [drawerMode, setDrawerMode] = useState<DrawerMode>(null);
  const [selectedItem, setSelectedItem] = useState<ApiCamera | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    type: 'ANPR',
    line_id: '',
    description: '',
    status: 'Active' as 'Active' | 'Inactive',
  });

  // Fetch active lines for dropdown select options
  const fetchLines = async () => {
    try {
      const response = await masterService.lines.getAll({ nonPaginated: true });
      setLines(response.data);
    } catch {
      setLines([]);
    }
  };

  // Fetch cameras
  const fetchCameras = async () => {
    setIsLoading(true);
    try {
      const result = await masterService.cameras.getAll({
        limit: 1000, // Load all at once for seamless local searching & paging
      });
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
  }, []);

  const resetForm = () => {
    setFormData({
      name: '',
      code: '',
      type: 'ANPR',
      line_id: lines[0]?.id || '',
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
    setDrawerMode('create');
  };

  const handleOpenEdit = (item: ApiCamera) => {
    setSelectedItem(item);
    setFormData({
      name: item.name,
      code: item.code,
      type: item.type,
      line_id: item.line_id,
      description: item.description || '',
      status: item.status,
    });
    setDrawerMode('edit');
  };

  const handleOpenView = (item: ApiCamera) => {
    setSelectedItem(item);
    setDrawerMode('view');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.line_id) {
      toast.error('Please assign a Line.');
      return;
    }
    setIsSubmitting(true);

    try {
      await masterService.cameras.create({
        name: formData.name.trim(),
        code: formData.code.trim(),
        type: formData.type.trim(),
        line_id: formData.line_id,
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
    if (!formData.line_id) {
      toast.error('Please assign a Line.');
      return;
    }
    setIsSubmitting(true);

    try {
      await masterService.cameras.update(selectedItem.id, {
        name: formData.name.trim(),
        code: formData.code.trim(),
        type: formData.type.trim(),
        line_id: formData.line_id,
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
      return new Date(dateStr).toISOString().split('T')[0];
    } catch {
      return dateStr;
    }
  };

  const columns = useMemo<ColumnDef<ApiCamera>[]>(() => [
    {
      id: 'name',
      header: 'Name',
      accessorKey: 'name',
      cell: ({ value }) => <span className="font-semibold text-gray-900">{value}</span>,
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
      id: 'type',
      header: 'Type',
      accessorKey: 'type',
      cell: ({ value }) => <span className="text-gray-600 font-medium font-mono">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'line',
      header: 'Line',
      cell: ({ row }) => <span className="text-gray-600 font-semibold">{row.line?.name || '—'}</span>,
      enableSorting: false,
    },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      cell: ({ value }) => (
        <span className={`inline-flex items-center px-3 py-1 rounded-lg text-[12.5px] font-semibold border select-none ${value === 'Active'
          ? 'bg-[#ecfdf5] text-[#027a48] border-[#d1fae5]'
          : 'bg-[#f9fafb] text-[#344054] border-[#eaecf0]'
          }`}>
          {value}
        </span>
      ),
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
              id: 'view',
              label: 'View Details',
              icon: <Eye className="w-4 h-4 text-slate-500" />,
              onClick: () => handleOpenView(item),
            },
            {
              id: 'edit',
              label: 'Edit Record',
              icon: <Pencil className="w-4 h-4 text-slate-500" />,
              onClick: () => handleOpenEdit(item),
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
      ? 'Add Camera'
      : drawerMode === 'edit'
        ? 'Edit Camera'
        : 'Camera Details';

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
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Name</label>
          <input
            type="text"
            required
            readOnly={isReadOnly}
            placeholder="Enter name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm disabled:bg-neutral-50"
          />
        </div>
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Code</label>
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
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Type</label>
          <CustomSelect
            label="Select Type"
            value={formData.type}
            onChange={(val) => setFormData({ ...formData, type: val })}
            options={[
              { label: 'ANPR', value: 'ANPR' },
              { label: 'CCTV', value: 'CCTV' },
            ]}
            disabled={isReadOnly}
          />
        </div>
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Line</label>
          <CustomSelect
            label={lines.length === 0 ? "Select Line" : "Select Line"}
            value={formData.line_id}
            onChange={(val) => setFormData({ ...formData, line_id: val })}
            options={lines.map((line) => ({ label: line.name, value: line.id }))}
            disabled={isReadOnly}
          />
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
          className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm resize-none disabled:bg-neutral-50"
        />
      </div>

      <div className="flex items-center justify-between py-2 border-t border-b border-neutral-50">
        <div className="flex flex-col text-left">
          <span className="text-[14px] font-semibold text-[#344054]">Status</span>
          <span className="text-[12.5px] text-[#667085]">Set the operational status of the camera</span>
        </div>
        <button
          type="button"
          disabled={isReadOnly}
          onClick={() =>
            setFormData({
              ...formData,
              status: formData.status === 'Active' ? 'Inactive' : 'Active',
            })
          }
          className="focus:outline-none cursor-pointer disabled:opacity-50"
          aria-label="Toggle status"
        >
          <div className={`relative w-13 h-7 rounded-full transition-colors duration-200 ease-in-out border ${formData.status === 'Active'
            ? 'bg-[#171717] border-[#171717]'
            : 'bg-[#f2f4f7] border-[#d0d5dd]'
            }`}>
            <div className={`absolute top-0.75 left-0.75 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-in-out ${formData.status === 'Active' ? 'translate-x-6' : 'translate-x-0'
              }`} />
          </div>
        </button>
      </div>

      {drawerMode === 'view' && selectedItem && (
        <div className="pt-2 space-y-3 border-t border-neutral-100 text-[14px]">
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
        animatedSearchHints={['Name', 'Code', 'Type', 'Line', 'Status']}
        defaultPageSize={8}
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
          <form id="camera-master-form" onSubmit={drawerMode === 'create' ? handleCreate : handleEditSave}>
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
    </div>
  );
};

export default CameraMasterPage;
