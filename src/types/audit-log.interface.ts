export type AuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'RESTORE'
  | 'LOGIN'
  | 'LOGOUT';

export const AUDIT_ACTION_OPTIONS: Array<{ label: string; value: AuditAction }> = [
  { label: 'Create', value: 'CREATE' },
  { label: 'Update', value: 'UPDATE' },
  { label: 'Delete', value: 'DELETE' },
  { label: 'Restore', value: 'RESTORE' },
  { label: 'Login', value: 'LOGIN' },
  { label: 'Logout', value: 'LOGOUT' },
];

/** Actions shown on entity master audit views (no auth events). */
export const ENTITY_AUDIT_ACTION_OPTIONS = AUDIT_ACTION_OPTIONS.filter(
  (o) => o.value !== 'LOGIN' && o.value !== 'LOGOUT',
);

export interface ApiAuditLog {
  id: string;
  user_id?: string | null;
  user_name?: string | null;
  action: AuditAction;
  entity_type?: string | null;
  entity_id?: string | null;
  description: string;
  ip_address?: string | null;
  user_agent?: string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  created_at: string;
}

export type AuditLogListParams = {
  page?: number;
  limit?: number;
  search?: string;
  /** Filter by performer display name (contains). */
  performedBy?: string;
  /** Exact action code. */
  action?: AuditAction;
  /** Inclusive start date YYYY-MM-DD. */
  dateFrom?: string;
  /** Inclusive end date YYYY-MM-DD. */
  dateTo?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
  filters?: string;
  nonPaginated?: boolean;
};
