'use client';

import { toast } from 'sonner';
import { AlertTriangle, ArrowRight, Loader2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect, useMemo, useState } from 'react';

import { StatusBadge } from '@/components/ui/StatusBadge';
import { Stepper } from '@/components/ui/Stepper';
import { SuccessPanel } from '@/components/ui/SuccessPanel';
import type { AppointmentListRow } from '@/features/appointments/types';
import type { UpdateAppointmentPayload } from '@/types/appointment.interface';
import type { ApiJob } from '@/types/job.interface';
import { useQuery } from '@tanstack/react-query';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { useMasterLookups } from '@/hooks/useMasterLookups';
import { MasterLookupKey } from '@/enum/common.enum';
import { queryKeys } from '@/lib/queryKeys';
import { appointmentService as appointmentsApi } from '@/features/appointments/api/appointments.api';
import { formatEnumLabel, formatVehicleType } from '@/utils/format';
import { isValidMulkiyaId } from '@/utils/validators';

interface AppointmentConvertModalProps {
  open: boolean;
  row: AppointmentListRow | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSave: (
    id: string,
    payload: UpdateAppointmentPayload,
  ) => Promise<{ ok: boolean; error?: string }>;
  onConvert: (
    id: string,
    assignment: { line_id: string; assigned_user_id: string },
  ) => Promise<ApiJob | null>;
  /** Called once the operator leaves the success step. */
  onDone: (job: ApiJob) => void;
}

const STEPS = ['Customer', 'Line', 'Summary', 'Done'];

const LINE_LOOKUP = [MasterLookupKey.Lines] as const;

const fieldLabel = 'block text-[13px] font-semibold text-slate-700 mb-1.5';
const baseInput =
  'w-full bg-white border text-[#101828] text-sm rounded-xl px-3.5 py-2.5 placeholder-slate-400 focus:outline-none focus:ring-1 transition-all shadow-sm';
const okInput = 'border-[#D0D5DD] focus:border-slate-500 focus:ring-slate-500/20';
const errInput = 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20';

const Req = () => <span className="text-rose-500">*</span>;

// Matches the master drawers: a red-outlined Cancel, so a destructive exit
// reads the same everywhere in the app.
const cancelBtn =
  'px-6 py-2.5 border border-red-500 text-red-500 hover:bg-red-50 font-semibold text-sm rounded-xl transition-all cursor-pointer disabled:opacity-60';
const secondaryBtn =
  'px-4 py-2.5 rounded-xl border border-[#D0D5DD] text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60';
const primaryBtn =
  'flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60';

