import React, { useState, useEffect, useMemo } from 'react';
import { masterService } from '@/features/masters/api/masters.api';
import type { ApiTest } from '@/types/test.interface';
import { getApiErrorMessage } from '@/lib/apiResponse';
import { toastLoadApiError } from '@/utils/apiErrorToast';
import { toast } from 'sonner';
import { Eye, Pencil, Trash2 } from 'lucide-react';
import { DataTable } from '@/components/ui/DataTable';
import { RowActions } from '@/components/ui/RowActions';
import type { ColumnDef } from '@/types/ui.interfaces';
import { PermissionGate } from '@/components/PermissionGate';
import { PERMISSIONS } from '@/constants/permissions';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';

type DrawerMode = 'create' | 'edit' | 'view' | null;

const TestMasterPage: React.FC = () => {
  const [tests, setTests] = useState<ApiTest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Drawer & Modal States
  const [drawerMode, setDrawerMode] = useState<DrawerMode>(null);
  const [selectedItem, setSelectedItem] = useState<ApiTest | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    status: 'Active' as 'Active' | 'Inactive',
  });

  // Fetch tests on component mount
  const fetchTests = async () => {
    setIsLoading(true);
    try {
      const result = await masterService.tests.getAll({
        nonPaginated: true,
      });
      setTests(result.data);
    } catch (err) {
      toastLoadApiError(err, 'Failed to retrieve test records.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTests();
  }, []);

  const resetForm = () => {
    setFormData({
      name: '',
      code: '',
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

  const handleOpenEdit = (item: ApiTest) => {
    setSelectedItem(item);
    setFormData({
      name: item.name,
      code: item.code,
      status: item.status,
    });
    setDrawerMode('edit');
  };

  const handleOpenView = (item: ApiTest) => {
    setSelectedItem(item);
    setDrawerMode('view');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      await masterService.tests.create({
        name: formData.name.trim(),
        code: formData.code.trim().toUpperCase(),
        status: formData.status,
      });
      closeDrawer();
      fetchTests();
      toast.success('Test master record created successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create test record.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    setIsSubmitting(true);

    try {
      await masterService.tests.update(selectedItem.id, {
        name: formData.name.trim(),
        code: formData.code.trim().toUpperCase(),
        status: formData.status,
      });
      closeDrawer();
      fetchTests();
      toast.success('Test master record updated successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update test record.'));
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
      await masterService.tests.delete(deleteId);
      setShowDeleteModal(false);
      setDeleteId(null);
      fetchTests();
      toast.success('Test master record deleted successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete test record.'));
      setShowDeleteModal(false);
      setDeleteId(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const columns = useMemo<ColumnDef<ApiTest>[]>(() => [
    {
      id: 'test_id',
      header: 'ID',
      accessorKey: 'test_id',
      cell: ({ value }) => (
        <span className="font-semibold text-neutral-500">#{value}</span>
      ),
      enableSorting: true,
      enableHiding: false,
    },
    {
      id: 'name',
      header: 'Name',
      accessorKey: 'name',
      cell: ({ value }) => <span className="font-semibold text-gray-900">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'code',
      header: 'Code',
      accessorKey: 'code',
      cell: ({ value }) => <span className="text-gray-600 font-semibold font-mono uppercase">{value}</span>,
      enableSorting: true,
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
          {new Date(value).toISOString().split('T')[0]}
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
      ? 'Add Test'
      : drawerMode === 'edit'
        ? 'Edit Test'
        : 'Test Details';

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
          form="test-master-form"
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
        <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Name</label>
        <input
          type="text"
          required
          readOnly={isReadOnly}
          placeholder="Enter name"
          value={formData.name || ''}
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
          value={formData.code || ''}
          onChange={(e) => setFormData({ ...formData, code: e.target.value })}
          className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm uppercase font-mono disabled:bg-neutral-50"
        />
      </div>

      <div className="flex items-center justify-between pt-1">
        <span className="text-[13px] font-semibold text-[#344054]">Active</span>
        <button
          type="button"
          disabled={isReadOnly}
          onClick={() =>
            setFormData({
              ...formData,
              status: formData.status === 'Active' ? 'Inactive' : 'Active',
            })
          }
          className="disabled:cursor-not-allowed"
          aria-label="Toggle active status"
        >
          <div
            className={`relative w-13 h-7 rounded-full transition-colors duration-200 ease-in-out border ${
              formData.status === 'Active'
                ? 'bg-[#171717] border-[#171717]'
                : 'bg-neutral-200 border-neutral-300'
            }`}
          >
            <div
              className={`absolute top-0.75 left-0.75 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-in-out ${
                formData.status === 'Active' ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </div>
        </button>
      </div>

      {drawerMode === 'view' && selectedItem && (
        <div className="pt-2 space-y-3 border-t border-neutral-100 text-[14px]">
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Record status</span>
            <span className={`inline-flex items-center px-2 py-0.5 rounded text-[12.5px] font-bold ${selectedItem.status === 'Active' ? 'bg-emerald-50 text-[#047857]' : 'bg-neutral-100 text-neutral-500'}`}>
              {selectedItem.status}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Test ID</span>
            <span className="font-mono font-semibold text-neutral-800">#{selectedItem.test_id}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Created Date</span>
            <span className="text-neutral-700">{new Date(selectedItem.created_at).toLocaleString()}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Last Updated</span>
            <span className="text-neutral-700">{new Date(selectedItem.updated_at).toLocaleString()}</span>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="w-full flex flex-col relative">
      <DataTable
        data={tests}
        columns={columns}
        loading={isLoading}
        showColumnVisibility={false}
        searchPlaceholder="Search manual tests..."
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
              <span>Add Test</span>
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
        size="sm"
        showCloseButton={false}
        bodyClassName="pt-6"
        footer={drawerFooter}
      >
        {drawerMode === 'view' ? (
          renderFormFields()
        ) : (
          <form id="test-master-form" onSubmit={drawerMode === 'create' ? handleCreate : handleEditSave}>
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
        title="Delete Test Master"
        message="Are you sure you want to delete this record? This action cannot be undone."
        isSubmitting={isSubmitting}
      />
    </div>
  );
};

export default TestMasterPage;
