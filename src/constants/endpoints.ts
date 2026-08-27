/**
 * API endpoint constants
 * Centralized endpoint definitions for all API calls
 */
export const ENDPOINTS = {
  /** Authentication + authorization (permissions array on login/refresh) */
  AUTH: {
    LOGIN: '/auth/login',
    LOGOUT: '/auth/logout',
    REFRESH: '/auth/refresh',
    FORGOT_PASSWORD: '/auth/forgot-password',
    RESET_PASSWORD: '/auth/reset-password',
    IMPERSONATE: (userId: string) => `/auth/impersonate/${userId}`,
  },
  USERS: {
    BASE: '/users',
    BY_ID: (id: string) => `/users/${id}`,
  },
  AUDIT_LOGS: {
    BASE: '/audit-logs',
  },
  /** Permission access profiles (core.permissions) — create before roles */
  PERMISSIONS: {
    BASE: '/permissions',
    KEYS: '/permissions/keys',
    BY_ID: (id: string) => `/permissions/${id}`,
  },
  /** Roles (core.roles) — each role links to one permission profile */
  ROLES: {
    BASE: '/roles',
    BY_ID: (id: string) => `/roles/${id}`,
    BY_NAME: (roleName: string) => `/roles/by-name/${encodeURIComponent(roleName)}`,
  },
  VEHICLES: {
    BASE: '/masters/vehicles',
    BY_ID: (id: string) => `/masters/vehicles/${id}`,
  },
  /** Per-centre system configuration (core.configuration) */
  CONFIGURATION: {
    BASE: '/configuration',
    BY_CENTRE: (centreId: string) => `/configuration/${centreId}`,
  },
  /** Database Sync (HTTPS-only, chunked — see Database_sync_arch_replan.md) */
  SYNC: {
    TRIGGER: '/sync/trigger',
    STATUS: '/sync/status',
    RUNS: '/sync/runs',
  },
  CENTRES: {
    BASE: '/masters/centres',
    BY_ID: (id: string) => `/masters/centres/${id}`,
    BRANCHES: '/masters/centres/branches',
    VERIFY_BRANCH: (id: string) => `/masters/centres/${id}/verify-branch`,
    LINK_BRANCH: (id: string) => `/masters/centres/${id}/link-branch`,
    BRANCH_STATUS: (id: string) => `/masters/centres/${id}/branch-status`,
    LANES: (id: string) => `/masters/centres/${id}/lanes`,
  },
  LINES: {
    BASE: '/masters/lines',
    BY_ID: (id: string) => `/masters/lines/${id}`,
    /** Users mapped to a line — the candidates a job on it can be assigned to. */
    USERS: (id: string) => `/masters/lines/${id}/users`,
  },
  ADMIN_PCS: {
    BASE: '/masters/admin-pcs',
    BY_ID: (id: string) => `/masters/admin-pcs/${id}`,
  },
  CAMERAS: {
    BASE: '/masters/cameras',
    BY_ID: (id: string) => `/masters/cameras/${id}`,
  },
  PAYMENTS: {
    BASE: '/masters/payments',
    BY_ID: (id: string) => `/masters/payments/${id}`,
  },
  CHARGES: {
    BASE: '/masters/charges',
    BY_ID: (id: string) => `/masters/charges/${id}`,
    VEHICLE_TYPES: '/masters/charges/vehicle-types',
    CATEGORIES_BY_VEHICLE_TYPE: '/masters/charges/categories-by-vehicle-type',
  },
  PAYMENT_TYPES: {
    BASE: '/masters/payment-types',
    BY_ID: (id: string) => `/masters/payment-types/${id}`,
  },
  TESTS: {
    BASE: '/masters/tests',
    BY_ID: (id: string) => `/masters/tests/${id}`,
  },
  DASHBOARD: {
    OVERVIEW: '/dashboard/overview',
  },
  ANPR_CAPTURES: {
    BASE: '/transactions/anpr-captures',
    BY_ID: (id: string) => `/transactions/anpr-captures/${id}`,
    VALIDATE: (id: string) => `/transactions/anpr-captures/${id}/validate`,
    IMAGES: (id: string) => `/transactions/anpr-captures/${id}/images`,
  },
  ROP_VERIFICATIONS: {
    BASE: '/transactions/rop-verifications',
    BY_ID: (id: string) => `/transactions/rop-verifications/${id}`,
    REFETCH: (id: string) => `/transactions/rop-verifications/${id}/refetch`,
    FETCH_BY_PLATE: '/transactions/rop-verifications/fetch-by-plate',
  },
  CUSTOMERS: {
    BASE: '/transactions/customers',
    BY_ID: (id: string) => `/transactions/customers/${id}`,
  },
  APPOINTMENTS: {
    BASE: '/appointments',
    BY_ID: (id: string) => `/appointments/${id}`,
    PLATE_LOOKUP: '/appointments/plate-lookup',
    PLATE_ELIGIBILITY: '/appointments/plate-eligibility',
    CANCEL: (id: string) => `/appointments/${id}/cancel`,
  },
  // Live pass-through to the appointment provider (Tajdeed). Scoped by centre,
  // because the centre determines which branch's bookings are read.
  ONLINE_APPOINTMENTS: {
    BY_CENTRE: (centreId: string) =>
      `/transactions/online-appointments/centres/${centreId}`,
    REFRESH: (centreId: string) =>
      `/transactions/online-appointments/centres/${centreId}/refresh`,
    // No centre: booking numbers are globally unique, so this needs no branch.
    BY_BOOKING_ID: (bookingId: string) =>
      `/transactions/online-appointments/bookings/${encodeURIComponent(bookingId)}`,
    // What IVIS pushed to the provider for this booking, and what came back.
    EVENTS: (bookingId: string) =>
      `/transactions/online-appointments/bookings/${encodeURIComponent(bookingId)}/events`,
    BY_PLATE: (centreId: string, plateNumber: string) =>
      `/transactions/online-appointments/centres/${centreId}/by-plate/${encodeURIComponent(plateNumber)}`,
  },
  PAYMENT_TRANSACTIONS: {
    BASE: '/transactions/payments',
    BY_ID: (id: string) => `/transactions/payments/${id}`,
  },
  JOBS: {
    BASE: '/jobs',
    BY_ID: (id: string) => `/jobs/${id}`,
    IMAGES: (id: string) => `/jobs/${id}/images`,
    IMAGE_BY_ID: (id: string, imageId: string) => `/jobs/${id}/images/${imageId}`,
    FROM_APPOINTMENT: (appointmentId: string) => `/jobs/from-appointment/${appointmentId}`,
    PRICING: (id: string) => `/jobs/${id}/pricing`,
    // The operator's vehicle-type mapping for an unpriced vehicle.
    CHARGE: (id: string) => `/jobs/${id}/charge`,
    START: (id: string) => `/jobs/${id}/start`,
    SUBMIT: (id: string) => `/jobs/${id}/submit`,
    REDO: (id: string) => `/jobs/${id}/redo`,
    IN_FILE: (id: string) => `/jobs/${id}/in-file`,
    OUT_FILE: (id: string) => `/jobs/${id}/out-file`,
    PROVIDER_EVENTS: '/jobs/provider-events',
    PROVIDER_EVENT: (id: string) => `/jobs/${id}/provider-event`,
    PROVIDER_EVENT_RETRY: (id: string) => `/jobs/${id}/provider-event/retry`,
  },
  CHARGE_CATEGORIES: {
    BASE: '/masters/charge-categories',
    BY_ID: (id: string) => `/masters/charge-categories/${id}`,
  },
} as const;
