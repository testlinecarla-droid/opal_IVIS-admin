'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/apiResponse';
import { queryKeys } from '@/lib/queryKeys';
import { onlineAppointmentService } from '../api/online-appointments.api';
import type { ApiBranchVerification, LinkBranchPayload } from '../types';

/**
 * Branch linking for a centre. The operator picks a branch from the live
 * directory, previews how its lanes map onto the centre's lines, then confirms.
 *
 * Authentication uses a single global server key, so no credential is entered
 * here — the choice is only WHICH branch this centre is.
 */
export function useBranchLink(centreId: string) {
  const queryClient = useQueryClient();

  const verify = useMutation<ApiBranchVerification, unknown, LinkBranchPayload>({
    mutationFn: (payload) =>
      onlineAppointmentService.verifyBranch(centreId, payload),
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Could not verify the branch'));
    },
  });

  const link = useMutation<ApiBranchVerification, unknown, LinkBranchPayload>({
    mutationFn: (payload) =>
      onlineAppointmentService.linkBranch(centreId, payload),
    onSuccess: (result) => {
      const mapped = result.lane_mappings.filter((m) => m.matched).length;
      toast.success(
        `Linked to ${result.branch_code} — ${mapped} of ${result.lanes.length} lanes mapped`,
      );
      void queryClient.invalidateQueries({
        queryKey: queryKeys.onlineAppointments.all,
      });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Could not link the branch'));
    },
  });

  const unlink = useMutation<void, unknown, void>({
    mutationFn: () => onlineAppointmentService.unlinkBranch(centreId),
    onSuccess: () => {
      toast.success('Centre unlinked from its appointment branch');
      void queryClient.invalidateQueries({
        queryKey: queryKeys.onlineAppointments.all,
      });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Could not unlink the branch'));
    },
  });

  return { verify, link, unlink };
}
