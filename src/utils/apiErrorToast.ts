import { toast } from 'sonner';
import { getAppointmentValidationToastMessages } from '@/utils/appointmentApiErrors';
import {
  extractApiValidationMessages,
  getApiErrorMessage,
  shouldShowApiErrorToast,
} from '@/lib/apiResponse';

export function toastApiError(
  error: unknown,
  fallback: string,
  options?: { suppressUnavailable?: boolean },
): void {
  const message = getApiErrorMessage(error, fallback, options);
  if (shouldShowApiErrorToast(message)) {
    toast.error(message);
  }
}

export function toastApiValidationErrors(
  error: unknown,
  fallback: string,
  options?: {
    suppressUnavailable?: boolean;
    formatMessage?: (message: string) => string;
  },
): void {
  const formatMessage = options?.formatMessage ?? ((message: string) => message);
  const messages = extractApiValidationMessages(error)
    .map(formatMessage)
    .filter((message) => message.trim());

  if (messages.length === 0) {
    toastApiError(error, fallback, options);
    return;
  }

  if (messages.length === 1) {
    toast.error(messages[0]);
    return;
  }

  toast.error('Please fix the following fields', {
    description: messages.join('\n'),
  });
}

/** List/read failures when the route is missing — no toast (empty tables / fallback UI). */
export function toastLoadApiError(error: unknown, fallback: string): void {
  toastApiError(error, fallback, { suppressUnavailable: true });
}

export function toastAppointmentValidationErrors(
  error: unknown,
  fallback = 'Failed to create appointment',
): void {
  const messages = getAppointmentValidationToastMessages(error);

  if (messages.length === 0) {
    toastApiError(error, fallback);
    return;
  }

  if (messages.length === 1) {
    toast.error(messages[0]);
    return;
  }

  toast.error('Could not save appointment', {
    description: messages.map((message) => `• ${message}`).join('\n'),
  });
}
