export interface ApiPaymentType {
  id: string;
  payment_type_id: number;
  name: string;
  code: string;
  status: 'Active' | 'Inactive';
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface CreatePaymentTypePayload {
  name: string;
  code: string;
  status?: 'Active' | 'Inactive';
}

export interface UpdatePaymentTypePayload {
  name?: string;
  code?: string;
  status?: 'Active' | 'Inactive';
}

export interface PaymentTypeListParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
  nonPaginated?: boolean;
}
