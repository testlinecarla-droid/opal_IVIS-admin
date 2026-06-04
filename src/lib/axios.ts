import axios from 'axios';
import { ENV_CONFIG } from '../constants/config';
import { getApiErrorMessage } from './apiResponse';
import { shouldRefreshAccessToken } from '../utils/accessToken';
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

let redirectingToLogin = false;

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

function redirectToLoginOnce(): void {
  if (typeof window === 'undefined') return;
  if (redirectingToLogin || window.location.pathname === ROUTES.LOGIN) return;
  redirectingToLogin = true;
  clearAuth();
  window.location.replace(ROUTES.LOGIN);
}

function isRecoverableSession401(error: unknown): boolean {
  const message = getApiErrorMessage(error, '').toLowerCase();
  if (/insufficient permissions/.test(message)) {
    return false;
  }
  return /no active session|invalid authorisation token|invalid authorization token|authentication failed|authorization token missing/i.test(
    message,
  );
}

function canAttemptTokenRefresh(error: unknown): boolean {
  if (!getRefreshToken()) return false;
  return shouldRefreshAccessToken() || isRecoverableSession401(error);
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
        redirectToLoginOnce();
        return Promise.reject(error);
      }
    }

    return Promise.reject(error);
  },
);

export default axiosInstance;
