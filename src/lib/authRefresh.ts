import axios from 'axios';
import { ENV_CONFIG } from '@/constants/config';
import { ENDPOINTS } from '@/constants/endpoints';
import { unwrapData } from '@/lib/apiResponse';
import type { ApiEnvelope } from '@/types/api.types';
import type { LoginResponse } from '@/types/auth.interface';
import { applyAuthSession } from '@/utils/authSession';
import { getRefreshToken } from '@/utils/storage';

let refreshInFlight: Promise<LoginResponse> | null = null;

/**
 * Single shared refresh — avoids parallel /auth/refresh calls invalidating
 * the rotated refresh token and logging every tab out.
 */
export async function refreshAccessToken(): Promise<LoginResponse> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) {
      throw new Error('No refresh token');
    }

    const response = await axios.post<ApiEnvelope<LoginResponse>>(
      `${ENV_CONFIG.API_BASE_URL}${ENDPOINTS.AUTH.REFRESH}`,
      { refreshToken },
      { headers: { 'Content-Type': 'application/json' }, timeout: 15000 },
    );

    const loginResponse = unwrapData(response);
    if (!loginResponse?.accessToken) {
      throw new Error('No access token in refresh response');
    }

    applyAuthSession(loginResponse);
    return loginResponse;
  })().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}
