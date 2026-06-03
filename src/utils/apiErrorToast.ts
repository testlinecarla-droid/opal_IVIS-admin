import { toast } from 'sonner';
import { getApiErrorMessage, shouldShowApiErrorToast } from '@/lib/apiResponse';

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

/** List/read failures when the route is missing — no toast (empty tables / fallback UI). */
export function toastLoadApiError(error: unknown, fallback: string): void {
  toastApiError(error, fallback, { suppressUnavailable: true });
}
