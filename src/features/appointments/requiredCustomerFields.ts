import type { ApiAppointment } from '@/types/appointment.interface';

type ApiCustomer = NonNullable<ApiAppointment['customer']>;

/** Customer fields that must be filled before an appointment can be converted to a job. */
export const REQUIRED_CUSTOMER_FIELDS = [
  { key: 'owner_name', label: 'Owner / Customer Name' },
  { key: 'owner_phone_number', label: 'Owner / Customer Phone' },
  { key: 'driver_name', label: 'Driver Name' },
  { key: 'driver_phone_number', label: 'Driver Phone' },
  { key: 'mulkiya_id', label: 'Mulkiya Id' },
] as const satisfies ReadonlyArray<{ key: keyof ApiCustomer; label: string }>;

export type RequiredCustomerFieldKey = (typeof REQUIRED_CUSTOMER_FIELDS)[number]['key'];

const isBlank = (v?: string | null): boolean => !v || !String(v).trim();

/** True when the given required field has no value on the customer. */
export function isCustomerFieldMissing(
  customer: ApiCustomer | undefined | null,
  key: RequiredCustomerFieldKey,
): boolean {
  return isBlank(customer?.[key] as string | undefined);
}

/** List of required field keys still missing on the customer (empty when complete). */
export function missingRequiredCustomerFields(
  customer: ApiCustomer | undefined | null,
): RequiredCustomerFieldKey[] {
  return REQUIRED_CUSTOMER_FIELDS.filter((f) => isCustomerFieldMissing(customer, f.key)).map(
    (f) => f.key,
  );
}
