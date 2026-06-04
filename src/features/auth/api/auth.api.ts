import axiosInstance from '@/lib/axios';
import { refreshAccessToken } from '@/lib/authRefresh';
import { ENDPOINTS } from '@/constants/endpoints';
import { unwrapData } from '@/lib/apiResponse';
import type { ApiEnvelope } from '@/types/api.types';
import { markTabSessionSynced } from '@/utils/sessionSync';
import { clearAuth, getRefreshToken } from '@/utils/storage';
import { applyAuthSession } from '@/utils/authSession';
import type {
  LoginPayload,
  AuthUser,
  LoginResponse,
} from '@/types/auth.interface';

export type {
  LoginPayload,
  AuthUser,
  LoginResponse,
};

async function refreshSession(): Promise<LoginResponse> {
  if (!getRefreshToken()) {
    throw new Error('No refresh token');
  }
  const result = await refreshAccessToken();
  markTabSessionSynced();
  return result;
}

export const authService = {
  /** POST /auth/refresh — restores user + permissions (authz) on app load */
  restoreSession: () => refreshSession(),

  login: async (payload: LoginPayload): Promise<LoginResponse> => {
    const response = await axiosInstance.post<ApiEnvelope<LoginResponse>>(
      ENDPOINTS.AUTH.LOGIN,
      payload
    );
    const data = unwrapData(response);
    applyAuthSession(data);
    markTabSessionSynced();
    return data;
  },

  refresh: refreshSession,

  logout: async (): Promise<void> => {
    try {
      await axiosInstance.post(ENDPOINTS.AUTH.LOGOUT);
    } finally {
      clearAuth();
    }
  },

  forgotPassword: async (email: string): Promise<void> => {
    await axiosInstance.post(ENDPOINTS.AUTH.FORGOT_PASSWORD, { email });
  },
};
