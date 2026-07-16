/**
 * Mirrors ivis-backend `common/types/role-access.types.ts` and
 * `common/auth/role-permissions.ts`. Keep in sync with backend.
 */

export const ROLE_ACCESS_MODULES = [
  'dashboard',
  'appointments',
  'job_management',
  'reports_analytics',
  'configuration',
  'master_management',
  'transactions',
  'user_management',
] as const;

export type RoleAccessModule = (typeof ROLE_ACCESS_MODULES)[number];

export type ModuleCrudFlags = {
  create: boolean;
  edit: boolean;
  view: boolean;
};

export type ModuleWithSubmodules<S extends string> = ModuleCrudFlags & {
  submodules: Record<S, ModuleCrudFlags>;
};

export type AppointmentsSubmodule     = 'list_view' | 'calendar_view';
export type MasterManagementSubmodule = 'vehicle' | 'center' | 'line' | 'admin_pc' | 'camera_anpr' | 'charges';
export type TransactionsSubmodule     = 'payments' | 'vehicle_records' | 'customers' | 'file_processing' | 'rop_management';
export type UserManagementSubmodule   = 'users' | 'roles' | 'permissions' | 'audit_logs';

export type RoleAccessMatrix = {
  dashboard:         ModuleCrudFlags;
  appointments:      ModuleWithSubmodules<AppointmentsSubmodule>;
  job_management:    ModuleCrudFlags;
  reports_analytics: ModuleCrudFlags;
  configuration:     ModuleCrudFlags;
  master_management: ModuleWithSubmodules<MasterManagementSubmodule>;
  transactions:      ModuleWithSubmodules<TransactionsSubmodule>;
  user_management:   ModuleWithSubmodules<UserManagementSubmodule>;
};

export const APPOINTMENTS_SUBMODULES: AppointmentsSubmodule[]         = ['list_view', 'calendar_view'];
export const MASTER_MANAGEMENT_SUBMODULES: MasterManagementSubmodule[] = ['vehicle', 'center', 'line', 'admin_pc', 'camera_anpr', 'charges'];
export const TRANSACTIONS_SUBMODULES: TransactionsSubmodule[]          = ['payments', 'vehicle_records', 'customers', 'file_processing', 'rop_management'];
export const USER_MANAGEMENT_SUBMODULES: UserManagementSubmodule[]     = ['users', 'roles', 'permissions', 'audit_logs'];

export const FLAT_MODULES     = ['dashboard', 'job_management', 'reports_analytics', 'configuration'] as const;
export const SUBMODULE_MODULES = ['appointments', 'master_management', 'transactions', 'user_management'] as const;

// ── Grid UI config ────────────────────────────────────────────────────────────

export type GridSubmodule = { key: string; label: string };
export type GridModule = { key: string; label: string; submodules: GridSubmodule[] | null };

export const PERMISSION_GRID_MODULES: GridModule[] = [
  { key: 'dashboard',         label: 'Dashboard',          submodules: null },
  { key: 'appointments',      label: 'Appointments',       submodules: [
    { key: 'list_view',     label: 'List View' },
    { key: 'calendar_view', label: 'Calendar View' },
  ]},
  { key: 'job_management',    label: 'Job Management',     submodules: null },
  { key: 'reports_analytics', label: 'Reports & Analytics', submodules: null },
  { key: 'configuration',     label: 'Configuration',      submodules: null },
  { key: 'master_management', label: 'Master Management',  submodules: [
    { key: 'vehicle',     label: 'Vehicle' },
    { key: 'center',      label: 'Center' },
    { key: 'line',        label: 'Line' },
    { key: 'admin_pc',    label: 'Admin PC' },
    { key: 'camera_anpr', label: 'Camera / ANPR' },
    { key: 'charges',     label: 'Charges' },
  ]},
  { key: 'transactions',      label: 'Transactions',       submodules: [
    { key: 'payments',        label: 'Payments' },
    { key: 'vehicle_records', label: 'Vehicle Records' },
    { key: 'customers',       label: 'Customers' },
    { key: 'file_processing', label: 'File Processing' },
    { key: 'rop_management',  label: 'ROP Management' },
  ]},
  { key: 'user_management',   label: 'User Management',    submodules: [
    { key: 'users',       label: 'Users' },
    { key: 'roles',       label: 'Roles' },
    { key: 'permissions', label: 'Permissions' },
    { key: 'audit_logs',  label: 'Audit Log' },
  ]},
];

