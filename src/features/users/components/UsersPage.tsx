"use client";

import { toast } from 'sonner';
import {
  Pencil,
  Trash2,
  UserX,
  LogIn,
  ShieldCheck,
  Building2,
  User,
} from 'lucide-react';
import { useState, useEffect, useMemo, useRef } from 'react';

import { ROUTES } from '@/constants/routes';
import { usePathname } from 'next/navigation';

import { useUsers } from '../hooks/useUsers';
import { useRoles } from '../hooks/useRoles';
import { usePermissions } from '@/hooks/usePermissions';
import { shouldShowApiErrorToast, getApiErrorMessage } from '@/lib/apiResponse';
import { masterService } from '@/features/masters/api/masters.api';
import { userService } from '@/features/users/api/users.api';
import { getAccessModulesForPermissions, PermissionsGrid } from './PermissionsGrid';

import { userFormFromListItem } from '../mappers';

import { DataTable } from '@/components/ui/DataTable';
import { RowActions } from '@/components/ui/RowActions';
import { StatusBadge } from '@/components/ui/StatusBadge';
// import { FilterDropdown } from '@/components/ui/FilterDropdown';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { SideDrawer, RequiredStar } from '@/components/ui/SideDrawer';
import { CreateButton } from '@/components/ui/CreateButton';
import { useAuth } from '@/features/auth/components/AuthProvider';
import { authService } from '@/features/auth/api/auth.api';
import {
  IMPERSONATION_READY_MESSAGE,
  IMPERSONATION_TOKENS_MESSAGE,
} from '@/features/auth/components/ImpersonateSessionPage';
import { AccessScopeSelector, type RoleScopeValue } from './AccessScopeSelector';
import { createFullRoleAccessMatrix } from '@/constants/roleAccessMatrix';
import {
  AuditLogToolbarButton,
  EntityAuditLogView,
  useEntityAuditLogToggle,
} from '@/features/audit-logs/hooks/useEntityAuditLogToggle';

import { UserFormFieldKey } from '@/enum/users.enum';
import type { ColumnDef } from '@/types/ui.interfaces';
import { emptyUserForm, emptyRoleForm } from '../types';
import type { UserFormData, UserListItem, RoleListItem, RoleFormData } from '../types';

import { cn } from '@/utils/cn';
import { formatRoleName } from '@/utils/format';


type UserFieldErrors = Partial<Record<UserFormFieldKey, boolean>>;

function userFieldInputClass(hasError: boolean, extra?: string) {
  return cn(
    'w-full px-3.5 py-2.5 border rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 shadow-sm transition-all',
    hasError
      ? 'border-red-500 ring-1 ring-red-500 focus:border-red-500'
      : 'border-[#d0d5dd] focus:border-neutral-400',
    extra,
  );
}

