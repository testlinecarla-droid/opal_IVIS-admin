import type { CreateWalkInJobPayload } from '@/types/job.interface';

export type NewJobFormValues = {
  customerName: string;
  phone: string;
  centerCode: string;
  lineName: string;
  adminPcId: string;
  vehicleNo: string;
  vin: string;
  mulkiyaId: string;
  paymentAmount: string;
  paymentType: 'Paid' | 'FOC';
  paymentMode: 'Cash' | 'UPI' | 'Card';
};

export type NewJobLookupIds = {
  centreId?: string;
  lineId?: string;
  adminPcId?: string;
};

export function normalizeVinInput(value: string): string {
  return value.trim().replace(/\s+/g, '');
}

export function buildCreateJobPayload(
  form: NewJobFormValues,
  lookupIds: NewJobLookupIds,
): CreateWalkInJobPayload {
  const isFoc = form.paymentType === 'FOC';
  const amount = isFoc ? 0 : parseFloat(form.paymentAmount) || 0;

  const payload: CreateWalkInJobPayload = {
    customer_name: form.customerName.trim(),
    phone: form.phone.trim(),
    vehicle_no: form.vehicleNo.trim(),
    source: 'Walk-In',
    payment: {
      amount,
      type: form.paymentType,
      mode: form.paymentMode,
    },
  };

  const mulkiyaId = form.mulkiyaId.trim();
  if (mulkiyaId) {
    payload.mulkiya_id = mulkiyaId;
  }

  const vin = normalizeVinInput(form.vin);
  if (vin) {
    payload.vin_no = vin;
  }

  if (lookupIds.centreId) {
    payload.centre_id = lookupIds.centreId;
  }
  if (lookupIds.lineId) {
    payload.line_id = lookupIds.lineId;
  }

  const adminPcId = lookupIds.adminPcId || form.adminPcId;
  if (adminPcId) {
    payload.admin_pc_id = adminPcId;
  }

  return payload;
}

export function validateNewJobForm(form: NewJobFormValues): string | null {
  if (!form.phone.trim()) {
    return 'Please enter a phone number';
  }
  if (!form.customerName.trim()) {
    return 'Please enter customer name';
  }
  if (!form.vehicleNo.trim()) {
    return 'Please enter vehicle number';
  }

  const isFoc = form.paymentType === 'FOC';
  const grandTotal = isFoc ? 0 : parseFloat(form.paymentAmount) || 0;
  if (!isFoc && grandTotal <= 0) {
    return 'Enter a valid amount for paid jobs';
  }

  return null;
}

export function buildJobImagesFormData(files: File[], fieldName = 'images'): FormData {
  const formData = new FormData();
  files.forEach((file) => {
    formData.append(fieldName, file, file.name);
  });
  return formData;
}
