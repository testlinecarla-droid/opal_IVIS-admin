import axiosInstance from '@/lib/axios';
import { ENDPOINTS } from '@/constants/endpoints';
import { unwrapData, unwrapPaginated } from '@/lib/apiResponse';
import type { ApiEnvelope, PaginatedResult } from '@/types/api.types';
import type {
  ApiVehicle,
  CreateVehiclePayload,
  UpdateVehiclePayload,
  VehicleListParams,
} from '@/types/vehicle.interface';
import type {
  ApiCentre,
  CreateCentrePayload,
  UpdateCentrePayload,
  CentreListParams,
} from '@/types/center.interface';
import type {
  ApiLine,
  CreateLinePayload,
  UpdateLinePayload,
  LineListParams,
  ApiLaneOption,
} from '@/types/line.interface';
import type {
  ApiAdminPc,
  CreateAdminPcPayload,
  UpdateAdminPcPayload,
  AdminPcListParams,
} from '@/types/admin-pc.interface';
import type {
  ApiCamera,
  CreateCameraPayload,
  UpdateCameraPayload,
  CameraListParams,
} from '@/types/camera.interface';
import type {
  ApiPayment,
  CreatePaymentPayload,
  UpdatePaymentPayload,
  PaymentListParams,
} from '@/types/payment.interface';
import type {
  ApiTest,
  CreateTestPayload,
  UpdateTestPayload,
  TestListParams,
} from '@/types/test.interface';
import type {
  ApiCharge,
  CreateChargePayload,
  UpdateChargePayload,
  ChargeListParams,
} from '@/types/charge.interface';
import type {
  ApiPaymentType,
  CreatePaymentTypePayload,
  UpdatePaymentTypePayload,
  PaymentTypeListParams,
} from '@/types/payment-type.interface';
import type {
  ApiChargeCategory,
  CreateChargeCategoryPayload,
  UpdateChargeCategoryPayload,
  ChargeCategoryListParams,
} from '@/types/charge-category.interface';

export type {
  ApiPaymentType,
  CreatePaymentTypePayload,
  UpdatePaymentTypePayload,
  PaymentTypeListParams,
  ApiTest,
  CreateTestPayload,
  UpdateTestPayload,
  TestListParams,
  ApiCharge,
  CreateChargePayload,
  UpdateChargePayload,
  ChargeListParams,
  ApiVehicle,
  CreateVehiclePayload,
  UpdateVehiclePayload,
  VehicleListParams,
  ApiCentre,
  CreateCentrePayload,
  UpdateCentrePayload,
  CentreListParams,
  ApiLine,
  CreateLinePayload,
  UpdateLinePayload,
  LineListParams,
  ApiAdminPc,
  CreateAdminPcPayload,
  UpdateAdminPcPayload,
  AdminPcListParams,
  ApiCamera,
  CreateCameraPayload,
  UpdateCameraPayload,
  CameraListParams,
  ApiPayment,
  CreatePaymentPayload,
  UpdatePaymentPayload,
  PaymentListParams,
  ApiChargeCategory,
  CreateChargeCategoryPayload,
  UpdateChargeCategoryPayload,
  ChargeCategoryListParams,
};



