import axiosInstance from '../axios.instance';
import { ENDPOINTS } from '../endpoints';
import { unwrapData, unwrapPaginated } from '../apiResponse';
import type { ApiEnvelope, PaginatedResult } from '../../types/api.types';
import type {
  ApiPermissionProfile,
  CreatePermissionProfilePayload,
  UpdatePermissionProfilePayload,
  PermissionProfileListParams,
} from '../../interfaces/permission-profile.interface';

export type {
  ApiPermissionProfile,
  CreatePermissionProfilePayload,
  UpdatePermissionProfilePayload,
  PermissionProfileListParams,
};

export const permissionProfileService = {
  getAll: async (
    params?: PermissionProfileListParams,
  ): Promise<PaginatedResult<ApiPermissionProfile>> => {
    const response = await axiosInstance.get<ApiEnvelope<ApiPermissionProfile[]>>(
      ENDPOINTS.PERMISSIONS.BASE,
      { params },
    );
    return unwrapPaginated(response);
  },

  getById: async (id: string): Promise<ApiPermissionProfile> => {
    const response = await axiosInstance.get<ApiEnvelope<ApiPermissionProfile>>(
      ENDPOINTS.PERMISSIONS.BY_ID(id),
    );
    return unwrapData(response);
  },

  listPermissionKeys: async (): Promise<string[]> => {
    const response = await axiosInstance.get<ApiEnvelope<string[]>>(
      ENDPOINTS.PERMISSIONS.KEYS,
    );
    return unwrapData(response);
  },

  create: async (data: CreatePermissionProfilePayload): Promise<ApiPermissionProfile> => {
    const response = await axiosInstance.post<ApiEnvelope<ApiPermissionProfile>>(
      ENDPOINTS.PERMISSIONS.BASE,
      data,
    );
    return unwrapData(response);
  },

  update: async (
    id: string,
    data: UpdatePermissionProfilePayload,
  ): Promise<ApiPermissionProfile> => {
    const response = await axiosInstance.patch<ApiEnvelope<ApiPermissionProfile>>(
      ENDPOINTS.PERMISSIONS.BY_ID(id),
      data,
    );
    return unwrapData(response);
  },

  delete: async (id: string): Promise<void> => {
    await axiosInstance.delete(ENDPOINTS.PERMISSIONS.BY_ID(id));
  },
};
