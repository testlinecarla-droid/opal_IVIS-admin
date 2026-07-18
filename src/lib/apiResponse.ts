import type { AxiosResponse } from 'axios';
import type { ApiEnvelope, PaginationMeta, PaginatedResult } from '@/types/api.types';

export function unwrapData<T>(response: AxiosResponse<ApiEnvelope<T>>): T {
  return response.data.data;
}

export function unwrapPaginated<T>(
  response: AxiosResponse<ApiEnvelope<T[]>>
): PaginatedResult<T> {
  const body = response.data;
  const meta: PaginationMeta = body.meta ?? {
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  };
  return {
    data: body.data ?? [],
    meta,
  };
}

function getHttpStatus(error: unknown): number | undefined {
  if (
    error &&
    typeof error === 'object' &&
    'response' in error &&
    error.response &&
    typeof error.response === 'object' &&
    'status' in error.response
  ) {
    return (error.response as { status?: number }).status;
  }
  return undefined;
}

/** Raw proxy/gateway text (e.g. "Cannot GET /api/...") — not for end users. */
function isRawHttpRouteError(message: string): boolean {
  return /^cannot (get|post|put|patch|delete)\s/i.test(message.trim());
}

/** Missing or down API route — use fallback UI, no error banners/toasts. */
export function isEndpointUnavailableError(error: unknown): boolean {
  const status = getHttpStatus(error);
  if (status === 404 || status === 501 || status === 502 || status === 503) {
    return true;
  }
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return (
      isRawHttpRouteError(error.message) ||
      msg.includes('network error') ||
      msg.includes('econnrefused')
    );
  }
  return false;
}

export function shouldShowApiErrorToast(message: string | null | undefined): boolean {
  if (!message?.trim()) {
    return false;
  }
  if (isRawHttpRouteError(message)) {
    return false;
  }
  return true;
}

/** List/read failures when the route is missing — returns empty (no banner/toast). */
export function getLoadApiErrorMessage(error: unknown, fallback: string): string {
  return getApiErrorMessage(error, fallback, { suppressUnavailable: true });
}

const GENERIC_API_MESSAGES = new Set([
  'validation failed',
  'bad request',
  'something went wrong',
]);

function isGenericApiMessage(message: string): boolean {
  return GENERIC_API_MESSAGES.has(message.trim().toLowerCase());
}

function getErrorResponseData(error: unknown): unknown {
  if (
    !error ||
    typeof error !== 'object' ||
    !('response' in error) ||
    !error.response ||
    typeof error.response !== 'object' ||
    !('data' in error.response)
  ) {
    return undefined;
  }

  return (error.response as { data?: unknown }).data;
}

export interface ApiFieldError {
  field: string;
  message: string;
}

/** Reads IVIS backend validation payloads (`errors` + `error` arrays). */
export function extractApiFieldErrors(error: unknown): ApiFieldError[] {
  const data = getErrorResponseData(error);
  if (!data || typeof data !== 'object') {
    return [];
  }

  const body = data as Record<string, unknown>;
  const fieldErrors: ApiFieldError[] = [];

  const structuredErrors = body.errors;
  if (Array.isArray(structuredErrors)) {
    structuredErrors.forEach((item) => {
      if (!item || typeof item !== 'object') {
        return;
      }

      const { field, message } = item as { field?: string; message?: string };
      if (typeof field === 'string' && typeof message === 'string' && message.trim()) {
        fieldErrors.push({ field, message: message.trim() });
      }
    });
  }

  if (fieldErrors.length > 0) {
    return fieldErrors;
  }

  const errorMessages = body.error;
  if (Array.isArray(errorMessages)) {
    errorMessages.forEach((item) => {
      if (typeof item !== 'string' || !item.trim()) {
        return;
      }

      const match = item.trim().match(/^([a-z_]+)\s+(.+)$/i);
      if (match) {
        fieldErrors.push({ field: match[1], message: item.trim() });
      } else {
        fieldErrors.push({ field: '', message: item.trim() });
      }
    });
  }

  return fieldErrors;
}

export function extractApiValidationMessages(error: unknown): string[] {
  const fieldErrors = extractApiFieldErrors(error);
  if (fieldErrors.length > 0) {
    return [...new Set(fieldErrors.map((entry) => entry.message))];
  }

  const data = getErrorResponseData(error);
  if (!data) {
    return [];
  }

  if (typeof data === 'string' && data.trim() && !isRawHttpRouteError(data)) {
    return [data.trim()];
  }

  if (!data || typeof data !== 'object') {
    return [];
  }

  const body = data as Record<string, unknown>;
  const rawMessage = body.message;

  if (typeof rawMessage === 'string' && rawMessage.trim() && !isGenericApiMessage(rawMessage)) {
    return [rawMessage.trim()];
  }

  if (Array.isArray(rawMessage)) {
    return rawMessage
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map((item) => item.trim());
  }

  return [];
}

function extractApiErrorMessage(error: unknown): string | undefined {
  const validationMessages = extractApiValidationMessages(error);
  if (validationMessages.length > 0) {
    return validationMessages.join('. ');
  }

  const data = getErrorResponseData(error);
  if (data && typeof data === 'object' && 'message' in data) {
    const rawMessage = (data as { message?: string }).message;
    if (typeof rawMessage === 'string' && rawMessage.trim() && !isRawHttpRouteError(rawMessage)) {
      return rawMessage.trim();
    }
  }

  return undefined;
}

export function getApiErrorMessage(
  error: unknown,
  fallback = 'Something went wrong',
  options?: { suppressUnavailable?: boolean },
): string {
  const apiMessage = extractApiErrorMessage(error);
  if (apiMessage) {
    return apiMessage;
  }

  if (options?.suppressUnavailable && isEndpointUnavailableError(error)) {
    return '';
  }

  if (error instanceof Error) {
    if (isRawHttpRouteError(error.message)) {
      return '';
    }
    if (isEndpointUnavailableError(error)) {
      return fallback;
    }
    return error.message;
  }

  return fallback;
}
