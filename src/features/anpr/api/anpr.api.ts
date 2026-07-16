import axiosInstance from '@/lib/axios';
import { ENDPOINTS } from '@/constants/endpoints';
import { unwrapData, unwrapPaginated } from '@/lib/apiResponse';
import type { ApiEnvelope, PaginatedResult } from '@/types/api.types';
import type {
  ApiAnprCapture,
  AnprCaptureListParams,
  CreateAnprCapturePayload,
  UpdateAnprCapturePayload,
} from '@/types/anpr-capture.interface';

export const anprCaptureService = {
  getAll: async (params?: AnprCaptureListParams): Promise<PaginatedResult<ApiAnprCapture>> => {
    const response = await axiosInstance.get<ApiEnvelope<ApiAnprCapture[]>>(
      ENDPOINTS.ANPR_CAPTURES.BASE,
      { params },
    );
    return unwrapPaginated(response);
  },

  getById: async (id: string): Promise<ApiAnprCapture> => {
    const response = await axiosInstance.get<ApiEnvelope<ApiAnprCapture>>(
      ENDPOINTS.ANPR_CAPTURES.BY_ID(id),
    );
    return unwrapData(response);
  },

  create: async (data: CreateAnprCapturePayload): Promise<ApiAnprCapture> => {
    const response = await axiosInstance.post<ApiEnvelope<ApiAnprCapture>>(
      ENDPOINTS.ANPR_CAPTURES.BASE,
      data,
    );
    return unwrapData(response);
  },

  update: async (id: string, data: UpdateAnprCapturePayload): Promise<ApiAnprCapture> => {
    const response = await axiosInstance.patch<ApiEnvelope<ApiAnprCapture>>(
      ENDPOINTS.ANPR_CAPTURES.BY_ID(id),
      data,
    );
    return unwrapData(response);
  },

  validate: async (
    id: string,
    data?: UpdateAnprCapturePayload,
    media?: {
      plate?: File | null;
      scene?: File | null;
      removePlate?: boolean;
      removeScene?: boolean;
    },
  ): Promise<ApiAnprCapture> => {
    const hasMedia =
      media != null &&
      (media.plate ||
        media.scene ||
        media.removePlate ||
        media.removeScene);

    if (hasMedia) {
      const formData = new FormData();
      formData.append('payload', JSON.stringify(data ?? {}));
      if (media!.plate) formData.append('plate', media!.plate, media!.plate.name);
      if (media!.scene) formData.append('scene', media!.scene, media!.scene.name);
      const response = await axiosInstance.patch<ApiEnvelope<ApiAnprCapture>>(
        ENDPOINTS.ANPR_CAPTURES.VALIDATE(id),
        formData,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
          params: {
            ...(media!.removePlate ? { removePlate: true } : {}),
            ...(media!.removeScene ? { removeScene: true } : {}),
          },
        },
      );
      return unwrapData(response);
    }

    const response = await axiosInstance.patch<ApiEnvelope<ApiAnprCapture>>(
      ENDPOINTS.ANPR_CAPTURES.VALIDATE(id),
      data ?? {},
    );
    return unwrapData(response);
  },

  delete: async (id: string): Promise<void> => {
    await axiosInstance.delete(ENDPOINTS.ANPR_CAPTURES.BY_ID(id));
  },

  uploadImages: async (
    id: string,
    images: { plate?: File | null; scene?: File | null },
    options?: { skipAudit?: boolean },
  ): Promise<ApiAnprCapture> => {
    const formData = new FormData();
    if (images.plate) formData.append('plate', images.plate, images.plate.name);
    if (images.scene) formData.append('scene', images.scene, images.scene.name);
    const response = await axiosInstance.post<ApiEnvelope<ApiAnprCapture>>(
      ENDPOINTS.ANPR_CAPTURES.IMAGES(id),
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
        params: options?.skipAudit ? { skipAudit: true } : undefined,
      },
    );
    return unwrapData(response);
  },

  removeImages: async (
    id: string,
    targets: { plate?: boolean; scene?: boolean },
  ): Promise<ApiAnprCapture> => {
    const response = await axiosInstance.delete<ApiEnvelope<ApiAnprCapture>>(
      ENDPOINTS.ANPR_CAPTURES.IMAGES(id),
      {
        params: {
          ...(targets.plate ? { plate: true } : {}),
          ...(targets.scene ? { scene: true } : {}),
        },
      },
    );
    return unwrapData(response);
  },
};