// ── Permission map ────────────────────────────────────────────────────────────

type FlatModulePermissionMap = { create: string[]; edit: string[]; view: string[]; };
type SubmodulePermissionMap  = FlatModulePermissionMap & { submodules: Record<string, FlatModulePermissionMap>; };

export const MODULE_PERMISSION_MAP: Record<string, FlatModulePermissionMap | SubmodulePermissionMap> = {
  // Flat modules
  dashboard:         { view: ['DASHBOARD_VIEW'],    create: [],                  edit: [] },
  job_management:    { view: ['JOBS_VIEW'],          create: ['JOBS_CREATE'],     edit: ['JOBS_UPSERT', 'JOBS_DELETE'] },
  reports_analytics: { view: ['REPORTS_VIEW'],       create: [],                  edit: [] },
  configuration:     { view: ['CONFIGURATION_VIEW'], create: ['CONFIGURATION_UPSERT'], edit: ['CONFIGURATION_UPSERT'] },

  // Submodule modules
  appointments: {
    view: [], create: ['APPOINTMENTS_CREATE'], edit: ['APPOINTMENTS_UPSERT', 'APPOINTMENTS_DELETE'],
    submodules: {
      list_view:     { view: ['APPOINTMENTS_VIEW'], create: [], edit: [] },
      calendar_view: { view: ['APPOINTMENTS_VIEW'], create: [], edit: [] },
    },
  },
  master_management: {
    view: [], create: [], edit: [],
    submodules: {
      vehicle:     { view: ['MASTERS_VIEW'], create: ['MASTERS_CREATE'], edit: ['MASTERS_UPSERT', 'MASTERS_DELETE'] },
      center:      { view: ['MASTERS_VIEW'], create: ['MASTERS_CREATE'], edit: ['MASTERS_UPSERT', 'MASTERS_DELETE'] },
      line:        { view: ['MASTERS_VIEW'], create: ['MASTERS_CREATE'], edit: ['MASTERS_UPSERT', 'MASTERS_DELETE'] },
      admin_pc:    { view: ['MASTERS_VIEW'], create: ['MASTERS_CREATE'], edit: ['MASTERS_UPSERT', 'MASTERS_DELETE'] },
      camera_anpr: { view: ['ANPR_VIEW'],    create: ['ANPR_CREATE'],    edit: ['ANPR_UPSERT', 'ANPR_DELETE'] },
      charges:     { view: ['MASTERS_VIEW'], create: ['MASTERS_CREATE'], edit: ['MASTERS_UPSERT', 'MASTERS_DELETE'] },
    },
  },
  transactions: {
    view: [], create: [], edit: [],
    submodules: {
      payments:        { view: ['PAYMENTS_VIEW'],        create: ['PAYMENTS_CREATE'],        edit: ['PAYMENTS_UPSERT', 'PAYMENTS_DELETE'] },
      vehicle_records: { view: ['VEHICLE_RECORDS_VIEW'], create: ['VEHICLE_RECORDS_CREATE'], edit: ['VEHICLE_RECORDS_UPSERT', 'VEHICLE_RECORDS_DELETE'] },
      customers:       { view: ['CUSTOMERS_VIEW'],       create: ['CUSTOMERS_CREATE'],       edit: ['CUSTOMERS_UPSERT', 'CUSTOMERS_DELETE'] },
      file_processing: { view: ['FILE_PROCESSING_VIEW'], create: [],                         edit: [] },
      rop_management:  { view: ['ROP_VIEW'],             create: ['ROP_CREATE'],             edit: ['ROP_UPSERT', 'ROP_DELETE'] },
    },
  },
  user_management: {
    view: [], create: [], edit: [],
    submodules: {
      users:       { view: ['USER_VIEW'],        create: ['USER_CREATE'],        edit: ['USER_EDIT', 'USER_DELETE'] },
      roles:       { view: ['ROLES_VIEW'],       create: ['ROLES_CREATE'],       edit: ['ROLES_UPSERT', 'ROLES_DELETE'] },
      permissions: { view: ['PERMISSIONS_VIEW'], create: ['PERMISSIONS_CREATE'], edit: ['PERMISSIONS_UPSERT', 'PERMISSIONS_DELETE'] },
      audit_logs:  { view: ['AUDIT_VIEW'],       create: [],                     edit: [] },
    },
  },
};

