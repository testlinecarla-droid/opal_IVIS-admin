import type { TransactionListParams } from './transaction-list.interface';

export type JobStatus =
  | 'Pending'
  | 'In Progress'
  | 'Completed';

export interface ApiJob {
  id: string;
  job_id: number;
  status: JobStatus;
  source: string;
  customer_id: string;
  vehicle_record_id: string;
  anpr_capture_id?: string | null;
  centre_id?: string | null;
  line_id?: string | null;
  admin_pc_id?: string | null;
  camera_id?: string | null;
  overall_result?: string | null;
  infile_name?: string;
  infile_path?: string;
  outfile_name?: string;
  outfile_path?: string;
  started_at?: string | null;
  completed_at?: string | null;
  driver_name?: string | null;
  driver_phone?: string | null;
  invoice_no?: string | null;
  invoice_date?: string | null;
  test_results?: Record<string, unknown> | null;
  created_at: string;
  updated_at?: string;
  customer?: {
    id: string;
    name?: string;
    customer_name?: string;
    phone?: string;
    id_number?: string;
    chassis_no?: string;
    mulkiya_id?: string;
  };
  vehicleRecord?: {
    id: string;
    plate_number?: string;
    chassis_no?: string;
    vehicle_type?: string;
    make?: string;
    model?: string;
  };
  centre?: { id: string; name: string; code?: string };
  center?: { id: string; name: string; code?: string };
  line?: { id: string; name: string; code?: string };
  adminPc?: { id: string; name?: string; code?: string };
  camera?: { id: string; name?: string; code?: string };
  anprCapture?: { id: string; plate_number?: string };
}

export interface CreateJobPayload {
  source: string;
  customer_id: string;
  vehicle_record_id: string;
  status?: JobStatus;
  anpr_capture_id?: string;
  centre_id?: string;
  line_id?: string;
  admin_pc_id?: string;
  camera_id?: string;
}

export interface CreateWalkInJobPaymentPayload {
  amount: number;
  type: 'Paid' | 'FOC';
  mode: string;
}

/** Walk-in job creation via POST /jobs */
export interface CreateWalkInJobPayload {
  customer_name: string;
  phone: string;
  vehicle_no: string;
  source: string;
  payment: CreateWalkInJobPaymentPayload;
  mulkiya_id?: string;
  vin_no?: string;
  centre_id?: string;
  line_id?: string;
  admin_pc_id?: string;
}

export type UpdateJobPayload = Partial<
  Omit<CreateJobPayload, 'source' | 'customer_id' | 'vehicle_record_id'>
> & {
  overall_result?: string | null;
  infile_name?: string;
  infile_path?: string;
  outfile_name?: string;
  outfile_path?: string;
  started_at?: string;
  completed_at?: string;
  driver_name?: string;
  driver_phone?: string;
  invoice_no?: string;
  invoice_date?: string;
};

export interface JobPricing {
  charge_missing: boolean;
  vehicle_type: string | null;
  charge_category_id: string | null;
  center_charges: number;
  rop_charges: number;
  vat_percent: number;
  grand_total: number;
  advance: number;
  payable: number;
}

export type JobListParams = TransactionListParams;


export interface CapturedImage {
  id: string;
  name: string;
  size: string;
  date: string;
  previewUrl: string;
  file: File;
};