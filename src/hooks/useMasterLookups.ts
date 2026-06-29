import { useCallback, useEffect, useState } from 'react';

import { MasterLookupKey } from '@/enum/common.enum';
import type { ApiLine } from '@/types/line.interface';
import type { ApiCentre } from '@/types/center.interface';
import type { ApiCamera } from '@/types/camera.interface';
import type { ApiPayment } from '@/types/payment.interface';
import type { ApiAdminPc } from '@/types/admin-pc.interface';

import { masterService } from '@/features/masters/api/masters.api';

const ALL_LOOKUPS: readonly MasterLookupKey[] = Object.values(MasterLookupKey);

/** Stable references for hook callers — avoids infinite refetch from inline arrays. */
export const MASTER_LOOKUP_PRESETS = {
  appointments: [MasterLookupKey.Center, MasterLookupKey.Lines, MasterLookupKey.Cameras] as const,
  jobs: [MasterLookupKey.Center, MasterLookupKey.Lines, MasterLookupKey.AdminPcs] as const,
  anpr: [MasterLookupKey.Cameras, MasterLookupKey.Lines] as const,
  payments: ALL_LOOKUPS,
} as const;

export function useMasterLookups(options?: { include?: readonly MasterLookupKey[]; }) {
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

      if (include.has(MasterLookupKey.Center)) {
        tasks.push(
          masterService.centres.getAll({ nonPaginated: true }).then((c) => {
            setCentres(c.data);
          }),
        );
      }
      if (include.has(MasterLookupKey.Lines)) {
        tasks.push(
          masterService.lines.getAll({ nonPaginated: true }).then((l) => {
            setLines(l.data);
          }),
        );
      }
      if (include.has(MasterLookupKey.Cameras)) {
        tasks.push(
          masterService.cameras.getAll({ limit: 500, page: 1 }).then((cam) => {
            setCameras(cam.data);
          }),
        );
      }
      if (include.has(MasterLookupKey.AdminPcs)) {
        tasks.push(
          masterService.pcs.getAll({ limit: 1000, page: 1 }).then((apc) => {
            setAdminPcs(apc.data);
          }),
        );
      }
      if (include.has(MasterLookupKey.Payments)) {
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
