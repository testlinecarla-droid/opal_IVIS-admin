/**
 * The API sort field behind each sortable audit-log column, keyed by the
 * column's accessorKey. Must stay within the backend DAO's allowedSortFields —
 * anything else is rejected with a 400.
 */
export const AUDIT_LOG_SORT_FIELDS: Record<string, string> = {
  user_name: 'user_name',
  description: 'description',
  entity_type: 'entity_type',
  created_at: 'created_at',
};
