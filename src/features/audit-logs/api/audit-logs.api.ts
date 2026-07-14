import axiosInstance from '@/lib/axios';
import { ENDPOINTS } from '@/constants/endpoints';
import { unwrapPaginated } from '@/lib/apiResponse';
import type { ApiEnvelope, PaginatedResult } from '@/types/api.types';
import type {
  ApiAuditLog,
  AuditLogListParams,
} from '@/types/audit-log.interface';

export const auditLogService = {
  getAll: async (
    params?: AuditLogListParams,
  ): Promise<PaginatedResult<ApiAuditLog>> => {
    const response = await axiosInstance.get<ApiEnvelope<ApiAuditLog[]>>(
      ENDPOINTS.AUDIT_LOGS.BASE,
      { params },
    );
    return unwrapPaginated(response);
  },
};
