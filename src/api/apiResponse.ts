import type { AxiosResponse } from 'axios';
import type { ApiEnvelope, PaginationMeta, PaginatedResult } from '../types/api.types';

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

function extractApiErrorMessage(error: unknown): string | undefined {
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

  const data = (error.response as { data?: unknown }).data;
  if (typeof data === 'string' && data.trim() && !isRawHttpRouteError(data)) {
    return data;
  }
  if (data && typeof data === 'object' && 'message' in data) {
    const rawMessage = (data as { message?: string | string[] }).message;
    if (rawMessage) {
      const apiMessage = Array.isArray(rawMessage) ? rawMessage.join(', ') : rawMessage;
      if (!isRawHttpRouteError(apiMessage)) {
        return apiMessage;
      }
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

  if (isEndpointUnavailableError(error)) {
    return '';
  }

  if (error instanceof Error) {
    if (isRawHttpRouteError(error.message)) {
      return '';
    }
    return error.message;
  }

  if (options?.suppressUnavailable) {
    return '';
  }

  return fallback;
}