/** One labelled value in the read-only summary. */
const Row: React.FC<{ label: string; value?: React.ReactNode }> = ({
  label,
  value,
}) => (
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
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [lineId, setLineId] = useState('');
  const [assignedUserId, setAssignedUserId] = useState('');

  // Lines belong to the appointment's centre, so the picker never offers a lane
  // at a different site.
  const { lines: allLines } = useMasterLookups({ include: LINE_LOOKUP });
  const lines = useMemo(
    () =>
      allLines.filter(
        (l) => !row?.raw.centre_id || l.centre_id === row.raw.centre_id,
      ),
    [allLines, row],
  );

  // The summary reads this rather than the appointment's stored line, so it
  // reflects the selection even before the save lands.
  const selectedLineLabel = useMemo(() => {
    const match = lines.find((l) => l.id === lineId);
    return match ? `${match.code} — ${match.name}` : '';
  }, [lines, lineId]);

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
  // Until the operator edits it by hand, the driver name mirrors the owner.
  const [driverNameEdited, setDriverNameEdited] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [converting, setConverting] = useState(false);
  const [createdJob, setCreatedJob] = useState<ApiJob | null>(null);

  useEffect(() => {
    if (!open || !row) return;
    const c = row.raw.customer;
    const owner = c?.owner_name ?? '';
    const drv = c?.driver_name ?? '';
    setCustomerName(owner);
    setCustomerPhone(c?.owner_phone_number ?? '');
    setDriverName(drv || owner);
    setDriverPhone(c?.driver_phone_number ?? '');
    setMulkiyaId(c?.mulkiya_id ?? '');
    setDriverNameEdited(!!drv && drv !== owner);
    setShowErrors(false);
    setStep(1);
    setConverting(false);
    setCreatedJob(null);
    // The car physically arrived on a lane, and the capture recorded which —
    // pre-select it so the operator confirms rather than picks blind.
    setLineId(row.raw.line_id ?? '');
    setAssignedUserId('');
  }, [open, row]);

  const handleCustomerName = (value: string) => {
    setCustomerName(value);
    if (!driverNameEdited) setDriverName(value);
  };

  const missing = useMemo(
    () => ({
      customerName: !customerName.trim(),
      customerPhone: !customerPhone.trim(),
      driverName: !driverName.trim(),
      driverPhone: !driverPhone.trim(),
      mulkiyaId: !mulkiyaId.trim() || !isValidMulkiyaId(mulkiyaId.trim()),
    }),
    [customerName, customerPhone, driverName, driverPhone, mulkiyaId],
  );

  const cls = (isMissing: boolean) =>
    `${baseInput} ${showErrors && isMissing ? errInput : okInput}`;

  if (!open || !row) return null;

  /** Shared by both "Save & Close" and "Next": validates, then persists. */
  const persist = async (): Promise<boolean> => {
    setShowErrors(true);
    if (Object.values(missing).some(Boolean)) {
      toast.error('Please fill all required fields.');
      return false;
    }

    const nameRegex = /^[A-Za-z\s.'-]+$/;
    const phoneRegex = /^\d{8}$/;

    const owner = customerName.trim();
    if (!nameRegex.test(owner)) {
      toast.error('Customer / Owner Name must contain letters only.');
      return false;
    }
    const ownerPhone = customerPhone.trim();
    if (!phoneRegex.test(ownerPhone)) {
      toast.error(
        'Customer / Owner Phone Number must be exactly 8 digits (e.g. 91234567).',
      );
      return false;
    }
    const drv = driverName.trim();
    if (!nameRegex.test(drv)) {
      toast.error('Driver Name must contain letters only.');
      return false;
    }
    const drvPhone = driverPhone.trim();
    if (!phoneRegex.test(drvPhone)) {
      toast.error('Driver Phone must be exactly 8 digits (e.g. 91234567).');
      return false;
    }
    const mulkiya = mulkiyaId.trim();
    if (!/^\d{10}[A-Za-z]$/.test(mulkiya)) {
      toast.error(
        'Mulkiya ID must have 10 digits and 1 letter (e.g. 1234567890A).',
      );
      return false;
    }

    const res = await onSave(row.id, {
      customer_name: owner,
      customer_phone: ownerPhone,
      driver_name: drv,
      driver_phone: drvPhone,
      mulkiya_id: mulkiya,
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

  const handleNext = async () => {
    if (await persist()) setStep(2);
  };

  /**
   * Persist the chosen lane before showing the summary.
   *
   * The line used to travel only in the convert call, so an appointment that
   * could not be converted yet — no ANPR capture, ROP still pending — lost the
   * selection entirely when the modal closed, and the summary read the stale
   * appointment instead of what was just picked.
   */
  const handleLineNext = async () => {
    const res = await onSave(row.id, { line_id: lineId });
    if (!res.ok) {
      toast.error(res.error || 'Failed to save the selected line.');
      return;
    }
    setStep(3);
  };

  const handleConvert = async () => {
    setConverting(true);
    try {
      const job = await onConvert(row.id, {
        line_id: lineId,
        assigned_user_id: assignedUserId,
      });
      if (job) {
        setCreatedJob(job);
        setStep(4);
      }
      // A failed conversion keeps the summary on screen so the operator can
      // retry — the error toast is raised by the caller.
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px]">
      <div className="max-h-[90vh] w-176 overflow-y-auto rounded-xl border border-neutral-200 bg-white p-6 shadow-[4px_4px_0px_0px_#D6D6D6]">
        <div className="mb-4">
          <h3 className="text-[18px] font-bold text-slate-900">
            {step === 4 ? 'Job Created' : 'Convert to Job'}
          </h3>
          <p className="mt-0.5 text-[13px] text-slate-500">
            {row.vehicle !== '—'
              ? `Vehicle ${row.vehicle}`
              : 'Fill customer information'}
          </p>
        </div>

        <Stepper steps={STEPS} currentStep={step} className="mb-5" />

        <AnimatePresence mode="wait" initial={false}>
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2 }}
            >
              {showErrors && Object.values(missing).some(Boolean) && (
                <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] font-medium text-amber-700">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Some required details are missing — please complete the
                  highlighted fields.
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
                  />
                </div>

                <div>
                  <label className={fieldLabel}>
                    Mulkiya ID <Req />
                  </label>
                  <input
                    type="text"
                    value={mulkiyaId}
                    onChange={(e) => setMulkiyaId(e.target.value)}
                    placeholder="Enter Mulkiya ID"
                    className={cls(missing.mulkiyaId)}
                  />
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={busy}
                  className={cancelBtn}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveOnly()}
                  disabled={busy}
                  className={secondaryBtn}
                >
                  Save &amp; Close
                </button>
                <button
                  type="button"
                  onClick={() => void handleNext()}
                  disabled={busy}
                  className={primaryBtn}
                >
                  Next
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2 }}
            >
              <div className="flex flex-col gap-4">
                <div>
                  <label className={fieldLabel}>
                    Line <Req />
                  </label>
                  <CustomSelect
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
                  <p className="mt-1 text-[12px] text-gray-400">
                    The lane this inspection runs on. Pre-filled from the ANPR
                    capture where the vehicle arrived.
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
                        No users are assigned to this line. Map one in User
                        Management, or choose a different line.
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
                            onClick={() => setAssignedUserId(user.id)}
                            className={`flex flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-all ${active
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

              <div className="mt-6 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={busy}
                  className={cancelBtn}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  disabled={busy}
                  className={secondaryBtn}
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => void handleLineNext()}
                  disabled={busy || !lineId || !assignedUserId}
                  className={primaryBtn}
                >
                  Next
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          )}


          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2 }}
            >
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
                    <Row label="Centre" value={row.center} />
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

              {blockedReason ? (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[12.5px] leading-relaxed text-amber-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    {blockedReason} Everything else is saved — reopen this once
                    it clears.
                  </span>
                </div>
              ) : (
                <p className="mt-4 text-[12.5px] leading-relaxed text-slate-500">
                  Creating the job locks this appointment as{' '}
                  <span className="font-semibold text-slate-700">Converted</span>
                  . Go back to amend any detail before continuing.
                </p>
              )}

              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={busy}
                  className={cancelBtn}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  disabled={busy}
                  className={secondaryBtn}
                >
                  Back
                </button>
                <motion.button
                  type="button"
                  onClick={() => void handleConvert()}
                  disabled={busy || Boolean(blockedReason)}
                  className={primaryBtn}
                  // A small nudge every few seconds, not a constant loop: it
                  // marks the primary action without becoming the thing the eye
                  // keeps returning to while reading the summary.
                  animate={
                    busy || blockedReason
                      ? {}
                      : { x: [0, -1.5, 1.5, -1, 1, 0] }
                  }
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
              </div>
            </motion.div>
          )}

          {step === 4 && createdJob && (
            <motion.div
              key="step4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <SuccessPanel
                title="Successfully converted to job"
                message={
                  <>
                    Job{' '}
                    <span className="font-semibold text-slate-700">
                      #J{String(createdJob.job_id).padStart(2, '0')}
                    </span>{' '}
                    has been created for vehicle {row.vehicle}.
                  </>
                }
              >
                <button
                  type="button"
                  onClick={() => onDone(createdJob)}
                  className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                >
                  Open job
                  <ArrowRight className="h-4 w-4" />
                </button>
              </SuccessPanel>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
