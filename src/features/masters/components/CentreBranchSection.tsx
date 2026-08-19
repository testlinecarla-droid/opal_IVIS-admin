'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, TriangleAlert, X } from 'lucide-react';
import { queryKeys } from '@/lib/queryKeys';
import { useAuth } from '@/features/auth/components/AuthProvider';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { onlineAppointmentService } from '@/features/online-appointments/api/online-appointments.api';
import type { ApiBranchVerification } from '@/features/online-appointments/types';

interface CentreBranchSectionProps {
  centreId: string;
  /** Selected branch code, owned by the centre form so it saves with it. */
  value: string;
  onChange: (branchCode: string) => void;
  readOnly: boolean;
}

/**
 * Branch selector for a centre.
 *
 * The branch code is the provider's identifier for this centre — distinct from
 * the IVIS centre code, and not derivable from it. It is chosen from the
 * provider's live directory rather than typed, so it cannot be mistyped.
 *
 * Authentication uses a single global server key, so switching branches is
 * just changing a value: there is no per-branch credential to swap, and
 * therefore no need to unlink before re-selecting. Choosing "None" clears the
 * link. The change is saved with the rest of the centre form.
 */
export const CentreBranchSection: React.FC<CentreBranchSectionProps> = ({
  centreId,
  value,
  onChange,
  readOnly,
}) => {
  const { user } = useAuth();
  const isSuperAdmin = user?.access_scope === 'global';
  const branchesQuery = useQuery({
    queryKey: queryKeys.onlineAppointments.branchOptions(centreId || 'new'),
    queryFn: () => onlineAppointmentService.listBranches(centreId || undefined),
    // Only a Super Admin can change this, so nobody else triggers the
    // provider call that backs the picker.
    enabled: isSuperAdmin,
    staleTime: 60 * 1000,
  });

  // Only meaningful for an existing, already-linked centre — a lane mapping
  // cannot drift before one exists.
  const statusQuery = useQuery({
    queryKey: queryKeys.onlineAppointments.branchStatus(centreId),
    queryFn: () => onlineAppointmentService.getBranchStatus(centreId),
    enabled: Boolean(centreId) && Boolean(value),
    staleTime: 30 * 1000,
  });

  const branches = branchesQuery.data ?? [];
  const selected = branches.find((b) => b.branch_code === value);

  // A branch belongs to one centre only, so one already held elsewhere is not
  // offered — the API refuses it anyway, and listing it would only turn into a
  // conflict on save. The current link stays in the list even if the server
  // reports it as taken, so the field can still render its own value.
  const selectableBranches = branches.filter(
    (b) => b.selectable || b.branch_code === value,
  );
  const takenBranches = branches.filter(
    (b) => !b.selectable && b.branch_code !== value,
  );

  const options = [
    { label: 'Not linked', value: '' },
    ...selectableBranches.map((b) => ({
      label: `${b.branch_code} — ${b.name}`,
      value: b.branch_code,
    })),
  ];

  const drift = statusQuery.data?.drift ?? [];

  return (
    <div className="space-y-2">
      <label className="text-[13px] font-medium text-[#344054]">
        Appointment branch
      </label>

      {readOnly || !isSuperAdmin ? (
        <div className="rounded-xl border border-[#d0d5dd] bg-neutral-50 px-3.5 py-2.5 text-[14px] text-[#101828]">
          {value ? `${value}${selected ? ` — ${selected.name}` : ''}` : 'Not linked'}
        </div>
      ) : (
        <CustomSelect
          label={
            branchesQuery.isLoading
              ? 'Loading branches…'
              : value
                ? `${value}${selected ? ` — ${selected.name}` : ''}`
                : 'Not linked'
          }
          options={options}
          value={value}
          onChange={onChange}
          disabled={branchesQuery.isLoading || branchesQuery.isError}
        />
      )}

      <p className="text-[12px] text-gray-400">
        The provider&apos;s code for this centre. Its lanes map onto this
        centre&apos;s lines when saved.
        {!isSuperAdmin && ' Only a Super Admin can change it.'}
      </p>

      {/* Named rather than silently omitted: without this the operator only
          sees a branch missing from the list and cannot tell why. */}
      {isSuperAdmin && !readOnly && takenBranches.length > 0 && (
        <p className="text-[12px] text-gray-400">
          Not listed, already mapped to another centre:{' '}
          {takenBranches
            .map((b) => `${b.branch_code} (${b.taken_by_centre_code})`)
            .join(', ')}
          . Unlink it there first to move it.
        </p>
      )}

      {branchesQuery.isError && (
        <p className="text-[12px] text-red-600">
          Could not read the branch directory. Check that the appointment
          provider is reachable and configured on the server.
        </p>
      )}

      {drift.length > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
          <TriangleAlert size={15} className="mt-0.5 shrink-0 text-amber-600" />
          <ul className="list-inside list-disc text-[12px] text-amber-700">
            {drift.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

/** Lane-to-line mapping preview, shown after a save reports its result. */
export const LaneMappingSummary: React.FC<{
  verification: ApiBranchVerification;
}> = ({ verification }) => (
  <div className="space-y-1">
    {verification.lane_mappings.map((mapping) => (
      <div
        key={mapping.lane_id}
        className="flex items-center justify-between text-[12px]"
      >
        <span className="text-gray-700">
          {mapping.lane_id}{' '}
          <span className="text-gray-400">({mapping.lane_name})</span>
        </span>
        {mapping.matched ? (
          <span className="flex items-center gap-1 text-emerald-600">
            <Check size={12} />
            {mapping.line_code}
          </span>
        ) : (
          <span className="flex items-center gap-1 text-amber-600">
            <X size={12} />
            no line
          </span>
        )}
      </div>
    ))}
  </div>
);