type CrudAction = keyof ModuleCrudFlags;

function getMappedActionKeys(modKey: string, action: CrudAction, subKey?: string): string[] {
  const entry = MODULE_PERMISSION_MAP[modKey];
  if (!entry) return [];
  if (subKey) {
    const subMap = (entry as SubmodulePermissionMap).submodules?.[subKey];
    return subMap?.[action] ?? [];
  }
  return (entry as FlatModulePermissionMap)[action] ?? [];
}

/** True when MODULE_PERMISSION_MAP defines keys for this cell (or parent bulk-toggle applies). */
export function isActionAvailable(modKey: string, action: CrudAction, subKey?: string): boolean {
  if (subKey) {
    return getMappedActionKeys(modKey, action, subKey).length > 0;
  }

  if (getMappedActionKeys(modKey, action).length > 0) return true;

  const entry = MODULE_PERMISSION_MAP[modKey] as SubmodulePermissionMap | undefined;
  if (!entry?.submodules) return false;

  return Object.keys(entry.submodules).some(
    (sub) => getMappedActionKeys(modKey, action, sub).length > 0,
  );
}

// ── Matrix helpers ────────────────────────────────────────────────────────────

export function createEmptyRoleAccessMatrix(): RoleAccessMatrix {
  const empty = (): ModuleCrudFlags => ({ create: false, edit: false, view: false });
  const emptySubmap = <T extends string>(keys: T[]): Record<T, ModuleCrudFlags> =>
    Object.fromEntries(keys.map((k) => [k, empty()])) as Record<T, ModuleCrudFlags>;

  return {
    dashboard:         empty(),
    job_management:    empty(),
    reports_analytics: empty(),
    configuration:     empty(),
    appointments:      { ...empty(), submodules: emptySubmap(APPOINTMENTS_SUBMODULES) },
    master_management: { ...empty(), submodules: emptySubmap(MASTER_MANAGEMENT_SUBMODULES) },
    transactions:      { ...empty(), submodules: emptySubmap(TRANSACTIONS_SUBMODULES) },
    user_management:   { ...empty(), submodules: emptySubmap(USER_MANAGEMENT_SUBMODULES) },
  };
}

/**
 * Fills in any modules/submodules missing from a stored matrix (e.g. saved
 * before a new module/submodule was added to this file) with empty flags, so
 * older roles never crash on a missing key instead of just showing unchecked.
 */
export function normalizeRoleAccessMatrix(
  input: Partial<RoleAccessMatrix> | null | undefined,
): RoleAccessMatrix {
  const empty = createEmptyRoleAccessMatrix();
  if (!input) return empty;

  const result = { ...empty } as RoleAccessMatrix;

  for (const mod of FLAT_MODULES) {
    const flags = input[mod];
    result[mod] = flags ? { ...empty[mod], ...flags } : empty[mod];
  }

  for (const mod of SUBMODULE_MODULES) {
    const stored = input[mod] as ModuleWithSubmodules<string> | undefined;
    const emptyMod = empty[mod] as ModuleWithSubmodules<string>;
    const submodules: Record<string, ModuleCrudFlags> = {};
    for (const sub of Object.keys(emptyMod.submodules)) {
      submodules[sub] = stored?.submodules?.[sub]
        ? { ...emptyMod.submodules[sub], ...stored.submodules[sub] }
        : emptyMod.submodules[sub];
    }
    (result[mod] as ModuleWithSubmodules<string>) = {
      ...emptyMod,
      ...(stored ?? {}),
      submodules,
    };
  }

  return result;
}

/**
 * A fully-granted matrix: every action that is actually available (per
 * `isActionAvailable`) is set to true; unavailable cells stay false. Used to
 * pre-fill admin role types (Super Admin locked; Centre Admin editable).
 */
