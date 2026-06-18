import React, { useState, useEffect, useMemo, useRef } from 'react';
import { masterService } from '@/features/masters/api/masters.api';
import type { ApiAdminPc } from '@/types/admin-pc.interface';
import type { ApiLine } from '@/types/line.interface';
import { getApiErrorMessage } from '@/lib/apiResponse';
import { toastLoadApiError } from '@/utils/apiErrorToast';
import { toast } from 'sonner';
import { Pencil, Trash2 } from 'lucide-react';
import { DataTable } from '@/components/ui/DataTable';
import { RowActions } from '@/components/ui/RowActions';
import type { ColumnDef } from '@/types/ui.interfaces';
import { PermissionGate } from '@/components/PermissionGate';
import { PERMISSIONS } from '@/constants/permissions';
import { cn } from '@/utils/cn';
import { SideDrawer, RequiredStar } from '@/components/ui/SideDrawer';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatIpv4Input, isValidIpv4 } from '@/utils/validators';

function CustomMultiSelect({ label, options, value, onChange, disabled }: {
  label: string;
  options: { label: string, value: string }[];
  value: string[];
  onChange: (val: string[]) => void;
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

  const selectedOptions = options.filter(opt => value.includes(opt.value));
  const displayText = selectedOptions.length > 0 
    ? selectedOptions.map(opt => opt.label).join(', ') 
    : label;

  const handleToggle = (val: string) => {
    if (value.includes(val)) {
      onChange(value.filter(v => v !== val));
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
        className="flex items-center justify-between w-full bg-white border border-[#d0d5dd] text-[#101828] text-sm font-semibold rounded-xl px-3.5 py-2.5 hover:bg-neutral-50 transition-all shadow-sm cursor-pointer disabled:bg-neutral-50 disabled:text-neutral-400 disabled:cursor-not-allowed"
      >
        <span className="truncate">{displayText}</span>
        <svg className="w-4 h-4 ml-2 text-gray-500 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && !disabled && (
        <div className="absolute left-0 mt-1.5 w-full bg-white border border-neutral-200 rounded-xl shadow-lg py-1.5 z-50 animate-fadeInMenu text-left max-h-60 overflow-y-auto">
          {options.length === 0 ? (
            <div className="px-4 py-2.5 text-sm font-semibold text-neutral-400 text-center">No data</div>
          ) : (
            options.map(opt => {
              const isSelected = value.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleToggle(opt.value);
                  }}
                  className={cn(
                    "flex items-center justify-between w-full px-4 py-2.5 text-sm font-semibold cursor-pointer transition-colors text-left first:rounded-t-xl last:rounded-b-xl",
                    isSelected ? "bg-neutral-100 text-[#101828]" : "text-[#344054] hover:bg-neutral-50"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <div className={cn("w-4 h-4 border rounded shrink-0 flex items-center justify-center transition-colors", isSelected ? "bg-[#101828] border-[#101828]" : "border-neutral-300")}>
                      {isSelected && (
                        <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </div>
                    <span>{opt.label}</span>
                  </div>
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

const AdminPcMasterPage: React.FC = () => {
  const [pcs, setPcs] = useState<ApiAdminPc[]>([]);
  const [lines, setLines] = useState<ApiLine[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Drawer & Modal States
  const [drawerMode, setDrawerMode] = useState<DrawerMode>(null);
  const [selectedItem, setSelectedItem] = useState<ApiAdminPc | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    ip_address: '',
    line_id: [] as string[],
    description: '',
    status: 'Active' as 'Active' | 'Inactive',
  });

  const fetchLines = async () => {
    try {
      const response = await masterService.lines.getAll({ nonPaginated: true });
      setLines(response.data.filter((l) => l.status === 'Active'));
    } catch {
      setLines([]);
    }
  };

  const fetchPcs = async () => {
    setIsLoading(true);
    try {
      const result = await masterService.pcs.getAll({
        limit: 1000,
      });
      setPcs(result.data);
    } catch (err) {
      toastLoadApiError(err, 'Failed to retrieve Admin PC records.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void fetchLines();
    fetchPcs();
  }, []);

  const resetForm = () => {
    setFormData({
      name: '',
      code: '',
      ip_address: '',
      line_id: [],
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

  const handleOpenEdit = (item: ApiAdminPc) => {
    setSelectedItem(item);
    setFormData({
      name: item.name,
      code: item.code,
      ip_address: item.ip_address,
      line_id: Array.isArray(item.line_id) ? item.line_id : (item.line_id ? [item.line_id as string] : []),
      description: item.description || '',
      status: item.status,
    });
    setDrawerMode('edit');
  };

  const handleOpenView = (item: ApiAdminPc) => {
    setSelectedItem(item);
    setFormData({
      name: item.name,
      code: item.code,
      ip_address: item.ip_address,
      line_id: Array.isArray(item.line_id) ? item.line_id : (item.line_id ? [item.line_id as string] : []),
      description: item.description || '',
      status: item.status,
    });
    setDrawerMode('view');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.line_id || formData.line_id.length === 0) {
      toast.error('Please assign at least one line.');
      return;
    }
    const ipAddress = formData.ip_address.trim();
    if (!isValidIpv4(ipAddress)) {
      toast.error('Enter a valid IPv4 address (e.g. 192.168.1.100).');
      return;
    }
    setIsSubmitting(true);
    try {
      await masterService.pcs.create({
        name: formData.name.trim(),
        code: formData.code.trim(),
        ip_address: ipAddress,
        line_ids: formData.line_id,
        description: formData.description.trim() || undefined,
        status: formData.status,
      });
      closeDrawer();
      fetchPcs();
      toast.success('Admin PC master record created successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create Admin PC record.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    if (!formData.line_id || formData.line_id.length === 0) {
      toast.error('Please assign at least one line.');
      return;
    }
    const ipAddress = formData.ip_address.trim();
    if (!isValidIpv4(ipAddress)) {
      toast.error('Enter a valid IPv4 address (e.g. 192.168.1.100).');
      return;
    }
    setIsSubmitting(true);
    try {
      await masterService.pcs.update(selectedItem.id, {
        name: formData.name.trim(),
        code: formData.code.trim(),
        ip_address: ipAddress,
        line_ids: formData.line_id,
        description: formData.description.trim() || undefined,
        status: formData.status,
      });
      closeDrawer();
      fetchPcs();
      toast.success('Admin PC master record updated successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update Admin PC record.'));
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
      await masterService.pcs.delete(deleteId);
      setShowDeleteModal(false);
      setDeleteId(null);
      fetchPcs();
      toast.success('Admin PC record deleted successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete Admin PC record.'));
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

  const columns = useMemo<ColumnDef<ApiAdminPc>[]>(() => [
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
      id: 'ip_address',
      header: 'IP Address',
      accessorKey: 'ip_address',
      cell: ({ value }) => <span className="text-gray-600 font-medium font-mono">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'line',
      header: 'Line',
      cell: ({ row }) => (
        <span className="text-gray-600 font-semibold">
          {row.line?.name
            ? `${row.line.name}${row.line.center?.name ? ` (${row.line.center.name})` : ''}`
            : '—'}
        </span>
      ),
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

  const isReadOnly = drawerMode === 'view';
  const drawerOpen = drawerMode !== null;

  const drawerTitle =
    drawerMode === 'create'
      ? 'Add Admin PC'
      : drawerMode === 'edit'
        ? 'Edit Admin PC'
        : 'Admin PC Details';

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
          form="admin-pc-master-form"
          disabled={isSubmitting}
          className="px-6 py-2 bg-[#1f2937] hover:bg-[#111827] text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer disabled:opacity-60"
        >
          {isSubmitting ? 'Saving...' : 'Save'}
        </button>
      </div>
    );

  const renderFormFields = () => (
    <div className="space-y-5 text-left">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Name <RequiredStar /></label>
          <input
            type="text"
            required
            readOnly={isReadOnly}
            placeholder="Enter name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm read-only:bg-neutral-50"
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
            className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm read-only:bg-neutral-50"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">IP Address <RequiredStar /></label>
          <input
            type="text"
            required
            readOnly={isReadOnly}
            inputMode="decimal"
            autoComplete="off"
            placeholder="192.168.1.100"
            maxLength={15}
            value={formData.ip_address}
            onChange={(e) =>
              setFormData({ ...formData, ip_address: formatIpv4Input(e.target.value) })
            }
            className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] font-mono text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm read-only:bg-neutral-50"
          />
        </div>
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Line <RequiredStar /></label>
          {isReadOnly ? (
            <input
              type="text"
              readOnly
              value={
                Array.isArray(formData.line_id) && formData.line_id.length > 0
                  ? formData.line_id
                      .map((id) => {
                        const line = lines.find((l) => l.id === id);
                        if (!line) return id;
                        return line.center?.name ? `${line.name} (${line.center.name})` : line.name;
                      })
                      .join(', ')
                  : '—'
              }
              className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] bg-neutral-50"
            />
          ) : (
            <CustomMultiSelect
              label="Select Line(s)"
              value={formData.line_id as string[]}
              onChange={(val) => setFormData({ ...formData, line_id: val })}
              options={lines.map((l) => ({
                label: l.center?.name ? `${l.name} (${l.center.name})` : l.name,
                value: l.id,
              }))}
            />
          )}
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
          className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm resize-none read-only:bg-neutral-50"
        />
      </div>

      <div className="flex items-center justify-between py-2 border-t border-b border-neutral-100">
        <div className="flex flex-col text-left">
          <span className="text-[14px] font-semibold text-[#344054]">Status</span>
          <span className="text-[12.5px] text-[#667085]">Set the operational status of the admin PC</span>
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
        <div className="pt-2 space-y-3 text-[14px]">
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Record ID</span>
            <span className="font-mono font-bold text-neutral-800">{selectedItem.id}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">PC ID</span>
            <span className="font-mono font-bold text-neutral-800">#{selectedItem.admin_pc_id}</span>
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
    <div className="w-full flex flex-col relative animate-fadeIn">
      <DataTable
        data={pcs}
        columns={columns}
        loading={isLoading}
        showColumnVisibility={false}
        searchPlaceholder="Search by"
        animatedSearchHints={['Name', 'Code', 'IP Address', 'Center', 'Status']}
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
              <span>Add Admin PC</span>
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
          <form id="admin-pc-master-form" onSubmit={drawerMode === 'create' ? handleCreate : handleEditSave}>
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
        title="Delete Admin PC"
        message="Are you sure you want to delete this record? This action cannot be undone."
        isSubmitting={isSubmitting}
      />
    </div>
  );
};

export default AdminPcMasterPage;
