import { useCallback, useEffect, useState } from 'react';
import { masterService } from '@/features/masters/api/masters.api';
import type { ApiAdminPc } from '@/types/admin-pc.interface';
import type { ApiCamera } from '@/types/camera.interface';
import type { ApiCentre } from '@/types/center.interface';
import type { ApiLine } from '@/types/line.interface';
import type { ApiPayment } from '@/types/payment.interface';

export type MasterLookupKey = 'centres' | 'lines' | 'cameras' | 'adminPcs' | 'payments';

const ALL_LOOKUPS: MasterLookupKey[] = [
  'centres',
  'lines',
  'cameras',
  'adminPcs',
  'payments',
];

/** Stable references for hook callers — avoids infinite refetch from inline arrays. */
export const MASTER_LOOKUP_PRESETS = {
  appointments: ['centres', 'lines', 'cameras'] as const satisfies readonly MasterLookupKey[],
  jobs: ['centres', 'lines', 'adminPcs'] as const satisfies readonly MasterLookupKey[],
  anpr: ['cameras', 'lines'] as const satisfies readonly MasterLookupKey[],
  payments: ALL_LOOKUPS,
} as const;

export interface UseMasterLookupsOptions {
  include?: readonly MasterLookupKey[];
}

export function useMasterLookups(options?: UseMasterLookupsOptions) {
  const includeKey = options?.include?.join(',') ?? ALL_LOOKUPS.join(',');

  const [centres, setCentres] = useState<ApiCentre[]>([]);
  const [lines, setLines] = useState<ApiLine[]>([]);
  const [cameras, setCameras] = useState<ApiCamera[]>([]);
  const [adminPcs, setAdminPcs] = useState<ApiAdminPc[]>([]);
  const [paymentModes, setPaymentModes] = useState<ApiPayment[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const load = useCallback(async () => {
    const include = new Set(
      includeKey.split(',').filter(Boolean) as MasterLookupKey[],
    );

    setIsLoading(true);
    try {
      const tasks: Promise<void>[] = [];

      if (include.has('centres')) {
        tasks.push(
          masterService.centres.getAll({ nonPaginated: true }).then((c) => {
            setCentres(c.data);
          }),
        );
      }
      if (include.has('lines')) {
        tasks.push(
          masterService.lines.getAll({ nonPaginated: true }).then((l) => {
            setLines(l.data);
          }),
        );
      }
      if (include.has('cameras')) {
        tasks.push(
          masterService.cameras.getAll({ limit: 500, page: 1 }).then((cam) => {
            setCameras(cam.data);
          }),
        );
      }
      if (include.has('adminPcs')) {
        tasks.push(
          masterService.pcs.getAll({ limit: 1000, page: 1 }).then((apc) => {
            setAdminPcs(apc.data);
          }),
        );
      }
      if (include.has('payments')) {
        tasks.push(
          masterService.paymentTypes.getAll({ limit: 500, page: 1 }).then((pay) => {
            const mapped: ApiPayment[] = pay.data.map((item) => ({
              id: item.id,
              payment_id: item.payment_type_id,
              name: item.name,
              code: item.code,
              status: item.status,
              created_at: item.created_at,
              updated_at: item.updated_at,
            }));
            setPaymentModes(mapped);
          }),
        );
      }

      await Promise.all(tasks);
    } finally {
      setIsLoading(false);
    }
  }, [includeKey]);

  useEffect(() => {
    void load();
  }, [load]);

  return { centres, lines, cameras, adminPcs, paymentModes, isLoading, reload: load };
}