export function createFullRoleAccessMatrix(): RoleAccessMatrix {
  const matrix = createEmptyRoleAccessMatrix();

  const fillFlags = (modKey: string, subKey?: string): ModuleCrudFlags => ({
    create: isActionAvailable(modKey, 'create', subKey),
    edit:   isActionAvailable(modKey, 'edit', subKey),
    view:   isActionAvailable(modKey, 'view', subKey),
  });

  for (const mod of FLAT_MODULES) {
    matrix[mod] = fillFlags(mod);
  }

  for (const mod of SUBMODULE_MODULES) {
    const current = matrix[mod] as ModuleWithSubmodules<string>;
    const submodules: Record<string, ModuleCrudFlags> = {};
    for (const sub of Object.keys(current.submodules)) {
      submodules[sub] = fillFlags(mod, sub);
    }
    (matrix[mod] as ModuleWithSubmodules<string>) = {
      ...fillFlags(mod),
      submodules,
    };
  }

  return matrix;
}

function hasAnyKey(keySet: Set<string>, keys: string[]): boolean {
  return keys.some((k) => keySet.has(k));
}

export function matrixFromFlatPermissions(flatKeys: string[]): RoleAccessMatrix {
  const keySet = new Set(flatKeys);
  const matrix = createEmptyRoleAccessMatrix();

  for (const mod of FLAT_MODULES) {
    const map = MODULE_PERMISSION_MAP[mod] as FlatModulePermissionMap;
    matrix[mod] = {
      view:   hasAnyKey(keySet, map.view),
      create: hasAnyKey(keySet, map.create),
      edit:   hasAnyKey(keySet, map.edit),
    };
  }

  for (const mod of SUBMODULE_MODULES) {
    const entry = MODULE_PERMISSION_MAP[mod] as SubmodulePermissionMap;
    const submodules: Record<string, ModuleCrudFlags> = {};

    for (const sub of Object.keys(entry.submodules)) {
      const sm = entry.submodules[sub];
      submodules[sub] = {
        view:   hasAnyKey(keySet, sm.view),
        create: hasAnyKey(keySet, sm.create),
        edit:   hasAnyKey(keySet, sm.edit),
      };
    }

    const anySubView   = Object.values(submodules).some((f) => f.view);
    const anySubCreate = Object.values(submodules).some((f) => f.create);
    const anySubEdit   = Object.values(submodules).some((f) => f.edit);

    (matrix[mod] as ModuleWithSubmodules<string>) = {
      view:   hasAnyKey(keySet, entry.view)   || anySubView,
      create: hasAnyKey(keySet, entry.create) || anySubCreate,
      edit:   hasAnyKey(keySet, entry.edit)   || anySubEdit,
      submodules,
    };
  }

  return matrix;
}

export function resolveFlatPermissionsFromMatrix(matrix: RoleAccessMatrix): string[] {
  const resolved = new Set<string>();

  for (const mod of FLAT_MODULES) {
    const flags = matrix[mod];
    const map   = MODULE_PERMISSION_MAP[mod] as FlatModulePermissionMap;
    if (!flags || !map) continue;
    if (flags.view)   map.view.forEach((k) => resolved.add(k));
    if (flags.create) map.create.forEach((k) => resolved.add(k));
    if (flags.edit)   map.edit.forEach((k) => resolved.add(k));
  }

  for (const mod of SUBMODULE_MODULES) {
    const modFlags = matrix[mod] as ModuleWithSubmodules<string> | undefined;
    if (!modFlags?.view) continue;

    const entry = MODULE_PERMISSION_MAP[mod] as SubmodulePermissionMap;
    if (!entry?.submodules) continue;
    if (modFlags.create) entry.create.forEach((k) => resolved.add(k));
    if (modFlags.edit)   entry.edit.forEach((k) => resolved.add(k));

    for (const sub of Object.keys(entry.submodules)) {
      // Persisted / partial matrices may omit newer submodule keys.
      const sf = modFlags.submodules?.[sub];
      const sm = entry.submodules[sub];
      if (!sf || !sm) continue;
      if (sf.view)   sm.view.forEach((k) => resolved.add(k));
      if (sf.create) sm.create.forEach((k) => resolved.add(k));
      if (sf.edit)   sm.edit.forEach((k) => resolved.add(k));
    }
  }

  return [...resolved];
}
