export type TestMasterStatus = 'Active' | 'Inactive';

export interface ApiTest {
  id: string;
  test_id: number;
  name: string;
  code: string;
  status: TestMasterStatus;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateTestPayload {
  name: string;
  code: string;
  status?: TestMasterStatus;
}

export interface UpdateTestPayload {
  name?: string;
  code?: string;
  status?: TestMasterStatus;
}

export interface TestListParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
  nonPaginated?: boolean;
}

export interface TestFormState {
  name: string;
  code: string;
  status: TestMasterStatus;
}