function CustomMultiSelect({ label, options, values, onChange, error }: {
  label: string;
  options: { label: string, value: string }[];
  values: string[];
  onChange: (vals: string[]) => void;
  error?: boolean;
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

  const selected = options.filter((o) => values.includes(o.value));
  const toggle = (val: string) =>
    onChange(values.includes(val) ? values.filter((v) => v !== val) : [...values, val]);

  return (
    <div className="relative w-full text-left" ref={ref}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'flex items-center justify-between w-full bg-white border text-[#101828] text-sm font-normal rounded-lg px-3.5 py-2.5 hover:bg-neutral-50 transition-all shadow-sm cursor-pointer',
          error ? 'border-red-500 ring-1 ring-red-500' : 'border-slate-200',
        )}
      >
        <span className={cn('truncate', selected.length === 0 && 'font-normal text-slate-400')}>
          {selected.length === 0 ? label : selected.map((s) => s.label).join(', ')}
        </span>
        <svg className="w-4.5 h-4.5 ml-2 text-gray-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute left-0 mt-1.5 w-full bg-white border border-neutral-200 rounded-lg shadow-lg py-1.5 z-50 animate-fadeInMenu text-left max-h-60 overflow-y-auto">
          {options.length === 0 && (
            <div className="px-4 py-2.5 text-sm text-slate-400 italic">No lines available</div>
          )}
          {options.map((opt) => {
            const isSelected = values.includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => toggle(opt.value)}
                className={cn(
                  'flex items-center gap-2.5 w-full px-4 py-2.5 text-sm font-normal cursor-pointer transition-colors text-left',
                  isSelected ? 'bg-neutral-100 text-[#101828]' : 'text-[#344054] hover:bg-neutral-50',
                )}
              >
                <span className={cn('w-4 h-4 rounded border flex items-center justify-center shrink-0', isSelected ? 'bg-neutral-800 border-neutral-800' : 'border-slate-300')}>
                  {isSelected && (
                    <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" strokeWidth="3.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </span>
                <span className="truncate">{opt.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CustomSelect({ label, options, value, onChange, error }: {
  label: string;
  options: { label: string, value: string }[];
  value: string;
  onChange: (val: string) => void;
  error?: boolean;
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
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'flex items-center justify-between w-full bg-white border text-[#101828] text-sm font-normal rounded-lg px-3.5 py-2.5 hover:bg-neutral-50 transition-all shadow-sm cursor-pointer',
          error ? 'border-red-500 ring-1 ring-red-500' : 'border-slate-200',
        )}
      >
        <span className={cn('truncate', !selectedOption && 'font-normal text-slate-400')}>
          {selectedOption ? selectedOption.label : label}
        </span>
        <svg className="w-4.5 h-4.5 ml-2 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute left-0 mt-1.5 w-full bg-white border border-neutral-200 rounded-lg shadow-lg py-1.5 z-50 animate-fadeInMenu text-left max-h-60 overflow-y-auto">
          {options.map(opt => {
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
                  "flex items-center justify-between w-full px-4 py-2.5 text-sm font-normal cursor-pointer transition-colors text-left first:rounded-t-lg last:rounded-b-lg",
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
          })}
        </div>
      )}
    </div>
  );
}

const UsersPage: React.FC = () => {
  const {
    canCreateUsers,
    canEditUsers,
    canDeleteUsers,
    canImpersonateUsers,
    canManageRoles,
    canDeleteRoles,
  } = usePermissions();
  const usersHook = useUsers();
  const rolesHook = useRoles();
  const { user } = useAuth();
  const pathname = usePathname() || '';
  const { showLogs, openLogs, closeLogs } = useEntityAuditLogToggle();

  const activeTab = pathname === ROUTES.USERS_ROLES ? 'roles' : 'users';

  const userColumns: ColumnDef<UserListItem>[] = [
    {
      id: 'name',
      header: 'Name',
      accessorKey: 'name',
      cell: ({ value }) => (
        <span className="font-bold text-[#101828]">{value}</span>
      ),
      enableSorting: true,
      enableHiding: false,
    }, {
      id: 'email',
      header: 'Email',
      accessorKey: 'email',
      cell: ({ value }) => (
        <span className="font-bold text-[#101828]">{value}</span>
      ),
      enableSorting: true,
      enableHiding: false,
    },
    {
      id: 'role',
      header: 'Role',
      accessorKey: 'role',
      cell: ({ value }) => <span className="text-[#475467] font-normal">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'center',
      header: 'Center',
      accessorKey: 'center',
      cell: ({ value }) => <span className="text-[#475467] font-normal">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'line',
      header: 'Line',
      accessorKey: 'line',
      cell: ({ row }) => {
        const names = row.lineNames ?? [];
        if (names.length === 0) return <span className="text-[#475467] font-normal">—</span>;
        const extra = names.length - 2;
        return (
          <span className="text-[#475467] font-normal">
            {names.slice(0, 2).join(', ')}
            {extra > 0 ? <span className="text-[#98a2b3]"> +{extra}</span> : null}
          </span>
        );
      },
      enableSorting: true,
    },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      cell: ({ value }) => <StatusBadge status={String(value)} />,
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
            ...(canEditUsers
              ? [
                {
                  id: 'edit',
                  label: 'Edit User',
                  icon: <Pencil className="w-4 h-4 text-slate-500" />,
                  onClick: () => handleOpenEdit(row),
                },
              ]
              : []),
            ...(isGlobalActor && canImpersonateUsers && row.roleAccessScope === 'centre' && row.roleIsCenterAdmin
              ? [
                {
                  id: 'login-as',
                  label: 'Login as',
                  icon: <LogIn className="w-4 h-4 text-slate-500" />,
                  onClick: () => void handleImpersonate(row),
                },
              ]
              : []),
            {
              id: 'suspend',
              label: 'Suspend User',
              icon: <UserX className="w-4 h-4 text-slate-500" />,
              onClick: () => handleSuspend(row),
            },
            ...(canDeleteUsers
              ? [
                {
                  id: 'delete',
                  label: 'Delete',
                  icon: <Trash2 className="w-4 h-4 text-rose-500" />,
                  onClick: () => handleDelete(row.id),
                  variant: 'danger' as const,
                },
              ]
              : [])
          ]}
        />
      )
    }
  ];

  const [roleToView, setRoleToView] = useState<RoleListItem | null>(null);
  const [showViewRoleDrawer, setShowViewRoleDrawer] = useState(false);

  const roleColumns = useMemo<ColumnDef<RoleListItem>[]>(() => [
    {
      id: 'name',
      header: 'Role',
      accessorKey: 'name',
      cell: ({ value }) => (
        <span className="font-bold text-[#101828]">{formatRoleName(value)}</span>
      ),
      enableSorting: true,
      enableHiding: false,
    },
    {
      id: 'scope',
      header: 'Role Type',
      cell: ({ row: role }) => {
        // Icons follow the scope each tier actually has: a globe for the one
        // role that spans every centre, a building for the admin of a single
        // centre, and a person for an ordinary user within it.
        if (role.accessScope === 'global') {
          return (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-[12px] font-semibold bg-violet-50 text-violet-700 border border-violet-200">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden />
              Super Admin
            </span>
          );
        }
        return role.isCenterAdmin ? (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-[12px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <Building2 className="w-3.5 h-3.5" aria-hidden />
            Centre Admin
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-[12px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            <User className="w-3.5 h-3.5" aria-hidden />
            Centre User
          </span>
        );
      },
    },
    {
      id: 'centre',
      header: 'Centre',
      cell: ({ row: role }) => {
        if (role.centres.length === 0) {
          return <span className="text-[12px] font-medium text-slate-400">Global</span>;
        }
        const visible = role.centres.slice(0, 2);
        const remaining = role.centres.length - visible.length;
        return (
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[13px] text-slate-700">
              {visible.map((c) => c.name).join(', ')}
            </span>
            {remaining > 0 && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[11px] font-semibold bg-neutral-100 text-neutral-700 border border-neutral-200/80">
                +{remaining}
              </span>
            )}
          </div>
        );
      },
    },
    {
      id: 'access',
      header: 'Access',
      cell: ({ row: role }) => {
        const modules = getAccessModulesForPermissions(role.permissions || []);
        const visibleModules = modules.slice(0, 5);
        const remainingCount = modules.length - 5;
        return (
          <div className="flex flex-wrap gap-1.5 items-center w-full">
            {visibleModules.map((m) => (
              <span key={m} className="inline-flex items-center px-2 py-0.5 rounded-lg text-[12px] font-semibold bg-neutral-100 text-neutral-800 border border-neutral-200/80">
                {m}
              </span>
            ))}
            {remainingCount > 0 && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[12px] font-semibold bg-neutral-100 text-neutral-800 border border-neutral-200/80">
                +{remainingCount}
              </span>
            )}
            {modules.length === 0 && (
              <span className="text-slate-400 font-normal italic text-[13px]">No access modules</span>
            )}
          </div>
        );
      },
    },
    {
      id: 'status',
      header: 'Status',
      cell: () => <StatusBadge status="Active" />,
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      enableHiding: false,
      cell: ({ row: role }) => (
        <RowActions
          actions={[
            ...(canManageRoles
              ? [
                {
                  id: 'edit',
                  label: 'Edit Role',
                  icon: <Pencil className="w-4 h-4 text-slate-500" />,
                  onClick: () => {
                    setRoleToEdit(role);
                    setRoleFormData({
                      role_name: role.name,
                      access_scope: role.accessScope,
                      is_center_admin: role.isCenterAdmin,
                      center_ids: role.centres.map((c) => c.id),
                      // Super Admin is always full access (locked grid).
                      access:
                        role.accessScope === 'global'
                          ? createFullRoleAccessMatrix()
                          : role.access,
                    });
                    setFormError(null);
                    setShowEditRoleModal(true);
                  },
                },
              ]
              : []),
            ...(canDeleteRoles
              ? [
                {
                  id: 'delete',
                  label: 'Delete',
                  icon: <Trash2 className="w-4 h-4 text-rose-500" />,
                  onClick: () => {
                    setRoleToDelete(role.id);
                    setShowDeleteRoleModal(true);
                  },
                  variant: 'danger' as const,
                },
              ]
              : [])
          ]}
        />
      )
    }
  ], [canManageRoles, canDeleteRoles]);

  const [showNewModal, setShowNewModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showSuspendModal, setShowSuspendModal] = useState(false);
  const [userToSuspend, setUserToSuspend] = useState<UserListItem | null>(null);
  const [showNewRoleModal, setShowNewRoleModal] = useState(false);
  const [showEditRoleModal, setShowEditRoleModal] = useState(false);
  const [showDeleteRoleModal, setShowDeleteRoleModal] = useState(false);
  const [userToDelete, setUserToDelete] = useState<string | null>(null);
  const [roleToEdit, setRoleToEdit] = useState<RoleListItem | null>(null);
  const [roleToDelete, setRoleToDelete] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<UserListItem | null>(null);
  const [sortAsc] = useState<boolean | null>(true);
  /*
  const [activeFilters, setActiveFilters] = useState<Record<string, string[]>>({
    email: [],
    status: [],
    role: [],
    center: [],
  });
  */

  const [formData, setFormData] = useState<UserFormData>(emptyUserForm());
  const [roleFormData, setRoleFormData] = useState<RoleFormData>(emptyRoleForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<UserFieldErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [centreOptions, setCentreOptions] = useState<{ id: string; name: string }[]>([]);
  const [lineOptions, setLineOptions] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    const fetchCentres = async () => {
      try {
        const centresRes = await masterService.centres.getAll({ nonPaginated: true });
        setCentreOptions(
          centresRes.data
            .filter((c) => c.status === 'Active')
            .map((c) => ({ id: c.id, name: c.centre_name })),
        );
      } catch (err) {
        console.error('Failed to load centre options:', err);
      }
    };
    void fetchCentres();
  }, []);

  useEffect(() => {
    const fetchLinesForCentre = async () => {
      if (!formData.center) {
        setLineOptions([]);
        return;
      }
      try {
        const linesRes = await masterService.lines.getAll({
          nonPaginated: true,
          centre_id: formData.center,
        });
        setLineOptions(
          linesRes.data
            .filter((l) => l.status === 'Active')
            .map((l) => ({ id: l.id, name: l.name })),
        );
      } catch (err) {
        console.error('Failed to load line options:', err);
        setLineOptions([]);
      }
    };
    void fetchLinesForCentre();
  }, [formData.center]);


  const clearUserFieldError = (field: UserFormFieldKey | `${UserFormFieldKey}`) => {
    const key = field as UserFormFieldKey;
    setFieldErrors((prev) => (prev[key] ? { ...prev, [key]: false } : prev));
  };

  const handleOpenAdd = () => {
    setFormData(emptyUserForm());
    setFormError(null);
    setFieldErrors({});
    setShowPassword(false);
    setShowConfirmPassword(false);
    setShowNewModal(true);
  };

  const handleOpenEdit = (user: UserListItem) => {
    setSelectedUser(user);
    setFormData(userFormFromListItem(user));
    setFormError(null);
    setFieldErrors({});
    setShowEditModal(true);
  };

  const handleOpenView = (user: UserListItem) => {
    setSelectedUser(user);
    setShowViewModal(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    if (formData.password.length < 8) {
      setFieldErrors({ password: true, confirmPassword: true });
      setFormError('Password must be at least 8 characters');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setFieldErrors({ password: true, confirmPassword: true });
      setFormError('Passwords do not match');
      return;
    }
    const selectedRole = rolesHook.roles.find((r) => r.name === formData.role);
    if (!selectedRole?.id) {
      setFieldErrors({ role: true });
      setFormError('Please select a valid role');
      return;
    }
    const lineNeeded = selectedRole.accessScope === 'centre' && !selectedRole.isCenterAdmin;
    if (!formData.center) {
      setFieldErrors({ center: true });
      setFormError('Please select a centre');
      return;
    }
    if (lineNeeded && formData.lineIds.length === 0) {
      setFieldErrors({ line: true });
      setFormError('Please select at least one line');
      return;
    }

    const ok = await usersHook.createUser(formData, selectedRole.id);
    if (ok) setShowNewModal(false);
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setFormError(null);
    setFieldErrors({});

    const selectedRole = rolesHook.roles.find((r) => r.name === formData.role);
    const roleId = selectedRole?.id;
    const lineNeeded = selectedRole?.accessScope === 'centre' && !selectedRole.isCenterAdmin;
    if (!formData.center) {
      setFieldErrors({ center: true });
      setFormError('Please select a centre');
      return;
    }
    if (lineNeeded && formData.lineIds.length === 0) {
      setFieldErrors({ line: true });
      setFormError('Please select at least one line');
      return;
    }

    const ok = await usersHook.updateUser(selectedUser.id, formData, roleId);
    if (ok) {
      setShowEditModal(false);
      setSelectedUser(null);
    }
  };

  const handleDelete = (id: string) => {
    setUserToDelete(id);
    setShowDeleteModal(true);
  };

  const handleImpersonate = async (targetUser: UserListItem) => {
    // window.open must be called synchronously (before any await) or browsers
    // treat it as not user-initiated and block it as a popup.
    const newTab = window.open(ROUTES.IMPERSONATE_SESSION, '_blank');
    if (!newTab) {
      toast.error('Please allow pop-ups for this site to use "Login as".');
      return;
    }

    try {
      const data = await authService.impersonate(targetUser.id);

      await new Promise<void>((resolve, reject) => {
        const onMessage = (event: MessageEvent) => {
          if (event.origin !== window.location.origin || event.source !== newTab) {
            return;
          }
          if (event.data?.type !== IMPERSONATION_READY_MESSAGE) {
            return;
          }
          window.removeEventListener('message', onMessage);
          window.clearTimeout(timeout);
          newTab.postMessage({ type: IMPERSONATION_TOKENS_MESSAGE, data }, window.location.origin);
          resolve();
        };
        const timeout = window.setTimeout(() => {
          window.removeEventListener('message', onMessage);
          reject(new Error('Timed out waiting for the new tab to open.'));
        }, 10000);
        window.addEventListener('message', onMessage);
      });
    } catch (err) {
      newTab.close();
      toast.error(getApiErrorMessage(err, 'Failed to log in as this user.'));
    }
  };

  const handleSuspend = (user: UserListItem) => {
    if ((user.status as string) === 'Suspended') {
      toast.info('This user is already suspended.');
      return;
    }
    setUserToSuspend(user);
    setShowSuspendModal(true);
  };

  const confirmSuspend = async () => {
    if (!userToSuspend) return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await userService.update(userToSuspend.id, { status: 'Suspended' } as any);
      setShowSuspendModal(false);
      setUserToSuspend(null);
      void usersHook.refetch();
      toast.success('User suspended successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to suspend user.'));
    }
  };

  const confirmDelete = async () => {
    if (userToDelete) {
      const ok = await usersHook.deleteUser(userToDelete);
      if (ok) {
        setShowDeleteModal(false);
        setUserToDelete(null);
      }
    }
  };

  const sortedUsers = [...usersHook.users].sort((a, b) => {
    if (sortAsc === null) return 0;
    const nameA = a.name.toLowerCase();
    const nameB = b.name.toLowerCase();
    if (nameA < nameB) return sortAsc ? -1 : 1;
    if (nameA > nameB) return sortAsc ? 1 : -1;
    return 0;
  });

  const filteredUsers = sortedUsers;

  const handleOpenNewRole = () => {
    setRoleFormData(emptyRoleForm());
    setFormError(null);
    setShowNewRoleModal(true);
  };

  // View a role's details by clicking its row (matches every other module —
  // the Actions column holds only mutating actions, no eye icon).
  const handleOpenRoleView = (role: RoleListItem) => {
    setRoleToView(role);
    setShowViewRoleDrawer(true);
  };

  // Picking a Role Type pre-fills permissions:
  // Super Admin → full access (locked, edited below via disabled grid),
  // Centre Admin → full access (editable), Centre User → left untouched.
  const handleRoleTypeChange = (next: RoleScopeValue) => {
    setRoleFormData((prev) => {
      const grantAll =
        next.access_scope === 'global' ||
        (next.access_scope === 'centre' && next.is_center_admin);
      return {
        ...prev,
        ...next,
        access: grantAll ? createFullRoleAccessMatrix() : prev.access,
      };
    });
  };

  // Super Admin always has full access by design — the matrix is locked.
  const isSuperAdminRole = roleFormData.access_scope === 'global';

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!roleFormData.role_name.trim()) {
      setFormError('Role name is required');
      return;
    }
    // A Super Admin creating a centre-scoped role must pick the owning centre.
    if (isGlobalActor && roleFormData.access_scope === 'centre' && roleFormData.center_ids.length === 0) {
      setFormError('Please select at least one centre for this role');
      return;
    }
    const ok = await rolesHook.createRole(roleFormData);
    if (ok) setShowNewRoleModal(false);
  };

  const handleEditRoleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleToEdit) return;
    setFormError(null);
    // A Super Admin editing a centre-scoped role must pick the owning centre.
    if (isGlobalActor && roleFormData.access_scope === 'centre' && roleFormData.center_ids.length === 0) {
      setFormError('Please select at least one centre for this role');
      return;
    }
    const ok = await rolesHook.updateRole(
      roleToEdit.id,
      roleFormData,
    );
    if (ok) {
      setShowEditRoleModal(false);
      setRoleToEdit(null);
    }
  };

  const confirmDeleteRole = async () => {
    if (roleToDelete) {
      const ok = await rolesHook.deleteRole(roleToDelete);
      if (ok) {
        setShowDeleteRoleModal(false);
        setRoleToDelete(null);
      }
    }
  };

  const displayError = formError || usersHook.error || rolesHook.error;
  const isLoading = activeTab === 'users' ? usersHook.isLoading : rolesHook.isLoading;
  const isSubmitting = usersHook.isSubmitting || rolesHook.isSubmitting;

  // Centre/line requirements by selected role type:
  //  Super Admin (global)      → centre required, line optional
  //  Centre Admin (centre+adm) → centre required, line optional
  //  Centre User  (centre)     → centre required, line required
  const selectedRoleMeta = rolesHook.roles.find((r) => r.name === formData.role);
  const centreRequired = true;
  const lineRequired =
    selectedRoleMeta?.accessScope === 'centre' && !selectedRoleMeta.isCenterAdmin;

  // A centre-scoped actor (Centre Admin) cannot assign Super Admin (global) roles.
  const isGlobalActor = user?.access_scope === 'global';
  const assignableRoleOptions = isGlobalActor
    ? rolesHook.roleOptions
    : rolesHook.roles.filter((r) => r.accessScope !== 'global').map((r) => r.name);

  useEffect(() => {
    if (shouldShowApiErrorToast(displayError)) {
      toast.error(displayError);
    }
  }, [displayError]);

  const tabSwitcher = null;

  const primaryActionButton = (
    <div className="flex items-center gap-2">
      <AuditLogToolbarButton onClick={openLogs} />
      {activeTab === 'users'
        ? canCreateUsers && (
            <CreateButton label="Create User" onClick={handleOpenAdd} disabled={isSubmitting} />
          )
        : canManageRoles && (
            <CreateButton label="Create Role" onClick={handleOpenNewRole} disabled={isSubmitting} />
          )}
    </div>
  );


  return (
    <div className="w-full flex flex-col pt-0 pb-8">
      {/* Title Header Row */}


      {showLogs ? (
        <EntityAuditLogView
          entityType={activeTab === 'users' ? 'User' : 'Role'}
          onBack={closeLogs}
        />
      ) : activeTab === 'users' ? (
        <DataTable
          data={filteredUsers}
          columns={userColumns}
          loading={isLoading}
          searchPlaceholder="Search by"
          animatedSearchHints={['Name', 'Email', 'Role', 'Center', 'Line', 'Status']}
          rightElement={primaryActionButton}
          showColumnVisibility={false}
          onRowClick={handleOpenView}
          /* filterElement={
            <FilterDropdown
              align="right"
              fields={[
                {
                  id: 'email',
                  label: 'Email',
                  type: 'select',
                  selectType: 'single',
                  options: usersHook.users.map(u => ({ label: u.email, value: u.email })),
                  value: activeFilters.email
                },
                {
                  id: 'status',
                  label: 'Status',
                  type: 'select',
                  selectType: 'single',
                  options: [
                    { label: 'Active', value: 'Active' },
                    { label: 'Inactive', value: 'Inactive' }
                  ],
                  value: activeFilters.status
                },
                {
                  id: 'role',
                  label: 'Role',
                  type: 'select',
                  selectType: 'multiple',
                  options: rolesHook.roles.map(r => ({ label: r.name, value: r.name })),
                  value: activeFilters.role
                },
                {
                  id: 'center',
                  label: 'Center',
                  type: 'select',
                  selectType: 'single',
                  options: centreOptions.map(c => ({ label: c.name, value: c.name })),
                  value: activeFilters.center
                }
              ]}
              onChange={(updated) => setActiveFilters(updated)}
            />
          } */
        />
      ) : (
        <DataTable
          data={rolesHook.roles}
          columns={roleColumns}
          loading={isLoading}
          searchPlaceholder="Search by"
          animatedSearchHints={['Role Name', 'Access']}
          rightElement={primaryActionButton}
          leftElement={tabSwitcher}
          onRowClick={handleOpenRoleView}
          defaultPageSize={50}
          showColumnVisibility={false}
        />
      )}

      {/* New User Modal */}

      <SideDrawer
        open={showNewModal}
        onOpenChange={(open) => {
          setShowNewModal(open);
          if (!open) {
            setFormData(emptyUserForm());
            setFormError(null);
            setFieldErrors({});
            setShowPassword(false);
            setShowConfirmPassword(false);
          }
        }}
        title="Create New User"
        size="sm"
        showCloseButton={false}
        bodyClassName="pt-6"
        footer={
          <div className="flex items-center justify-end gap-3 w-full">
            <button
              type="button"
              onClick={() => setShowNewModal(false)}
              className="px-6 py-2 border border-red-500 text-red-500 hover:bg-red-50 font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="new-user-form"
              disabled={isSubmitting}
              className="px-6 py-2 bg-[#1f2937] hover:bg-[#111827] text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? 'Saving...' : 'Confirm'}
            </button>
          </div>
        }
      >
        <form
          key={showNewModal ? 'new-user-form-open' : 'new-user-form-closed'}
          onSubmit={handleCreate}
          className="space-y-4"
          id="new-user-form"
          autoComplete="off"
        >
          <input
            type="text"
            name="fake-username"
            autoComplete="username"
            tabIndex={-1}
            aria-hidden
            className="pointer-events-none absolute h-0 w-0 opacity-0"
          />
          <input
            type="password"
            name="fake-password"
            autoComplete="current-password"
            tabIndex={-1}
            aria-hidden
            className="pointer-events-none absolute h-0 w-0 opacity-0"
          />

          <div>
            <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Name <RequiredStar /></label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Enter"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-[14px] focus:outline-none focus:border-slate-400 placeholder:text-slate-400 text-slate-800"
            />
          </div>
          <div>
            <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">User Code <RequiredStar /></label>
            <input
              type="text"
              required
              value={formData.user_code}
              onChange={(e) => setFormData({ ...formData, user_code: e.target.value })}
              placeholder="e.g. IV-01"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-[14px] focus:outline-none focus:border-slate-400 placeholder:text-slate-400 text-slate-800"
            />
          </div>
          <div>
            <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Email <RequiredStar /></label>
            <input
              type="email"
              name="ivis-new-user-email"
              required
              autoComplete="off"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="user@ivis.gov.om"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-[14px] focus:outline-none focus:border-slate-400 placeholder:text-slate-400 text-slate-800"
            />
          </div>
          <div>
            <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Password <RequiredStar /></label>
            <div className="relative flex items-center">
              <input
                id="create-user-password"
                name="ivis-new-user-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={formData.password}
                onChange={(e) => {
                  setFormData({ ...formData, password: e.target.value });
                  clearUserFieldError('password');
                }}
                placeholder="Min 8 characters"
                className={userFieldInputClass(!!fieldErrors.password, 'pl-3 pr-10 placeholder:text-slate-400')}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 text-slate-400 hover:text-slate-600 transition-colors p-0.5 cursor-pointer"
              >
                {showPassword ? (
                  <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                  </svg>
                ) : (
                  <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                )}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Confirm Password <RequiredStar /></label>
            <div className="relative flex items-center">
              <input
                id="create-user-confirm-password"
                name="ivis-new-user-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={formData.confirmPassword}
                onChange={(e) => {
                  setFormData({ ...formData, confirmPassword: e.target.value });
                  clearUserFieldError('confirmPassword');
                }}
                className={userFieldInputClass(!!fieldErrors.confirmPassword, 'pl-3 pr-10')}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 text-slate-400 hover:text-slate-600 transition-colors p-0.5 cursor-pointer"
              >
                {showConfirmPassword ? (
                  <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                  </svg>
                ) : (
                  <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Role <RequiredStar /></label>
            {assignableRoleOptions.length > 0 ? (
              <CustomSelect
                label="Select role"
                value={formData.role}
                error={!!fieldErrors.role}
                onChange={(val) => {
                  setFormData({ ...formData, role: val });
                  clearUserFieldError('role');
                }}
                options={assignableRoleOptions.map((r: string) => ({ label: r, value: r }))}
              />
            ) : (
              <input
                type="text"
                required
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                placeholder="e.g. admin"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-[14px] focus:outline-none focus:border-slate-400 text-slate-800"
              />
            )}
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
              Centre{' '}
              {centreRequired ? (
                <RequiredStar />
              ) : (
                <span className="text-[12px] font-normal text-slate-400">(optional)</span>
              )}
            </label>
            <CustomSelect
              label="Select centre"
              value={formData.center}
              error={!!fieldErrors.center}
              onChange={(val) => {
                setFormData({ ...formData, center: val, lineIds: [] });
                clearUserFieldError('center');
                clearUserFieldError('line');
              }}
              options={centreOptions.map((c) => ({ label: c.name, value: c.id }))}
            />
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
              Line{' '}
              {lineRequired ? (
                <RequiredStar />
              ) : (
                <span className="text-[12px] font-normal text-slate-400">(optional)</span>
              )}
            </label>
            <CustomMultiSelect
              label={formData.center ? 'Select line(s)' : 'Select centre first'}
              values={formData.lineIds}
              error={!!fieldErrors.line}
              onChange={(vals) => {
                setFormData({ ...formData, lineIds: vals });
                clearUserFieldError('line');
              }}
              options={lineOptions.map((l) => ({ label: l.name, value: l.id }))}
            />
          </div>

          {/* Spacer to allow absolute dropdown menus to scroll and render fully */}
          <div className="h-44" />
        </form>
      </SideDrawer>

      {/* Edit User Modal */}

      <SideDrawer
        open={showEditModal && !!selectedUser}
        onOpenChange={setShowEditModal}
        title="Edit User"
        size="sm"
        showCloseButton={false}
        bodyClassName="pt-6"
        footer={
          <div className="flex items-center justify-end gap-3 w-full">
            <button
              type="button"
              onClick={() => setShowEditModal(false)}
              className="px-6 py-2 border border-red-500 text-red-500 hover:bg-red-50 font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-user-form"
              disabled={isSubmitting}
              className="px-6 py-2 bg-[#1f2937] hover:bg-[#111827] text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? 'Saving...' : 'Confirm'}
            </button>
          </div>
        }
      >
        {selectedUser && (
          <form onSubmit={handleEditSave} className="space-y-4" id="edit-user-form">

            <div>
              <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Name <RequiredStar /></label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Enter"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-[14px] focus:outline-none focus:border-slate-400 placeholder:text-slate-400 text-slate-800"
              />
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">User Code <RequiredStar /></label>
              <input
                type="text"
                required
                value={formData.user_code}
                onChange={(e) => setFormData({ ...formData, user_code: e.target.value })}
                placeholder="e.g. IV-01"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-[14px] focus:outline-none focus:border-slate-400 placeholder:text-slate-400 text-slate-800"
              />
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Email <RequiredStar /></label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-[14px] focus:outline-none focus:border-slate-400 text-slate-800"
              />
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Role <RequiredStar /></label>
              {assignableRoleOptions.length > 0 ? (
                <CustomSelect
                  label="Select role"
                  value={formData.role}
                  error={!!fieldErrors.role}
                  onChange={(val) => {
                    setFormData({ ...formData, role: val });
                    clearUserFieldError('role');
                  }}
                  options={assignableRoleOptions.map((r: string) => ({ label: r, value: r }))}
                />
              ) : (
                <input
                  type="text"
                  required
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-[14px] focus:outline-none focus:border-slate-400 text-slate-800"
                />
              )}
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
                Centre{' '}
                {centreRequired ? (
                  <RequiredStar />
                ) : (
                  <span className="text-[12px] font-normal text-slate-400">(optional)</span>
                )}
              </label>
              <CustomSelect
                label="Select centre"
                value={formData.center}
                error={!!fieldErrors.center}
                onChange={(val) => {
                  setFormData({ ...formData, center: val, lineIds: [] });
                  clearUserFieldError('center');
                  clearUserFieldError('line');
                }}
                options={centreOptions.map((c) => ({ label: c.name, value: c.id }))}
              />
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">
                Line{' '}
                {lineRequired ? (
                  <RequiredStar />
                ) : (
                  <span className="text-[12px] font-normal text-slate-400">(optional)</span>
                )}
              </label>
              <CustomMultiSelect
                label={formData.center ? 'Select line(s)' : 'Select centre first'}
                values={formData.lineIds}
                error={!!fieldErrors.line}
                onChange={(vals) => {
                  setFormData({ ...formData, lineIds: vals });
                  clearUserFieldError('line');
                }}
                options={lineOptions.map((l) => ({ label: l.name, value: l.id }))}
              />
            </div>

            {/* Spacer to allow absolute dropdown menus to scroll and render fully */}
            <div className="h-44" />
          </form>
        )}
      </SideDrawer>

      <ConfirmationModal
        variant="warning"
        isOpen={showSuspendModal}
        onClose={() => { setShowSuspendModal(false); setUserToSuspend(null); }}
        onConfirm={confirmSuspend}
        title="Suspend User"
        message="Do you want to suspend this user?"
        confirmText="Yes, Suspend"
        isSubmitting={isSubmitting}
      />

      {/* Delete User Confirmation Modal */}
      <ConfirmationModal
        variant="danger"
        isOpen={showDeleteModal}
        onClose={() => {
          setShowDeleteModal(false);
          setUserToDelete(null);
        }}
        onConfirm={confirmDelete}
        title="Delete User"
        message="Are you sure you want to delete this User? This action cannot be undone."
        isSubmitting={isSubmitting}
      />

      {/* New Role Drawer */}
      <SideDrawer
        open={showNewRoleModal}
        onOpenChange={setShowNewRoleModal}
        title="New Role"
        size="lg"
        showCloseButton={false}
        bodyClassName="pt-6"
        footer={
          <div className="flex items-center justify-end gap-3 w-full">
            <button
              type="button"
              onClick={() => setShowNewRoleModal(false)}
              className="px-6 py-2 border border-red-500 text-red-500 hover:bg-red-50 font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="new-role-form"
              disabled={isSubmitting}
              className="px-6 py-2 bg-[#101828] hover:bg-neutral-800 text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? 'Saving...' : 'Confirm'}
            </button>
          </div>
        }
      >
        <form onSubmit={handleCreateRole} className="space-y-4 text-slate-800" id="new-role-form">
          <div>
            <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Name <RequiredStar /></label>
            <input
              type="text"
              required
              value={roleFormData.role_name}
              onChange={(e) => setRoleFormData({ ...roleFormData, role_name: e.target.value })}
              placeholder="Enter"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-[14px] focus:outline-none focus:border-slate-400 placeholder:text-slate-400 text-slate-800"
            />
          </div>
          <AccessScopeSelector
            value={{ access_scope: roleFormData.access_scope, is_center_admin: roleFormData.is_center_admin }}
            onChange={handleRoleTypeChange}
            allowGlobal={isGlobalActor}
          />
          {isGlobalActor && roleFormData.access_scope === 'centre' && (
            <div>
              <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Centre <RequiredStar /></label>
              <CustomMultiSelect
                label="Select centre(s)"
                values={roleFormData.center_ids}
                onChange={(vals) => setRoleFormData({ ...roleFormData, center_ids: vals })}
                options={centreOptions.map((c) => ({ label: c.name, value: c.id }))}
              />
            </div>
          )}
          <div>
            <label className="block text-[13px] font-semibold text-[#344054] mb-1">
              Select Permission
              {isSuperAdminRole && (
                <span className="ml-2 text-[12px] font-normal text-slate-400">
                  Super Admin always has full access — locked
                </span>
              )}
            </label>
            <PermissionsGrid
              matrix={roleFormData.access}
              onChange={(access) => setRoleFormData({ ...roleFormData, access })}
              disabled={isSuperAdminRole}
            />
          </div>
          {formError && <p className="text-sm text-red-600">{formError}</p>}
        </form>
      </SideDrawer>

      {/* Edit Role Drawer */}
      <SideDrawer
        open={showEditRoleModal}
        onOpenChange={setShowEditRoleModal}
        title="Edit Role"
        size="lg"
        showCloseButton={false}
        bodyClassName="pt-6"
        footer={
          <div className="flex items-center justify-end gap-3 w-full">
            <button
              type="button"
              onClick={() => setShowEditRoleModal(false)}
              className="px-6 py-2 border border-red-500 text-red-500 hover:bg-red-50 font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-role-form"
              disabled={isSubmitting}
              className="px-6 py-2 bg-[#101828] hover:bg-neutral-800 text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        }
      >
        <form onSubmit={handleEditRoleSave} className="space-y-4 text-slate-800" id="edit-role-form">
          <div>
            <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Name <RequiredStar /></label>
            <input
              type="text"
              required
              value={roleFormData.role_name}
              onChange={(e) => setRoleFormData({ ...roleFormData, role_name: e.target.value })}
              placeholder="Enter"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-[14px] focus:outline-none focus:border-slate-400 placeholder:text-slate-400 text-slate-800"
            />
          </div>
          <AccessScopeSelector
            value={{ access_scope: roleFormData.access_scope, is_center_admin: roleFormData.is_center_admin }}
            onChange={handleRoleTypeChange}
            allowGlobal={isGlobalActor}
          />
          {isGlobalActor && roleFormData.access_scope === 'centre' && (
            <div>
              <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Centre <RequiredStar /></label>
              <CustomMultiSelect
                label="Select centre(s)"
                values={roleFormData.center_ids}
                onChange={(vals) => setRoleFormData({ ...roleFormData, center_ids: vals })}
                options={centreOptions.map((c) => ({ label: c.name, value: c.id }))}
              />
            </div>
          )}
          <div>
            <label className="block text-[13px] font-semibold text-[#344054] mb-1">
              Select Permission
              {isSuperAdminRole && (
                <span className="ml-2 text-[12px] font-normal text-slate-400">
                  Super Admin always has full access — locked
                </span>
              )}
            </label>
            <PermissionsGrid
              matrix={roleFormData.access}
              onChange={(access) => setRoleFormData({ ...roleFormData, access })}
              disabled={isSuperAdminRole}
            />
          </div>
          {formError && <p className="text-sm text-red-600">{formError}</p>}
        </form>
      </SideDrawer>

      {/* Delete Role Confirmation Modal */}
      <ConfirmationModal
        isOpen={showDeleteRoleModal}
        onClose={() => {
          setShowDeleteRoleModal(false);
          setRoleToDelete(null);
        }}
        onConfirm={confirmDeleteRole}
        title="Delete Role"
        message="Are you sure you want to delete this Role? This action cannot be undone."
        isSubmitting={isSubmitting}
      />

      {/* View Role Drawer */}
      <SideDrawer
        open={showViewRoleDrawer && !!roleToView}
        onOpenChange={setShowViewRoleDrawer}
        title="View Role Details"
        size="lg"
        showCloseButton={false}
        bodyClassName="pt-6"
        footer={
          <div className="flex items-center justify-end w-full">
            <button
              onClick={() => setShowViewRoleDrawer(false)}
              className="px-6 py-2 bg-[#1f2937] hover:bg-[#111827] text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer"
            >
              Close
            </button>
          </div>
        }
      >
        {roleToView && (
          <div className="space-y-6 text-slate-800">
            <div>
              <span className="block text-[12px] font-bold text-neutral-400 uppercase tracking-wider mb-1">Role Name</span>
              <span className="text-[16px] font-bold text-neutral-800">{roleToView.name}</span>
            </div>
            <div>
              <span className="block text-[12px] font-bold text-neutral-400 uppercase tracking-wider mb-2">Permissions</span>
              <PermissionsGrid
                matrix={roleToView.access}
                disabled={true}
              />
            </div>
          </div>
        )}
      </SideDrawer>

      {/* View User Details SideDrawer */}
      <SideDrawer
        open={showViewModal && !!selectedUser}
        onOpenChange={setShowViewModal}
        title="View User Details"
        size="sm"
        showCloseButton={false}
        bodyClassName="pt-6"
        footer={
          <div className="flex items-center justify-end w-full">
            <button
              onClick={() => setShowViewModal(false)}
              className="px-6 py-2 bg-[#1f2937] hover:bg-[#111827] text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer"
            >
              Close
            </button>
          </div>
        }
      >
        {selectedUser && (
          <div className="space-y-4 text-slate-800">
            <div>
              <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Name</label>
              <input
                type="text"
                readOnly
                value={selectedUser.name}
                className="w-full px-3.5 py-2.5 border border-[#d0d5dd] bg-neutral-50 rounded-xl text-[14px] text-[#101828] focus:outline-none shadow-sm pointer-events-none"
              />
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Email Address</label>
              <input
                type="email"
                readOnly
                value={selectedUser.email}
                className="w-full px-3.5 py-2.5 border border-[#d0d5dd] bg-neutral-50 rounded-xl text-[14px] text-[#101828] focus:outline-none shadow-sm pointer-events-none"
              />
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">User Role</label>
              <input
                type="text"
                readOnly
                value={selectedUser.role}
                className="w-full px-3.5 py-2.5 border border-[#d0d5dd] bg-neutral-50 rounded-xl text-[14px] text-[#101828] focus:outline-none shadow-sm pointer-events-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Assigned Center</label>
                <input
                  type="text"
                  readOnly
                  value={selectedUser.center || '—'}
                  className="w-full px-3.5 py-2.5 border border-[#d0d5dd] bg-neutral-50 rounded-xl text-[14px] text-[#101828] focus:outline-none shadow-sm pointer-events-none"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#344054] mb-1.5">Line</label>
                <input
                  type="text"
                  readOnly
                  value={selectedUser.line || '—'}
                  className="w-full px-3.5 py-2.5 border border-[#d0d5dd] bg-neutral-50 rounded-xl text-[14px] text-[#101828] focus:outline-none shadow-sm pointer-events-none"
                />
              </div>
            </div>

            <div className="pt-4 space-y-3 border-t border-neutral-100 text-[14px]">
              <div className="flex justify-between gap-4">
                <span className="text-gray-400">Record status</span>
                <StatusBadge status={selectedUser.status} />
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-gray-400">User Code</span>
                <span className="font-mono font-bold text-neutral-800 uppercase">{selectedUser.userCode || '—'}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-gray-400">Registered Since</span>
                <span className="text-neutral-700">{selectedUser.created || '—'}</span>
              </div>
            </div>
          </div>
        )}
      </SideDrawer>
    </div>
  );
};

export default UsersPage;
