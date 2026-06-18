'use client';

import { usePathname } from 'next/navigation';
import React, { useCallback, useEffect, useMemo, useState } from 'react';

import { toast } from 'sonner';
import { Pencil, Trash2, UserX } from 'lucide-react';

import { DataTable } from '@/components/ui/DataTable';
import { getApiErrorMessage } from '@/lib/apiResponse';
import { RowActions } from '@/components/ui/RowActions';
import { toastLoadApiError } from '@/utils/apiErrorToast';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { SideDrawer, RequiredStar } from '@/components/ui/SideDrawer';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';

import { PERMISSIONS } from '@/constants/permissions';
import { PermissionGate } from '@/components/PermissionGate';

import { DrawerMode } from '@/enum/common.enum';
import type { ColumnDef } from '@/types/ui.interfaces';
import type { ApiTest, TestFormState, TestMasterStatus } from '@/types/test.interface';

import { masterService } from '@/features/masters/api/masters.api';

const emptyForm = (): TestFormState => ({
  name: '',
  code: '',
  status: 'Active',
});

function formatCreatedDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function testToForm(item: ApiTest): TestFormState {
  return {
    name: item.name,
    code: item.code,
    status: item.status,
  };
}

const TestMasterPage: React.FC = () => {
  const pathname = usePathname();
  const [tests, setTests] = useState<ApiTest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [drawerMode, setDrawerMode] = useState<DrawerMode | null>(null);
  const [selectedItem, setSelectedItem] = useState<ApiTest | null>(null);
  const [formData, setFormData] = useState<TestFormState>(emptyForm);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ApiTest | null>(null);

  const [showInactiveModal, setShowInactiveModal] = useState(false);
  const [inactiveTarget, setInactiveTarget] = useState<ApiTest | null>(null);

  const fetchTests = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await masterService.tests.getAll({ nonPaginated: true });
      setTests(result.data);
    } catch (err) {
      toastLoadApiError(err, 'Failed to retrieve test masters.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { void fetchTests(); }, [fetchTests]);
  useEffect(() => { setDrawerMode(null); setSelectedItem(null); setFormData(emptyForm()); }, [pathname]);

  const closeDrawer = () => { setDrawerMode(null); setSelectedItem(null); setFormData(emptyForm()); };
  const openCreate = () => { setSelectedItem(null); setFormData(emptyForm()); setDrawerMode(DrawerMode.CREATE); };
  const openEdit = (item: ApiTest) => { setSelectedItem(item); setFormData(testToForm(item)); setDrawerMode(DrawerMode.EDIT); };
  const openView = (item: ApiTest) => { setSelectedItem(item); setFormData(testToForm(item)); setDrawerMode(DrawerMode.VIEW); };

  const validateForm = (): boolean => {
    if (!formData.name.trim()) { toast.error('Name is required.'); return false; }
    if (!formData.code.trim()) { toast.error('Code is required.'); return false; }
    return true;
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    setIsSubmitting(true);
    try {
      await masterService.tests.create({
        name: formData.name.trim(),
        code: formData.code.trim(),
        status: formData.status,
      });
      closeDrawer();
      await fetchTests();
      toast.success('Test master created successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create test master.'));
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
      await masterService.tests.update(selectedItem.id, {
        name: formData.name.trim(),
        code: formData.code.trim(),
        status: formData.status,
      });
      closeDrawer();
      await fetchTests();
      toast.success('Test master updated successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update test master.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const openDeleteModal = (item: ApiTest) => { setDeleteTarget(item); setShowDeleteModal(true); };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsSubmitting(true);
    try {
      await masterService.tests.delete(deleteTarget.id);
      setShowDeleteModal(false);
      setDeleteTarget(null);
      await fetchTests();
      toast.success('Test master deleted successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete test master.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const openInactiveModal = (item: ApiTest) => {
    if (item.status !== 'Active') {
      toast.info('Only active tests can be suspended from this action.');
      return;
    }
    setInactiveTarget(item);
    setShowInactiveModal(true);
  };

  const confirmInactive = async () => {
    if (!inactiveTarget) return;
    setIsSubmitting(true);
    try {
      await masterService.tests.update(inactiveTarget.id, { status: 'Inactive' });
      setShowInactiveModal(false);
      setInactiveTarget(null);
      await fetchTests();
      toast.success('Test set to inactive successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update test status.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const drawerTitle = drawerMode === DrawerMode.CREATE ? 'Add Test' : drawerMode === DrawerMode.EDIT ? 'Edit Test' : 'Test Details';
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
        form="test-master-form"
        disabled={isSubmitting}
        className="px-6 py-2 bg-[#1f2937] hover:bg-[#111827] text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer disabled:opacity-60"
      >
        {isSubmitting ? 'Saving...' : 'Save'}
      </button>
    </div>
  );

  const columns = useMemo<ColumnDef<ApiTest>[]>(
    () => [
      {
        id: 'name',
        header: 'Name',
        accessorKey: 'name',
        cell: ({ value }) => <span className="font-semibold text-gray-900">{String(value)}</span>,
        enableSorting: true,
      },
      {
        id: 'code',
        header: 'Code',
        accessorKey: 'code',
        cell: ({ value }) => <span className="text-gray-900 font-bold text-[13px]">{String(value)}</span>,
        enableSorting: true,
      },
      {
        id: 'status',
        header: 'Status',
        accessorKey: 'status',
        cell: ({ value }) => {
          const status = value as TestMasterStatus;
          const isActive = status === 'Active';
          return (
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] font-semibold ${
                isActive ? 'bg-green-100 text-green-700' : 'bg-neutral-100 text-neutral-500'
              }`}
            >
              {status}
            </span>
          );
        },
        enableSorting: true,
      },
      {
        id: 'created_at',
        header: 'Created',
        accessorKey: 'created_at',
        cell: ({ value }) => (
          <span className="text-gray-900 text-[13.5px]">{formatCreatedDate(String(value))}</span>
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
    [],
  );

  const renderFormFields = () => (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
            Name <RequiredStar />
          </label>
          <input
            type="text"
            required
            readOnly={isReadOnly}
            placeholder="Enter"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm"
          />
        </div>
        <div>
          <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
            Code <RequiredStar />
          </label>
          <input
            type="text"
            required
            readOnly={isReadOnly}
            placeholder="Enter"
            value={formData.code}
            onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
            className="w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm"
          />
        </div>
      </div>

      <ToggleSwitch
        checked={formData.status === 'Active'}
        onChange={(val) => setFormData({ ...formData, status: val ? 'Active' : 'Inactive' })}
        disabled={isReadOnly}
      />

      {drawerMode === DrawerMode.VIEW && selectedItem && (
        <div className="pt-2 space-y-3 border-t border-neutral-100 text-[14px]">
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Test ID</span>
            <span className="font-mono font-semibold text-neutral-800">#{selectedItem.test_id}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">Created</span>
            <span className="text-neutral-700">{formatCreatedDate(selectedItem.created_at)}</span>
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
        searchPlaceholder="Search by"
        animatedSearchHints={['Name', 'Code', 'Status']}
        defaultPageSize={10}
        onRowClick={openView}
        rightElement={
          <PermissionGate permission={PERMISSIONS.MASTERS_CREATE}>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#101828] hover:bg-neutral-800 text-white font-semibold text-[13.5px] rounded-xl transition-all cursor-pointer shadow-sm disabled:opacity-60 whitespace-nowrap shrink-0"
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
        onOpenChange={(open) => { if (!open) closeDrawer(); }}
        title={drawerTitle}
        size="sm"
        showCloseButton={false}
        bodyClassName="pt-6"
        footer={drawerFooter}
      >
        {drawerMode === DrawerMode.VIEW ? (
          renderFormFields()
        ) : (
          <form id="test-master-form" onSubmit={drawerMode === DrawerMode.CREATE ? handleCreate : handleEditSave}>
            {renderFormFields()}
          </form>
        )}
      </SideDrawer>

      <ConfirmationModal
        variant="danger"
        isOpen={showDeleteModal}
        onClose={() => { setShowDeleteModal(false); setDeleteTarget(null); }}
        onConfirm={confirmDelete}
        title="Delete Test"
        message="Are you sure you want to delete this Test? This action cannot be undone."
        isSubmitting={isSubmitting}
      />

      <ConfirmationModal
        variant="warning"
        isOpen={showInactiveModal}
        onClose={() => { setShowInactiveModal(false); setInactiveTarget(null); }}
        onConfirm={confirmInactive}
        title="Inactive Test"
        message="Do you want to set this Test to Inactive?"
        confirmText="Yes, Inactive"
        isSubmitting={isSubmitting}
      />
    </div>
  );
};

export default TestMasterPage;
