import axios from 'axios';
import { ENV_CONFIG } from '../constants/config';
import { isAccessTokenExpired, shouldRefreshAccessToken } from '../utils/accessToken';
import { getToken, getRefreshToken, clearAuth } from '../utils/storage';
import { refreshAccessToken } from './authRefresh';
import { ROUTES } from '@/constants/routes';

const axiosInstance = axios.create({
  baseURL: ENV_CONFIG.API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

function isAuthPublicUrl(url?: string): boolean {
  if (!url) return false;
  return url.includes('/auth/login') || url.includes('/auth/refresh');
}

axiosInstance.interceptors.request.use(
  (config) => {
    if (!isAuthPublicUrl(config.url)) {
      const token = getToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error),
);

function redirectToLogin(): void {
  if (typeof window === 'undefined') return;
  if (window.location.pathname === ROUTES.LOGIN) return;
  window.location.href = ROUTES.LOGIN;
}

function isSessionMismatch401(error: unknown): boolean {
  const message =
    typeof error === 'object' &&
    error !== null &&
    'response' in error &&
    typeof (error as { response?: { data?: { message?: string } } }).response?.data
      ?.message === 'string'
      ? (error as { response: { data: { message: string } } }).response.data.message
      : '';
  return /no active session|invalid authorisation token/i.test(message);
}

function canAttemptTokenRefresh(error: unknown): boolean {
  if (!getRefreshToken()) return false;
  if (shouldRefreshAccessToken()) return true;
  return isSessionMismatch401(error);
}

axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const isLoginRequest = originalRequest?.url?.includes('/auth/login');
    const isRefreshRequest = originalRequest?.url?.includes('/auth/refresh');
    const isLoginPage =
      typeof window !== 'undefined' && window.location.pathname === ROUTES.LOGIN;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isLoginRequest &&
      !isRefreshRequest &&
      !isLoginPage &&
      canAttemptTokenRefresh(error)
    ) {
      originalRequest._retry = true;

      try {
        const loginResponse = await refreshAccessToken();
        originalRequest.headers.Authorization = `Bearer ${loginResponse.accessToken}`;
        return axiosInstance(originalRequest);
      } catch {
        clearAuth();
        redirectToLogin();
        return Promise.reject(error);
      }
    }

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !isLoginRequest &&
      !isRefreshRequest &&
      !isLoginPage &&
      getToken() &&
      !isAccessTokenExpired()
    ) {
      clearAuth();
      redirectToLogin();
    }

    return Promise.reject(error);
  },
);

export default axiosInstance;
