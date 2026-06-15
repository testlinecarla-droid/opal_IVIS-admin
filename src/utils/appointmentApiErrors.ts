import { extractApiFieldErrors, extractApiValidationMessages } from '@/lib/apiResponse';

const APPOINTMENT_FIELD_LABELS: Record<string, string> = {
  customer_name: 'Customer name',
  customer_phone: 'Phone number',
  chassis_no: 'Chassis number',
  mulkiya_id: 'Mulkiya ID',
  payment_mode: 'Payment mode',
  type: 'Payment type',
  amount: 'Amount',
};

const APPOINTMENT_FIELD_SHORT_MESSAGES: Record<string, string> = {
  customer_name: 'Customer name must contain letters only.',
  customer_phone: 'Phone number must be 8 digits (e.g. 91234567).',
  chassis_no: 'Chassis number must be a 17-character VIN.',
  mulkiya_id: 'Mulkiya ID must have 10 digits and 1 letter.',
  payment_mode: 'Choose Cash, UPI, Card, or Bank Transfer.',
  type: 'Payment type must be Paid or Unpaid.',
  amount: 'Amount must be at least 1 OMR.',
};

function getShortMessageForField(field: string, rawMessage: string): string {
  if (APPOINTMENT_FIELD_SHORT_MESSAGES[field]) {
    return APPOINTMENT_FIELD_SHORT_MESSAGES[field];
  }

  const label = APPOINTMENT_FIELD_LABELS[field];
  const fieldPrefix = new RegExp(`^${field}\\s+`, 'i');
  if (label && fieldPrefix.test(rawMessage)) {
    return `${label} ${rawMessage.replace(fieldPrefix, '').trim()}`;
  }

  return rawMessage;
}

/** One clear message per field — avoids duplicate chassis_no / similar errors. */
export function getAppointmentValidationToastMessages(error: unknown): string[] {
  const fieldErrors = extractApiFieldErrors(error);
  const messages: string[] = [];
  const seenFields = new Set<string>();

  fieldErrors.forEach(({ field, message }) => {
    const key = field || message;
    if (seenFields.has(key)) {
      return;
    }
    seenFields.add(key);
    messages.push(field ? getShortMessageForField(field, message) : message);
  });

  if (messages.length > 0) {
    return messages;
  }

  return extractApiValidationMessages(error);
}

export function formatAppointmentValidationMessage(message: string): string {
  const trimmed = message.trim();
  if (!trimmed) {
    return trimmed;
  }

  for (const field of Object.keys(APPOINTMENT_FIELD_SHORT_MESSAGES)) {
    if (trimmed.toLowerCase().startsWith(`${field} `)) {
      return getShortMessageForField(field, trimmed);
    }
  }

  return trimmed;
}
