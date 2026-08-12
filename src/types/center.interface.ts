export interface ApiCentre {
  id: string;
  centre_id: number;
  /** Backend column is `centre_name`, not `name` — see Centre entity. */
  centre_name: string;
  code: string;
  description?: string;
  status: 'Active' | 'Inactive';
  auto_submit?: boolean;
  /** The appointment provider's branch code — distinct from `code` above. */
  provider_branch_code?: string | null;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateCentrePayload {
  /** Provider branch code; omit or leave empty to create an unlinked centre. */
  provider_branch_code?: string | null;
  centre_name: string;
  /** Server-generated (CM + sequence); omitted by the client. */
  code?: string;
  description?: string;
  status?: 'Active' | 'Inactive';
  auto_submit?: boolean;
}

export interface UpdateCentrePayload {
  /** Provider branch code; null clears the link. */
  provider_branch_code?: string | null;
  centre_name?: string;
  code?: string;
  description?: string;
  status?: 'Active' | 'Inactive';
  auto_submit?: boolean;
}

export interface CentreListParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
  nonPaginated?: boolean;
}
