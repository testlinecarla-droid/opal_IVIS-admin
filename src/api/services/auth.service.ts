import axiosInstance from '../axios.instance';
import { ENDPOINTS } from '../endpoints';
import { unwrapData } from '../apiResponse';
import type { ApiEnvelope } from '../../types/api.types';
import { clearAuth } from '../../utils/storage';
import { applyAuthSession } from '../../utils/authSession';
import type {
  LoginPayload,
  AuthUser,
  LoginResponse,
} from '../../interfaces/auth.interface';

export type {
  LoginPayload,
  AuthUser,
  LoginResponse,
};

async function refreshSession(refreshToken: string): Promise<LoginResponse> {
  const response = await axiosInstance.post<ApiEnvelope<LoginResponse>>(
    ENDPOINTS.AUTH.REFRESH,
    { refreshToken },
  );
  const data = unwrapData(response);
  applyAuthSession(data);
  return data;
}

export const authService = {
  /** POST /auth/refresh — restores user + permissions (authz) on app load */
  restoreSession: refreshSession,

  login: async (payload: LoginPayload): Promise<LoginResponse> => {
    const response = await axiosInstance.post<ApiEnvelope<LoginResponse>>(
      ENDPOINTS.AUTH.LOGIN,
      payload
    );
    const data = unwrapData(response);
    applyAuthSession(data);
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