export const masterService = {
  vehicles: {
    getAll: async (params?: VehicleListParams): Promise<PaginatedResult<ApiVehicle>> => {
      const response = await axiosInstance.get<ApiEnvelope<ApiVehicle[]>>(
        ENDPOINTS.VEHICLES.BASE,
        { params }
      );
      return unwrapPaginated(response);
    },

    getById: async (id: string): Promise<ApiVehicle> => {
      const response = await axiosInstance.get<ApiEnvelope<ApiVehicle>>(
        ENDPOINTS.VEHICLES.BY_ID(id)
      );
      return unwrapData(response);
    },

    create: async (data: CreateVehiclePayload): Promise<ApiVehicle> => {
      const response = await axiosInstance.post<ApiEnvelope<ApiVehicle>>(
        ENDPOINTS.VEHICLES.BASE,
        data
      );
      return unwrapData(response);
    },

    update: async (id: string, data: UpdateVehiclePayload): Promise<ApiVehicle> => {
      const response = await axiosInstance.patch<ApiEnvelope<ApiVehicle>>(
        ENDPOINTS.VEHICLES.BY_ID(id),
        data
      );
      return unwrapData(response);
    },

    delete: async (id: string): Promise<void> => {
      await axiosInstance.delete(ENDPOINTS.VEHICLES.BY_ID(id));
    },
  },
  centres: {
    /**
     * The provider lanes this centre's branch offers, annotated with the line
     * holding each and whether it is locked by an active job. Read live from
     * the provider rather than a local master — the lanes are theirs.
     */
    getLanes: async (centreId: string): Promise<ApiLaneOption[]> => {
      const response = await axiosInstance.get<ApiEnvelope<ApiLaneOption[]>>(
        ENDPOINTS.CENTRES.LANES(centreId),
      );
      return unwrapData(response);
    },

    getAll: async (params?: CentreListParams): Promise<PaginatedResult<ApiCentre>> => {
      const response = await axiosInstance.get<ApiEnvelope<ApiCentre[]>>(
        ENDPOINTS.CENTRES.BASE,
        { params }
      );
      return unwrapPaginated(response);
    },

    getById: async (id: string): Promise<ApiCentre> => {
      const response = await axiosInstance.get<ApiEnvelope<ApiCentre>>(
        ENDPOINTS.CENTRES.BY_ID(id)
      );
      return unwrapData(response);
    },

    create: async (data: CreateCentrePayload): Promise<ApiCentre> => {
      const response = await axiosInstance.post<ApiEnvelope<ApiCentre>>(
        ENDPOINTS.CENTRES.BASE,
        data
      );
      return unwrapData(response);
    },

    update: async (id: string, data: UpdateCentrePayload): Promise<ApiCentre> => {
      const response = await axiosInstance.patch<ApiEnvelope<ApiCentre>>(
        ENDPOINTS.CENTRES.BY_ID(id),
        data
      );
      return unwrapData(response);
    },

    delete: async (id: string): Promise<void> => {
      await axiosInstance.delete(ENDPOINTS.CENTRES.BY_ID(id));
    },
  },
  lines: {
    getAll: async (params?: LineListParams): Promise<PaginatedResult<ApiLine>> => {
      const response = await axiosInstance.get<ApiEnvelope<ApiLine[]>>(
        ENDPOINTS.LINES.BASE,
        { params }
      );
      return unwrapPaginated(response);
    },

    getById: async (id: string): Promise<ApiLine> => {
      const response = await axiosInstance.get<ApiEnvelope<ApiLine>>(
        ENDPOINTS.LINES.BY_ID(id)
      );
      return unwrapData(response);
    },

    create: async (data: CreateLinePayload): Promise<ApiLine> => {
      const response = await axiosInstance.post<ApiEnvelope<ApiLine>>(
        ENDPOINTS.LINES.BASE,
        data
      );
      return unwrapData(response);
    },

    update: async (id: string, data: UpdateLinePayload): Promise<ApiLine> => {
      const response = await axiosInstance.patch<ApiEnvelope<ApiLine>>(
        ENDPOINTS.LINES.BY_ID(id),
        data
      );
      return unwrapData(response);
    },

    delete: async (id: string): Promise<void> => {
      await axiosInstance.delete(ENDPOINTS.LINES.BY_ID(id));
    },
  },
  pcs: {
    getAll: async (params?: AdminPcListParams): Promise<PaginatedResult<ApiAdminPc>> => {
      const response = await axiosInstance.get<ApiEnvelope<ApiAdminPc[]>>(
        ENDPOINTS.ADMIN_PCS.BASE,
        { params }
      );
      return unwrapPaginated(response);
    },

    getById: async (id: string): Promise<ApiAdminPc> => {
      const response = await axiosInstance.get<ApiEnvelope<ApiAdminPc>>(
        ENDPOINTS.ADMIN_PCS.BY_ID(id)
      );
      return unwrapData(response);
    },

    create: async (data: CreateAdminPcPayload): Promise<ApiAdminPc> => {
      const response = await axiosInstance.post<ApiEnvelope<ApiAdminPc>>(
        ENDPOINTS.ADMIN_PCS.BASE,
        data
      );
      return unwrapData(response);
    },

    update: async (id: string, data: UpdateAdminPcPayload): Promise<ApiAdminPc> => {
      const response = await axiosInstance.patch<ApiEnvelope<ApiAdminPc>>(
        ENDPOINTS.ADMIN_PCS.BY_ID(id),
        data
      );
      return unwrapData(response);
    },

    delete: async (id: string): Promise<void> => {
      await axiosInstance.delete(ENDPOINTS.ADMIN_PCS.BY_ID(id));
    },
  },
  cameras: {
    getAll: async (params?: CameraListParams): Promise<PaginatedResult<ApiCamera>> => {
      const response = await axiosInstance.get<ApiEnvelope<ApiCamera[]>>(
        ENDPOINTS.CAMERAS.BASE,
        { params }
      );
      return unwrapPaginated(response);
    },

    getById: async (id: string): Promise<ApiCamera> => {
      const response = await axiosInstance.get<ApiEnvelope<ApiCamera>>(
        ENDPOINTS.CAMERAS.BY_ID(id)
      );
      return unwrapData(response);
    },

    create: async (data: CreateCameraPayload): Promise<ApiCamera> => {
      const response = await axiosInstance.post<ApiEnvelope<ApiCamera>>(
        ENDPOINTS.CAMERAS.BASE,
        data
      );
      return unwrapData(response);
    },

    update: async (id: string, data: UpdateCameraPayload): Promise<ApiCamera> => {
      const response = await axiosInstance.patch<ApiEnvelope<ApiCamera>>(
        ENDPOINTS.CAMERAS.BY_ID(id),
        data
      );
      return unwrapData(response);
    },

    delete: async (id: string): Promise<void> => {
      await axiosInstance.delete(ENDPOINTS.CAMERAS.BY_ID(id));
    },
  },
  payments: {
    getAll: async (params?: PaymentListParams): Promise<PaginatedResult<ApiPayment>> => {
      const response = await axiosInstance.get<ApiEnvelope<ApiPayment[]>>(
        ENDPOINTS.PAYMENTS.BASE,
        { params }
      );
      return unwrapPaginated(response);
    },

    getById: async (id: string): Promise<ApiPayment> => {
      const response = await axiosInstance.get<ApiEnvelope<ApiPayment>>(
        ENDPOINTS.PAYMENTS.BY_ID(id)
      );
      return unwrapData(response);
    },

    create: async (data: CreatePaymentPayload): Promise<ApiPayment> => {
      const response = await axiosInstance.post<ApiEnvelope<ApiPayment>>(
        ENDPOINTS.PAYMENTS.BASE,
        data
      );
      return unwrapData(response);
    },

    update: async (id: string, data: UpdatePaymentPayload): Promise<ApiPayment> => {
      const response = await axiosInstance.patch<ApiEnvelope<ApiPayment>>(
        ENDPOINTS.PAYMENTS.BY_ID(id),
        data
      );
      return unwrapData(response);
    },

    delete: async (id: string): Promise<void> => {
      await axiosInstance.delete(ENDPOINTS.PAYMENTS.BY_ID(id));
    },
  },
  charges: {
    getAll: async (params?: ChargeListParams): Promise<PaginatedResult<ApiCharge>> => {
      const response = await axiosInstance.get<ApiEnvelope<ApiCharge[]>>(
        ENDPOINTS.CHARGES.BASE,
        { params }
      );
      return unwrapPaginated(response);
    },

    getById: async (id: string): Promise<ApiCharge> => {
      const response = await axiosInstance.get<ApiEnvelope<ApiCharge>>(
        ENDPOINTS.CHARGES.BY_ID(id)
      );
      return unwrapData(response);
    },

    create: async (data: CreateChargePayload): Promise<ApiCharge> => {
      const response = await axiosInstance.post<ApiEnvelope<ApiCharge>>(
        ENDPOINTS.CHARGES.BASE,
        data
      );
      return unwrapData(response);
    },

    update: async (id: string, data: UpdateChargePayload): Promise<ApiCharge> => {
      const response = await axiosInstance.patch<ApiEnvelope<ApiCharge>>(
        ENDPOINTS.CHARGES.BY_ID(id),
        data
      );
      return unwrapData(response);
    },

    delete: async (id: string): Promise<void> => {
      await axiosInstance.delete(ENDPOINTS.CHARGES.BY_ID(id));
    },

    getVehicleTypes: async (): Promise<string[]> => {
      const response = await axiosInstance.get<ApiEnvelope<string[]>>(
        ENDPOINTS.CHARGES.VEHICLE_TYPES,
      );
      return unwrapData(response);
    },

    getCategoriesByVehicleType: async (
      type: string,
    ): Promise<ApiChargeCategory[]> => {
      const response = await axiosInstance.get<ApiEnvelope<ApiChargeCategory[]>>(
        ENDPOINTS.CHARGES.CATEGORIES_BY_VEHICLE_TYPE,
        { params: { type } },
      );
      return unwrapData(response);
    },
  },
  paymentTypes: {
    getAll: async (params?: PaymentTypeListParams): Promise<PaginatedResult<ApiPaymentType>> => {
      const response = await axiosInstance.get<ApiEnvelope<ApiPaymentType[]>>(
        ENDPOINTS.PAYMENT_TYPES.BASE,
        { params }
      );
      return unwrapPaginated(response);
    },

    getById: async (id: string): Promise<ApiPaymentType> => {
      const response = await axiosInstance.get<ApiEnvelope<ApiPaymentType>>(
        ENDPOINTS.PAYMENT_TYPES.BY_ID(id)
      );
      return unwrapData(response);
    },

    create: async (data: CreatePaymentTypePayload): Promise<ApiPaymentType> => {
      const response = await axiosInstance.post<ApiEnvelope<ApiPaymentType>>(
        ENDPOINTS.PAYMENT_TYPES.BASE,
        data
      );
      return unwrapData(response);
    },

    update: async (id: string, data: UpdatePaymentTypePayload): Promise<ApiPaymentType> => {
      const response = await axiosInstance.patch<ApiEnvelope<ApiPaymentType>>(
        ENDPOINTS.PAYMENT_TYPES.BY_ID(id),
        data
      );
      return unwrapData(response);
    },

    delete: async (id: string): Promise<void> => {
      await axiosInstance.delete(ENDPOINTS.PAYMENT_TYPES.BY_ID(id));
    },
  },
  tests: {
    getAll: async (params?: TestListParams): Promise<PaginatedResult<ApiTest>> => {
      const response = await axiosInstance.get<ApiEnvelope<ApiTest[]>>(
        ENDPOINTS.TESTS.BASE,
        { params }
      );
      return unwrapPaginated(response);
    },

    getById: async (id: string): Promise<ApiTest> => {
      const response = await axiosInstance.get<ApiEnvelope<ApiTest>>(
        ENDPOINTS.TESTS.BY_ID(id)
      );
      return unwrapData(response);
    },

    create: async (data: CreateTestPayload): Promise<ApiTest> => {
      const response = await axiosInstance.post<ApiEnvelope<ApiTest>>(
        ENDPOINTS.TESTS.BASE,
        data
      );
      return unwrapData(response);
    },

    update: async (id: string, data: UpdateTestPayload): Promise<ApiTest> => {
      const response = await axiosInstance.patch<ApiEnvelope<ApiTest>>(
        ENDPOINTS.TESTS.BY_ID(id),
        data
      );
      return unwrapData(response);
    },

    delete: async (id: string): Promise<void> => {
      await axiosInstance.delete(ENDPOINTS.TESTS.BY_ID(id));
    },
  },
  chargeCategories: {
    getAll: async (params?: ChargeCategoryListParams): Promise<PaginatedResult<ApiChargeCategory>> => {
      try {
        const response = await axiosInstance.get<ApiEnvelope<ApiChargeCategory[]>>(
          ENDPOINTS.CHARGE_CATEGORIES.BASE,
          { params }
        );
        return unwrapPaginated(response);
      } catch (err) {
        console.warn('Backend endpoint not found, returning empty dataset:', err);
        const pageNum = params?.page || 1;
        const limitNum = params?.limit || 10;
        return {
          data: [],
          meta: {
            total: 0,
            page: pageNum,
            limit: limitNum,
            totalPages: 1,
            hasNextPage: false,
            hasPreviousPage: false,
          }
        };
      }
    },

    getById: async (id: string): Promise<ApiChargeCategory> => {
      const response = await axiosInstance.get<ApiEnvelope<ApiChargeCategory>>(
        ENDPOINTS.CHARGE_CATEGORIES.BY_ID(id)
      );
      return unwrapData(response);
    },

    create: async (data: CreateChargeCategoryPayload): Promise<ApiChargeCategory> => {
      const response = await axiosInstance.post<ApiEnvelope<ApiChargeCategory>>(
        ENDPOINTS.CHARGE_CATEGORIES.BASE,
        data
      );
      return unwrapData(response);
    },

    update: async (id: string, data: UpdateChargeCategoryPayload): Promise<ApiChargeCategory> => {
      const response = await axiosInstance.patch<ApiEnvelope<ApiChargeCategory>>(
        ENDPOINTS.CHARGE_CATEGORIES.BY_ID(id),
        data
      );
      return unwrapData(response);
    },

    delete: async (id: string): Promise<void> => {
      await axiosInstance.delete(ENDPOINTS.CHARGE_CATEGORIES.BY_ID(id));
    },
  },
};
