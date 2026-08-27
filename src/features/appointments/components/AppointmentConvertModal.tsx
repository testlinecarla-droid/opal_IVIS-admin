'use client';

import { toast } from 'sonner';
import { AlertTriangle, ArrowRight, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import React, { useEffect, useMemo, useState } from 'react';

import { StatusBadge } from '@/components/ui/StatusBadge';
import type { AppointmentListRow } from '@/features/appointments/types';
import type { UpdateAppointmentPayload } from '@/types/appointment.interface';
import type { ApiJob } from '@/types/job.interface';
import { useQuery } from '@tanstack/react-query';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { useMasterLookups } from '@/hooks/useMasterLookups';
import { MasterLookupKey } from '@/enum/common.enum';
import { queryKeys } from '@/lib/queryKeys';
import { useAuth } from '@/features/auth/components/AuthProvider';
import { appointmentService as appointmentsApi } from '@/features/appointments/api/appointments.api';
import { formatEnumLabel, formatVehicleType } from '@/utils/format';
import { isValidMulkiyaId, maskMulkiyaId } from '@/utils/validators';

interface AppointmentConvertModalProps {
  open: boolean;
  row: AppointmentListRow | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSave: (
    id: string,
    payload: UpdateAppointmentPayload
  ) => Promise<{ ok: boolean; error?: string }>;
  onConvert: (
    id: string,
    assignment: { line_id: string; assigned_user_id: string }
  ) => Promise<ApiJob | null>;
  /** Closes this modal and opens the job it just created. */
  onDone: (job: ApiJob) => void;
}

const LINE_LOOKUP = [MasterLookupKey.Center, MasterLookupKey.Lines] as const;

const fieldLabel = 'block text-[13px] font-semibold text-slate-700 mb-1.5';
// A disabled field has to look disabled, not just refuse to take a keystroke:
// this screen locks the whole form once nothing is left to enter, so the grey
// ground is what tells the operator it is a review rather than a broken form.
const baseInput =
  'w-full bg-white border text-[#101828] text-sm rounded-xl px-3.5 py-2.5 placeholder-slate-400 focus:outline-none focus:ring-1 transition-all shadow-sm disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500 disabled:shadow-none';
const okInput = 'border-[#D0D5DD] focus:border-slate-500 focus:ring-slate-500/20';
const errInput = 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20';

const Req = () => <span className="text-rose-500">*</span>;

// Matches the master drawers: a red-outlined Cancel, so a destructive exit
// reads the same everywhere in the app.
const cancelBtn =
  'px-6 py-2.5 border border-red-500 text-red-500 hover:bg-red-50 font-semibold text-sm rounded-xl transition-all cursor-pointer disabled:opacity-60';
/**
 * What a field has to satisfy before this appointment can be saved.
 *
 * Defined once because the two places that ask drifted apart: the completeness
 * check that decides which button to offer asked only whether the phone boxes
 * were non-empty, while the save enforced eight digits. A driver phone of "1"
 * therefore read as complete, and the screen offered Convert to Job for a value
 * the save was always going to refuse.
 */
const PHONE_PATTERN = /^\d{8}$/;

const primaryBtn =
  'flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60';

/** One labelled value in the read-only summary. */
const Row: React.FC<{ label: string; value?: React.ReactNode }> = ({ label, value }) => (
  <div className="flex items-start justify-between gap-4 py-1.5">
    <span className="text-[12.5px] text-slate-500">{label}</span>
    <span className="text-[13px] font-medium text-slate-900 text-right">
      {value || '—'}
    </span>
  </div>
);

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => (
  <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5">
    <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">
      {title}
    </p>
    <div className="divide-y divide-slate-200/70">{children}</div>
  </div>
);

/**
 * Customer details → summary → convert, in one modal.
 *
 * Previously these were two disconnected dialogs: a form, then a bare "Yes,
 * Convert" confirmation with no view of what was about to be created. Job
 * creation locks the appointment and is not undoable from this screen, so the
 * middle step exists to let the operator check the details they just entered
 * against the vehicle in front of them before committing.
 *
 * The customer step is also usable on its own — an operator often takes details
 * before the car arrives, and Save & Close records them without converting.
 */
export const AppointmentConvertModal: React.FC<AppointmentConvertModalProps> = ({
  open,
  row,
  isSubmitting,
  onClose,
  onSave,
  onConvert,
  onDone,
}) => {
  const [lineId, setLineId] = useState('');
  const [assignedUserId, setAssignedUserId] = useState('');
  const { user: signedInUser } = useAuth();

  /**
   * Choosing the lane is an administrator's job.
   *
   * A centre admin sees the whole floor and may need to reroute — a lane down
   * for maintenance, or one with nobody mapped to it. An inspector works the
   * lane they are mapped to; letting them move a car onto a colleague's lane
   * would send the IN file to the wrong Admin PC and bring the OUT file back
   * against the wrong inspection.
   */
  const isLineAdmin =
    signedInUser?.access_scope === 'global' || signedInUser?.is_center_admin === true;

  // Lines belong to the appointment's centre, so the picker never offers a lane
  // at a different site. An inspector is narrowed again to their own mappings.
  const { centres, lines: allLines } = useMasterLookups({ include: LINE_LOOKUP });
  const lines = useMemo(() => {
    const atCentre = allLines.filter(
      (l) => !row?.raw.centre_id || l.centre_id === row.raw.centre_id
    );
    if (isLineAdmin) return atCentre;
    const own = signedInUser?.line_ids ?? [];
    // No mappings recorded is a configuration gap, not a reason to show an
    // empty picker — fall back to the centre's lanes and let the convert gate
    // refuse if the choice is wrong.
    return own.length > 0 ? atCentre.filter((l) => own.includes(l.id)) : atCentre;
  }, [allLines, row, isLineAdmin, signedInUser?.line_ids]);

  /**
   * Settled rather than asked: the lane the camera saw, or — when the vehicle
   * has not been captured yet — the inspector's own lane, provided they have
   * exactly one. Only an admin, or an inspector mapped to several lanes, is
   * given the picker.
   */
  const lineIsAChoice = isLineAdmin || lines.length > 1;

  // The summary reads this rather than the appointment's stored line, so it
  // reflects the selection even before the save lands.
  const selectedLineLabel = useMemo(() => {
    const match = lines.find((l) => l.id === lineId);
    return match ? `${match.code} — ${match.name}` : '';
  }, [lines, lineId]);

  /**
   * Who the job is assigned to.
   *
   * The chain is already deterministic: the ANPR capture names the camera, the
   * camera is wired to a line, and the line has inspectors mapped to it. So the
   * question is only worth asking when it has more than one answer.
   *
   *   - The signed-in user is themselves on this line -> it is theirs. No picker.
   *   - Exactly one inspector on the line -> that is the answer. No picker.
   *   - Several, and the operator is not one of them (a centre admin) -> ask.
   */
  const { data: lineUsers = [], isLoading: usersLoading } = useQuery({
    queryKey: queryKeys.appointments.lineUsers(lineId),
    queryFn: () => appointmentsApi.getLineUsers(lineId),
    enabled: Boolean(lineId),
    staleTime: 60 * 1000,
  });
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [mulkiyaId, setMulkiyaId] = useState('');
  const [chassisNo, setChassisNo] = useState('');
  // Until the operator edits it by hand, the driver name mirrors the owner.
  const [driverNameEdited, setDriverNameEdited] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [converting, setConverting] = useState(false);

  /**
   * Which of these fields ROP has already answered.
   *
   * ROP is the register: where it has a value, that value is the truth and the
   * box is read-only. Anything reception typed that disagrees is overwritten on
   * open rather than reconciled — a mismatch means somebody mistyped, not that
   * there are two valid answers.
   *
   * Driver name and phone are absent on purpose. ROP records the owner, not
   * whoever is driving today, so those stay the operator's to fill.
   */
  const ropFacts = useMemo(() => {
    const rop = row?.raw.ropVerification;
    if (!rop || rop.fetch_status !== 'Fetched') {
      return { ownerName: '', ownerPhone: '', mulkiyaId: '', chassisNo: '' };
    }
    // A value is only authoritative if this screen would accept it. ROP holding
    // a malformed Mulkiya or a phone that is not eight digits is possible, and
    // taking it as truth would lock a read-only box around something the
    // convert gate then refuses — an operator with no way forward. Those fall
    // back to being the operator's to fix.
    const phone = rop.owner_phone?.replace(/\D/g, '') ?? '';
    const mulkiya = maskMulkiyaId(rop.mulkiya_id?.trim() ?? '');
    return {
      ownerName: rop.owner_name?.trim() ?? '',
      ownerPhone: phone.length === 8 ? phone : '',
      mulkiyaId: isValidMulkiyaId(mulkiya) ? mulkiya : '',
      chassisNo: rop.chassis_no?.trim() ?? '',
    };
  }, [row]);

  useEffect(() => {
    if (!open || !row) return;
    const c = row.raw.customer;
    // ROP first on every field it answers — see ropFacts. Where it is silent,
    // fall back to what is on the customer record.
    const owner = ropFacts.ownerName || c?.owner_name || '';
    const drv = c?.driver_name ?? '';
    setCustomerName(owner);
    setCustomerPhone(ropFacts.ownerPhone || c?.owner_phone_number || '');
    setDriverName(drv || owner);
    setDriverPhone(c?.driver_phone_number ?? '');
    setMulkiyaId(ropFacts.mulkiyaId || c?.mulkiya_id || '');
    // ROP fills this on arrival; blank when ROP had no chassis for the plate,
    // in which case the operator supplies it before the job can be raised.
    setChassisNo(
      ropFacts.chassisNo || c?.chassis_no || row.raw.vehicleRecord?.chassis_no || ''
    );
    setDriverNameEdited(!!drv && drv !== owner);
    setShowErrors(false);
    setConverting(false);
    // The car physically arrived on a lane, and the capture recorded which —
    // pre-select it so the operator confirms rather than picks blind. The
    // capture is the fallback because it is the evidence: a walk-in raised at
    // reception carries no lane of its own, but the camera that read the plate
    // is mapped to exactly one.
    setLineId(row.raw.line_id ?? row.raw.anprCapture?.line_id ?? '');
    setAssignedUserId('');
  }, [open, row, ropFacts]);

  const handleCustomerName = (value: string) => {
    setCustomerName(value);
    if (!driverNameEdited) setDriverName(value);
  };

  const missing = useMemo(
    () => ({
      customerName: !customerName.trim(),
      customerPhone: !PHONE_PATTERN.test(customerPhone.trim()),
      driverName: !driverName.trim(),
      driverPhone: !PHONE_PATTERN.test(driverPhone.trim()),
      mulkiyaId: !isValidMulkiyaId(mulkiyaId.trim()),
      chassisNo: !chassisNo.trim(),
    }),
    [customerName, customerPhone, driverName, driverPhone, mulkiyaId, chassisNo]
  );

  const cls = (isMissing: boolean) =>
    `${baseInput} ${showErrors && isMissing ? errInput : okInput}`;

  /**
   * Every required detail is already on the record, so this screen has nothing
   * left to collect — it is a review before converting.
   *
   * Walk-ins arrive here complete: reception took the details and the payment,
   * and the ANPR path fills the rest from ROP. When that holds the customer
   * fields go read-only and "Save & Close" disappears, because saving what is
   * already saved is a button that does nothing. Anything still missing keeps
   * them editable — that is the case Save & Close exists for.
   *
   * Line and assignee are deliberately NOT covered by this. They are the
   * decision this screen exists to make, not details captured earlier — and
   * locking the line stranded an operator whose pre-filled lane had no
   * inspectors mapped to it, with the warning telling them to pick another and
   * the picker refusing to open.
   */
  const detailsComplete = useMemo(() => !Object.values(missing).some(Boolean), [missing]);

  // Fill the lane as soon as it is knowable. The capture's line already lands
  // via the reset effect; this covers the vehicle that has not arrived yet,
  // where an inspector's single mapped lane is the only sensible answer.
  useEffect(() => {
    if (lineId || lineIsAChoice) return;
    if (lines.length === 1) setLineId(lines[0].id);
  }, [lineId, lineIsAChoice, lines]);

  /** Whether a camera actually put this vehicle on a lane. */
  const lineFromCapture = Boolean(row?.raw.line_id ?? row?.raw.anprCapture?.line_id);

  /**
   * The centre this visit belongs to.
   *
   * The appointment names one directly for a booking raised at a centre. A row
   * that came in off a camera may not, so it is resolved through the lane
   * instead — a line belongs to exactly one centre, so the lane answers the
   * question the appointment left blank.
   */
  const centreLabel = useMemo(() => {
    if (row?.center && row.center !== '—') return row.center;
    const line = allLines.find((l) => l.id === lineId);
    const centreId = row?.raw.centre_id ?? line?.centre_id;
    if (!centreId) return '—';
    return centres.find((c) => c.id === centreId)?.centre_name ?? '—';
  }, [row, allLines, lineId, centres]);

  /** The signed-in user, when they are one of this line's inspectors. */
  const selfOnLine = useMemo(
    () => lineUsers.find((u) => u.id === signedInUser?.id) ?? null,
    [lineUsers, signedInUser?.id]
  );

  /** Only worth asking when the answer is not already determined. */
  const assigneeIsAChoice = !selfOnLine && lineUsers.length > 1;

  const resolvedAssignee = useMemo(
    () => lineUsers.find((u) => u.id === assignedUserId) ?? null,
    [lineUsers, assignedUserId]
  );

  // Settle the assignment whenever the line's inspectors resolve to a single
  // answer, so the operator is never asked a question with one option.
  useEffect(() => {
    if (assigneeIsAChoice) return;
    const only = selfOnLine ?? (lineUsers.length === 1 ? lineUsers[0] : null);
    if (only && assignedUserId !== only.id) setAssignedUserId(only.id);
  }, [assigneeIsAChoice, selfOnLine, lineUsers, assignedUserId]);

  if (!open || !row) return null;

  /** Shared by both "Save & Close" and "Next": validates, then persists. */
  const persist = async (): Promise<boolean> => {
    setShowErrors(true);

    // Names are free text — see the DTO. Being present is the only constraint;
    // what a customer calls themselves is not ours to reject.
    const owner = customerName.trim();
    const drv = driverName.trim();
    if (!owner || !drv) {
      toast.error('Please fill all required fields.');
      return false;
    }

    // The specific complaints come before the general one, so a malformed
    // phone is named rather than lumped in with an empty box.
    const ownerPhone = customerPhone.trim();
    if (!PHONE_PATTERN.test(ownerPhone)) {
      toast.error(
        'Customer / Owner Phone Number must be exactly 8 digits (e.g. 91234567).'
      );
      return false;
    }
    const drvPhone = driverPhone.trim();
    if (!PHONE_PATTERN.test(drvPhone)) {
      toast.error('Driver Phone must be exactly 8 digits (e.g. 91234567).');
      return false;
    }
    const mulkiya = mulkiyaId.trim();
    if (!isValidMulkiyaId(mulkiya)) {
      toast.error('Mulkiya ID must have 10 digits and 1 letter (e.g. 1234567890A).');
      return false;
    }
    const chassis = chassisNo.trim();
    if (!chassis) {
      toast.error('Chassis / VIN number is required.');
      return false;
    }

    const res = await onSave(row.id, {
      customer_name: owner,
      customer_phone: ownerPhone,
      driver_name: drv,
      driver_phone: drvPhone,
      mulkiya_id: mulkiya,
      chassis_no: chassis,
    });
    if (!res.ok) {
      toast.error(res.error || 'Failed to save customer details.');
      return false;
    }
    return true;
  };

  const handleSaveOnly = async () => {
    if (await persist()) {
      toast.success('Customer details saved — ready to convert to job.');
      onClose();
    }
  };

  /**
   * Save everything, create the job, then hand off.
   *
   * Customer details and the chosen lane are persisted first and separately.
   * The line in particular has to land on the appointment rather than travel
   * only in the convert call: a conversion the backend refuses — no ANPR
   * capture yet, ROP still pending — would otherwise lose the selection the
   * moment the modal closed.
   *
   * On success there is no confirmation step. onDone closes this and opens the
   * job, which is where the operator was going anyway; a panel saying the job
   * exists, with a button to go and look at it, is a click in the way.
   */
  const handleConvert = async () => {
    setConverting(true);
    try {
      if (!(await persist())) return;

      const lineSaved = await onSave(row.id, { line_id: lineId });
      if (!lineSaved.ok) {
        toast.error(lineSaved.error || 'Failed to save the selected line.');
        return;
      }

      const job = await onConvert(row.id, {
        line_id: lineId,
        assigned_user_id: assignedUserId,
      });
      // A failed conversion leaves the form on screen so the operator can
      // retry — the error toast is raised by the caller.
      if (job) onDone(job);
    } finally {
      setConverting(false);
    }
  };

  const busy = isSubmitting || converting;

  // A job records an inspection of a car that is here and verified. The backend
  // enforces both, but finding out at the final click is a poor way to learn
  // it — so the same two conditions are shown up front and the button is
  // disabled until they hold.
  const hasArrived = Boolean(row.raw.anpr_capture_id);
  const ropStatus = row.raw.ropVerification?.fetch_status;
  const ropFetched = ropStatus === 'Fetched';

  const blockedReason = !hasArrived
    ? 'The vehicle has not been captured at a lane yet. Convert once the ANPR reading arrives.'
    : ropStatus === 'Failed'
      ? 'ROP verification failed for this vehicle. Resolve it before converting to a job.'
      : !ropFetched
        ? 'ROP verification is still pending. Convert once it completes.'
        : null;

  /**
   * The same state in three words, for the header.
   *
   * The full sentence goes in the tooltip. Set beside the title it wrapped to
   * three lines and read as an error, when all it says is that the system is
   * waiting for something it will get on its own.
   */
  const blockedLabel = !hasArrived
    ? 'Vehicle Not Captured'
    : ropStatus === 'Failed'
      ? 'ROP verification failed'
      : !ropFetched
        ? 'ROP verification pending'
        : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px]">
      <div className="max-h-[92vh] w-[min(78rem,96vw)] overflow-y-auto rounded-xl border border-neutral-200 bg-white p-6 shadow-[4px_4px_0px_0px_#D6D6D6]">
        {/* The blocker sits beside the title, where the header is otherwise
            empty. At the foot of the summary it meant reading the whole form
            before finding out the convert button could not fire yet. */}
        <div className="mb-4 flex items-center justify-between gap-6">
          <h3 className="flex items-baseline gap-2.5 text-[18px] font-bold text-slate-900">
            Convert to Job
            {row.vehicle !== '—' && (
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-[14px] font-semibold tracking-wide text-slate-700">
                {row.vehicle}
              </span>
            )}
          </h3>

          {blockedLabel && (
            <span
              title={`${blockedReason} Everything else is saved — reopen this once it clears.`}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[12.5px] font-semibold text-amber-700"
            >
              {/* Pulsing rather than an alert icon: this is a wait, not a
                  failure — the same halo the queue uses for a live state. */}
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-amber-500" />
              </span>
              {blockedLabel}
            </span>
          )}
        </div>

        {/* One screen, not a wizard. Every field here is known before the
            operator starts — the customer came from ROP, the lane came from
            the capture — so stepping through them only hid what was already
            decided and made the summary a re-read of the previous two pages. */}
        <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-3">
            <h4 className="text-[11.5px] font-bold uppercase tracking-[0.09em] text-slate-400">
              Customer
            </h4>
            {showErrors && Object.values(missing).some(Boolean) && (
              <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] font-medium text-amber-700">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Some required details are missing — please complete the highlighted
                fields.
              </div>
            )}

            {/* Name and phone pair across two columns: the extra width buys a
                shorter form rather than a taller one, so the whole step stays
                visible without scrolling. */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-4">
              <div>
                <label className={fieldLabel}>
                  Customer / Owner Name <Req />
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => handleCustomerName(e.target.value)}
                  placeholder="e.g. Ahmed Al Said"
                  className={cls(missing.customerName)}
                  disabled={busy || detailsComplete || Boolean(ropFacts.ownerName)}
                  autoFocus
                />
              </div>

              <div>
                <label className={fieldLabel}>
                  Customer / Owner Phone <Req />
                </label>
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '');
                    if (val.length <= 8) setCustomerPhone(val);
                  }}
                  placeholder="Enter phone"
                  className={cls(missing.customerPhone)}
                  disabled={busy || detailsComplete || Boolean(ropFacts.ownerPhone)}
                />
              </div>

              <div>
                <label className={fieldLabel}>
                  Driver Name <Req />
                </label>
                <input
                  type="text"
                  value={driverName}
                  onChange={(e) => {
                    setDriverNameEdited(true);
                    setDriverName(e.target.value);
                  }}
                  placeholder="Enter driver name"
                  className={cls(missing.driverName)}
                  disabled={busy || detailsComplete}
                />
              </div>

              <div>
                <label className={fieldLabel}>
                  Driver Phone <Req />
                </label>
                <input
                  type="text"
                  value={driverPhone}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '');
                    if (val.length <= 8) setDriverPhone(val);
                  }}
                  placeholder="Enter driver phone"
                  className={cls(missing.driverPhone)}
                  disabled={busy || detailsComplete}
                />
              </div>

              <div>
                <label className={fieldLabel}>
                  Mulkiya ID <Req />
                </label>
                <input
                  type="text"
                  value={mulkiyaId}
                  onChange={(e) => setMulkiyaId(maskMulkiyaId(e.target.value))}
                  placeholder="e.g. 1234567890A"
                  className={cls(missing.mulkiyaId)}
                  disabled={busy || detailsComplete || Boolean(ropFacts.mulkiyaId)}
                />
              </div>

              <div>
                <label className={fieldLabel}>
                  Chassis / VIN No <Req />
                </label>
                <input
                  type="text"
                  value={chassisNo}
                  onChange={(e) => setChassisNo(e.target.value.toUpperCase())}
                  maxLength={17}
                  placeholder="Enter chassis / VIN no"
                  className={cls(missing.chassisNo)}
                  disabled={busy || detailsComplete || Boolean(ropFacts.chassisNo)}
                />
              </div>
            </div>
          </section>

          {/* Side by side: the lane choice and the summary are both short,
              and stacking them was the whole reason this used to scroll. */}
          <div className="grid grid-cols-2 gap-6">
            <section className="flex flex-col gap-3">
              <h4 className="text-[11.5px] font-bold uppercase tracking-[0.09em] text-slate-400">
                Line &amp; Assignee
              </h4>
              <div className="flex flex-col gap-4">
                <div>
                  <label className={fieldLabel}>
                    Line <Req />
                  </label>
                  {lineIsAChoice ? (
                    <CustomSelect
                      disabled={busy}
                      label={
                        lines.find((l) => l.id === lineId)
                          ? `${lines.find((l) => l.id === lineId)!.code} — ${lines.find((l) => l.id === lineId)!.name}`
                          : 'Select a line'
                      }
                      options={lines.map((l) => ({
                        label: `${l.code} — ${l.name}`,
                        value: l.id,
                      }))}
                      value={lineId}
                      onChange={(value) => {
                        setLineId(value);
                        // The previous assignee belongs to the previous line.
                        setAssignedUserId('');
                      }}
                    />
                  ) : (
                    <div className="rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5">
                      <span className="block text-[13px] font-semibold text-slate-800">
                        {selectedLineLabel || '—'}
                      </span>
                      <span className="mt-0.5 block text-[11.5px] text-slate-500">
                        Your assigned lane
                      </span>
                    </div>
                  )}
                  {/* The hint has to describe what actually happened. Claiming
                      the lane was pre-filled from the capture, above an empty
                      picker, tells the operator the screen is broken when the
                      truth is that this booking never had a capture. */}
                  <p className="mt-1 text-[12px] text-gray-400">
                    {!lineIsAChoice
                      ? 'The lane this inspection runs on. Only a centre admin can move it to another lane.'
                      : lineFromCapture
                        ? 'Pre-filled from the ANPR capture where the vehicle arrived. Change it only to reroute.'
                        : 'No camera read this vehicle onto a lane, so pick the one the inspection runs on.'}
                  </p>
                </div>

                <div>
                  <label className={fieldLabel}>
                    Assign to <Req />
                  </label>

                  {!lineId ? (
                    <p className="rounded-xl border border-dashed border-slate-200 px-3.5 py-4 text-center text-[13px] text-slate-400">
                      Select a line first.
                    </p>
                  ) : usersLoading ? (
                    <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-4 text-[13px] text-slate-500">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading users…
                    </div>
                  ) : lineUsers.length === 0 ? (
                    // Assignment is mandatory, so a line with nobody mapped to
                    // it cannot take a job — say so plainly rather than showing
                    // an empty picker the operator will poke at.
                    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[12.5px] text-amber-700">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        No users are assigned to this line. Map one in User Management, or
                        choose a different line.
                      </span>
                    </div>
                  ) : !assigneeIsAChoice ? (
                    // Settled: either the signed-in user is on this line, or it
                    // has exactly one inspector. Shown, not asked.
                    <div className="rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5">
                      <span className="block text-[13px] font-semibold text-slate-800">
                        {resolvedAssignee?.user_name ?? '—'}
                      </span>
                      <span className="mt-0.5 block text-[11.5px] text-slate-500">
                        {selfOnLine
                          ? 'You are the inspector on this line'
                          : (resolvedAssignee?.role?.role_name ??
                            resolvedAssignee?.user_code ??
                            'Only inspector on this line')}
                      </span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {lineUsers.map((user) => {
                        const active = assignedUserId === user.id;
                        return (
                          <button
                            key={user.id}
                            type="button"
                            disabled={busy}
                            onClick={() => setAssignedUserId(user.id)}
                            className={`flex flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-all disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 ${
                              active
                                ? 'border-[#101828] bg-[#101828]/4 ring-1 ring-[#101828]'
                                : 'border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <span className="text-[13px] font-semibold text-slate-800">
                              {user.user_name}
                            </span>
                            <span className="mt-0.5 text-[11.5px] text-slate-500">
                              {user.role?.role_name ?? user.user_code}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </section>

            <section className="flex flex-col gap-3">
              <h4 className="text-[11.5px] font-bold uppercase tracking-[0.09em] text-slate-400">
                Summary
              </h4>
              <div className="space-y-2.5">
                {/* Vehicle leads as a full-width band: it is the one fact the
                    operator can verify against the car in front of them. Fixed
                    columns keep the labels aligned regardless of value length. */}
                <div className="grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/60">
                  <div className="px-4 py-3">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                      Plate
                    </p>
                    <p className="mt-0.5 text-[15px] font-bold text-slate-900">
                      {row.vehicle}
                    </p>
                  </div>
                  <div className="px-4 py-3">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                      Type
                    </p>
                    <p className="mt-0.5 text-[15px] font-medium text-slate-800">
                      {formatVehicleType(row.raw.vehicleRecord?.vehicle_type) || '—'}
                    </p>
                  </div>
                  <div className="px-4 py-3">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                      Make / model
                    </p>
                    <p className="mt-0.5 text-[15px] font-medium text-slate-800">
                      {/* ROP first — it is the government record and the origin
                          of make/model. The vehicle record is a local mirror
                          that can predate the ROP fetch, so it is the fallback
                          rather than the source. */}
                      {[
                        row.raw.ropVerification?.vehicle_make ??
                          row.raw.vehicleRecord?.vehicle_make,
                        row.raw.ropVerification?.vehicle_model ??
                          row.raw.vehicleRecord?.vehicle_model,
                      ]
                        .filter(Boolean)
                        .join(' ') || '—'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 items-stretch">
                  <Section title="Appointment">
                    <Row label="Centre" value={centreLabel} />
                    <Row label="Line" value={selectedLineLabel || row.line} />
                    <Row label="Booking type" value={row.raw.booking_type} />
                    <Row label="Scheduled" value={row.created} />
                  </Section>

                  <Section title="Customer">
                    <Row label="Owner" value={customerName} />
                    <Row label="Phone" value={customerPhone} />
                    <Row label="Driver" value={driverName} />
                    <Row label="Driver phone" value={driverPhone} />
                    <Row label="Mulkiya ID" value={mulkiyaId} />
                  </Section>
                </div>

                {row.raw.provider_payment_status && (
                  <div className="grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/60">
                    <div className="px-4 py-3">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                        Payment
                      </p>
                      <div className="mt-0.5">
                        <StatusBadge
                          status={formatEnumLabel(row.raw.provider_payment_status)}
                          coloredText
                        />
                      </div>
                    </div>
                    <div className="px-4 py-3">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                        Fee
                      </p>
                      <p className="mt-0.5 text-[15px] font-medium text-slate-800">
                        {row.raw.provider_fee_amount
                          ? `${row.raw.provider_fee_amount} OMR`
                          : '—'}
                      </p>
                    </div>
                    <div className="px-4 py-3">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                        Method
                      </p>
                      <p className="mt-0.5 text-[15px] font-medium text-slate-800">
                        {formatEnumLabel(row.raw.provider_payment_method) || '—'}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {!blockedReason && (
                <p className="mt-4 text-[12.5px] leading-relaxed text-slate-500">
                  Creating the job locks this appointment as{' '}
                  <span className="font-semibold text-slate-700">Converted</span>.
                </p>
              )}
            </section>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={onClose} disabled={busy} className={cancelBtn}>
              Cancel
            </button>
            {/* One action at a time. While something is still missing the only
                thing worth offering is Save — converting would be refused, and
                showing it invites the operator to try. Once every detail is on
                the record there is nothing left to save, so Save goes and
                Convert takes its place. */}
            {!detailsComplete ? (
              <button
                type="button"
                onClick={() => void handleSaveOnly()}
                disabled={busy}
                className={primaryBtn}
              >
                Save
              </button>
            ) : (
            <motion.button
              type="button"
              onClick={() => void handleConvert()}
              disabled={busy || Boolean(blockedReason)}
              className={primaryBtn}
              // A small nudge every few seconds, not a constant loop: it
              // marks the primary action without becoming the thing the eye
              // keeps returning to while reading the summary.
              animate={busy || blockedReason ? {} : { x: [0, -1.5, 1.5, -1, 1, 0] }}
              transition={{
                duration: 0.45,
                ease: 'easeInOut',
                repeat: Infinity,
                repeatDelay: 3.2,
              }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              {converting && <Loader2 className="h-4 w-4 animate-spin" />}
              {converting ? 'Converting…' : 'Convert to Job'}
              {!converting && <ArrowRight className="h-4 w-4" />}
            </motion.button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
