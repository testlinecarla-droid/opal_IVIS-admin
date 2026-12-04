import type { TransactionListParams } from './transaction-list.interface';

export type JobStatus =
  | 'Pending'
  | 'In Progress'
  | 'Completed';

export interface ApiJobImage {
  id: string;
  job_id: string;
  image_url: string;
  source: 'UPLOAD' | 'CAPTURE';
  created_at: string;
}

export interface ApiJob {
  id: string;
  job_id: number;
  status: JobStatus;
  appointment_id?: string | null;
  customer_id: string;
  vehicle_record_id: string;
  anpr_capture_id?: string | null;
  centre_id?: string | null;
  line_id?: string | null;
  admin_pc_id?: string | null;
  camera_id?: string | null;
  /** False when ROP is turned off for this job (no check, no submission). */
  rop_required?: boolean;
  overall_result?: string | null;
  infile_name?: string;
  infile_path?: string;
  outfile_name?: string;
  outfile_path?: string;
  started_at?: string | null;
  completed_at?: string | null;
  invoice_no?: string | null;
  invoice_date?: string | null;
  test_results?: Record<string, unknown> | null;
  created_at: string;
  updated_at?: string;
  /** Calculated payment (from configured charges, filtered by vehicle type) — included on create/get responses. */
  pricing?: JobPricing | null;
  /**
   * The Charges-master row an operator mapped this job onto, when the vehicle's
   * own type is not priced at this centre. Null on the normal path, where the
   * price comes from the vehicle type itself.
   */
  charge_id?: string | null;
  appointment?: {
    id: string;
    booking_type?: string;
    payment_mode?: string;
    /**
     * The provider's booking number. Present only for bookings that came from
     * the appointment provider — a walk-in or a locally-created appointment has
     * none. Its presence is what makes a missing provider event a fault rather
     * than a normal state, so the job screen reads it directly.
     */
    provider_booking_id?: string | null;
    /**
     * Set when the appointment pipeline could not proceed — including a
     * booking the provider cancelled after this job was created. The job is
     * deliberately left running (the car may be on the lane); this is what
     * tells the operator to check before finishing it.
     */
    auto_convert_blocked_reason?: string | null;
  };
  customer?: {
    id: string;
    owner_name?: string;
    owner_phone_number?: string;
    plate_number?: string;
    id_number?: string;
    chassis_no?: string;
    mulkiya_id?: string;
    driver_name?: string;
    driver_phone_number?: string;
  };
  vehicleRecord?: {
    id: string;
    plate_number?: string;
    chassis_no?: string;
    vehicle_type?: string;
    vehicle_make?: string;
    vehicle_model?: string;
  };
  /**
   * Payments actually settled against this job — not a pricing preview.
   *
   * An online booking's payment is created by the ingest days before the
   * vehicle arrives and linked here on conversion, so it exists long before
   * anyone opens this screen. Walk-ins have none until the operator records
   * one at the Payment step.
   */
  payments?: {
    id: string;
    payment_id: number;
    status?: string;
    grand_total?: number | string;
    pay_date?: string | null;
    /** When the row was written — decides advance vs collected-at-job. */
    created_at?: string;
    provider_payment_method?: string | null;
    provider_payment_reference?: string | null;
    paymentType?: { id: string; name?: string } | null;
  }[];
  centre?: { id: string; centre_name: string; code?: string };
  center?: { id: string; centre_name: string; code?: string };
  line?: { id: string; name: string; code?: string };
  adminPc?: { id: string; name?: string; code?: string };
  camera?: { id: string; name?: string; code?: string };
  anprCapture?: {
    id: string;
    plate_number?: string;
    image_url?: string;
    scene_image_url?: string;
    capture_time?: string | null;
    currentRopVerification?: { id: string; fetch_status?: string };
    /** Camera that made the capture — health shown when an image is missing. */
    camera?: {
      id: string;
      camera_name?: string;
      code?: string;
      is_online?: boolean;
      status?: string;
      last_seen_at?: string | null;
      last_event_at?: string | null;
      last_health_check?: string | null;
    };
  };
  images?: ApiJobImage[];
}

export interface CreateJobPayload {
  appointment_id?: string;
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
  Omit<CreateJobPayload, 'customer_id' | 'vehicle_record_id'>
> & {
  overall_result?: string | null;
  infile_name?: string;
  infile_path?: string;
  outfile_name?: string;
  outfile_path?: string;
  started_at?: string;
  completed_at?: string;
  invoice_no?: string;
  invoice_date?: string;
};

export interface JobPricing {
  charge_missing: boolean;
  /** The type the price came from — the mapped one on a mapped job. */
  vehicle_type: string | null;
  charge_category_id: string | null;
  /** The Charges-master row this price was resolved from. */
  charge_id?: string | null;
  /**
   * The vehicle's OWN type when a mapping was used instead of it — e.g.
   * "sedan" on a job priced as SUV. Null on an unmapped job, so its presence
   * is exactly "this price came from an operator mapping".
   */
  mapped_from_vehicle_type?: string | null;
  center_charges: number;
  rop_charges: number;
  vat_percent: number;
  grand_total: number;
  advance: number;
  payable: number;
  next_payment_id: number;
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
/**
 * Where a job's inspection result stands with the appointment provider.
 *
 * `null` from the API means nothing was ever queued — a walk-in, or a job the
 * provider holds no booking for. That is a normal state, not a failure.
 */
export type ProviderDeliveryStatus =
  | 'Pending'
  | 'Accepted'
  | 'Processed'
  | 'Failed'
  | 'Abandoned';

export interface ApiJobProviderEvent {
  /** Present on the batched list response, so rows can be keyed by job. */
  job_id?: string | null;
  transaction_id: string;
  event_type: string;
  delivery_status: ProviderDeliveryStatus;
  event_status?: string | null;
  last_error?: string | null;
  /** When the automatic retry becomes due. */
  next_attempt_at?: string | null;
  accepted_at?: string | null;
  processed_at?: string | null;
  created_at: string;
}
