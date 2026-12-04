"use client";

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { CheckCircle2, Loader2, Printer } from 'lucide-react';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { jobService } from '@/features/jobs/api/jobs.api';
import { customerTransactionService } from '@/features/customers/api/customers.api';
import { masterService } from '@/features/masters/api/masters.api';
import type { ApiCharge } from '@/types/charge.interface';
import type { ApiLine } from '@/types/line.interface';
import type { ApiJobProviderEvent, JobPricing } from '@/types/job.interface';
import { toJobDetailView } from '../mappers';
import {
  describeProviderFiling,
  isProviderFilingMissing,
  isProviderFilingOutstanding,
} from '../providerEvent';
import type { JobDetailView } from '../types';
import { queryKeys } from '@/lib/queryKeys';
import { getApiErrorMessage, getLoadApiErrorMessage } from '@/lib/apiResponse';
import { formatDateOnly, formatDateTime, formatEnumLabel, formatVehicleType } from '@/utils/format';
import { getUser } from '@/utils/storage';
import { ROUTES } from '@/constants/routes';
import { JobPaymentForm } from '@/features/jobs/components/JobPaymentForm';
import { getSystemTestResults, plateFileName } from '@/features/jobs/testResults';
import { JobImagesSection } from '@/features/jobs/components/JobImagesSection';
import { CopyButton } from '@/components/ui/CopyButton';
import { ACTION_ICON_BUTTON, ACTION_ICON_TONE } from '@/components/ui/RowActions';
import { CustomSelect } from '@/components/ui/CustomSelect';
import ScanEye from '@animated-color-icons/lucide-react/ScanEye';



interface PaymentRow { paymentId: string; payDate: string; paymentType: string; charges: string; vat: string; grandTotal: string; }

function cleanTo8Digits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length > 8 ? digits.slice(-8) : digits;
}

/**
 * Redo Test is switched off for now.
 *
 * A flag rather than a deletion: the handler, the endpoint and the placement
 * are all still correct, so bringing it back is one word.
 */
const SHOW_REDO_TEST = false;

const JobDetailPage: React.FC = () => {
  const params = useParams();
  const id = params?.id as string;
  const router = useRouter();
  const navigate = (path: string) => router.push(path);

  const [job, setJob] = useState<JobDetailView | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Submitting is irreversible — it completes the job, sends the result to ROP
  // and queues it to the appointment provider, who close the booking on it. So
  // it is confirmed first, and the page stays put afterwards to offer the
  // printout rather than navigating away from it.
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // Set by this session's own Submit so the action bar flips immediately,
  // without waiting for the refetch that confirms the new status.
  const [justSubmitted, setJustSubmitted] = useState(false);

  /**
   * Whether this job is finished, and so past the point of submitting again.
   *
   * Read from the job's own status rather than only this session's Submit —
   * otherwise reopening or refreshing an already-finished job offers Submit a
   * second time, which ROP rejects for being past the same-day window.
   *
   * `submitJob` records completion as `status: 'Completed'`, so a completed job
   * and a submitted one are the same row today; there is no separate Submitted
   * status or `submitted_at` to key off.
   */
  const submitted = justSubmitted || job?.raw.status === 'Completed';

  /**
   * Whether the lane has written its result file for this job.
   *
   * The same field the OUT File card keys on, so the card and the Submit
   * button can never disagree about whether a result has arrived.
   */
  const hasOutFile = Boolean(job?.raw.outfile_name);

  /**
   * Where this job's result stands with the appointment provider.
   *
   * Null means nothing was ever queued — a walk-in, or a booking the provider
   * does not hold — which is a normal state with nothing to show. Re-read
   * after a submit or a retry so the bar reflects the new attempt.
   */
  const [providerEvent, setProviderEvent] =
    useState<ApiJobProviderEvent | null>(null);
  const [retryingProvider, setRetryingProvider] = useState(false);

  const loadProviderEvent = useCallback(async () => {
    if (!id || id.startsWith('dummy-')) return;
    try {
      setProviderEvent(await jobService.getProviderEvent(id));
    } catch {
      // Advisory only — a job screen must still render if this lookup fails.
      setProviderEvent(null);
    }
  }, [id]);

  useEffect(() => {
    void loadProviderEvent();
  }, [loadProviderEvent, submitted]);

  /**
   * True while the result still needs pushing to the provider.
   *
   * Shared with the job list so the two screens cannot disagree — see
   * isProviderFilingOutstanding for why Accepted counts as settled.
   */
  const providerPending = isProviderFilingOutstanding(providerEvent);

  /**
   * Re-read the provider event while it is unsettled.
   *
   * Submit ENQUEUES the event; the dispatcher delivers it a second or two
   * later. Fetching only on mount therefore captured the row at its one
   * guaranteed-Pending moment and never looked again, so the amber bar stayed
   * up on jobs that had in fact filed successfully — indefinitely, until
   * someone reloaded the page. The operator's screen was the last place to
   * learn the result had landed.
   *
   * Polls only while something is outstanding and stops as soon as it settles,
   * so a quiet job screen makes no requests at all.
   */
  useEffect(() => {
    if (!providerPending) return;
    const timer = setInterval(() => void loadProviderEvent(), 10_000);
    return () => clearInterval(timer);
  }, [providerPending, loadProviderEvent]);

  /**
   * The other half of the same question: nothing was ever queued for a job that
   * holds a booking. Nothing to retry here — it needs the centre mapped — so it
   * gets its own bar without the push button.
   */
  const providerNeverFiled = isProviderFilingMissing(job?.raw, providerEvent);

  const retryProviderPush = async () => {
    if (!id) return;
    setRetryingProvider(true);
    try {
      await jobService.retryProviderEvent(id);
      toast.success('Result re-queued for the appointment provider');
      await loadProviderEvent();
    } catch (err) {
      toast.error(
        getApiErrorMessage(err, 'Failed to re-send the result to the provider'),
      );
    } finally {
      setRetryingProvider(false);
    }
  };

  const user = useMemo(() => getUser(), []);
  const isGlobalActor = useMemo(() => user?.access_scope === 'global', [user]);

  const searchParams = useSearchParams();
  // Which job-list tab the user came from (see JobManagementPage's row click) —
  // preserved through the step ?step= param so the back button restores it
  // instead of always landing on the default "Job Queue" tab.
  const fromTab = searchParams.get('from');
  const backToListPath = fromTab
    ? `${ROUTES.JOB_MANAGEMENT}?tab=${encodeURIComponent(fromTab)}`
    : ROUTES.JOB_MANAGEMENT;
  const initialStepFromUrl = parseInt(searchParams.get('step') || '1', 10);
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(
    (initialStepFromUrl >= 1 && initialStepFromUrl <= 4) ? (initialStepFromUrl as 1 | 2 | 3 | 4) : 1
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('step') !== String(currentStep)) {
      params.set('step', String(currentStep));
      router.push(`${window.location.pathname}?${params.toString()}`);
    }
  }, [currentStep, router]);


  // Customer + driver fields — prefilled from the job's linked customer on load.
  const [customerName, setCustomerName] = useState('');
  const [customerContact, setCustomerContact] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverContact, setDriverContact] = useState('');
  const [mulkiyaState, setMulkiyaState] = useState('');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Temporary state variables for modal inputs to support canceling changes without mutative side-effects
  const [tempCustomerName, setTempCustomerName] = useState('');
  const [tempCustomerContact, setTempCustomerContact] = useState('');
  const [tempDriverName, setTempDriverName] = useState('');
  const [tempDriverContact, setTempDriverContact] = useState('');
  const [tempMulkiyaState, setTempMulkiyaState] = useState('');

  const handleOpenEditModal = () => {
    setTempCustomerName(customerName);
    setTempCustomerContact(customerContact);
    setTempDriverName(driverName);
    setTempDriverContact(driverContact);
    setTempMulkiyaState(mulkiyaState);
    setFormErrors({});
    setIsEditModalOpen(true);
  };

  const [vehicleType, setVehicleType] = useState('');
  const [selectedCategoryChargeId, setSelectedCategoryChargeId] = useState('');
  const [chargesList, setChargesList] = useState<ApiCharge[]>([]);
  const [pricing, setPricing] = useState<JobPricing | null>(null);
  /** Set once the operator picks a type/category, so refetches stop re-seeding it. */
  const [chargeTouched, setChargeTouched] = useState(false);

  // Line editing (Job Info card) — centre stays fixed, only the line can change.
  const [isEditingLine, setIsEditingLine] = useState(false);
  const [linesForCentre, setLinesForCentre] = useState<ApiLine[]>([]);
  const [selectedLineId, setSelectedLineId] = useState('');
  const [isSavingLine, setIsSavingLine] = useState(false);

  const handleOpenLineEdit = async () => {
    const centreId = job?.raw.centre_id ?? job?.raw.center?.id;
    if (!centreId) {
      toast.error('This job has no centre assigned — cannot change the line.');
      return;
    }
    setSelectedLineId(job?.raw.line_id ?? '');
    setIsEditingLine(true);
    try {
      const result = await masterService.lines.getAll({ nonPaginated: true, centre_id: centreId });
      setLinesForCentre(result.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load lines for this centre'));
    }
  };

  const handleSaveLine = async () => {
    if (!id || !selectedLineId || selectedLineId === job?.raw.line_id) {
      setIsEditingLine(false);
      return;
    }
    setIsSavingLine(true);
    try {
      await jobService.update(id, { line_id: selectedLineId });
      toast.success('Line updated successfully');
      setIsEditingLine(false);
      await loadJobDetail(id, { silent: true });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update line'));
    } finally {
      setIsSavingLine(false);
    }
  };

  const [visualTests, setVisualTests] = useState([
    { id: 'brake', label: 'Brake System', value: 'Safety', status: 'Pending' },
    { id: 'headlights', label: 'Headlights', value: 'Lights', status: 'Pending' },
    { id: 'suspension', label: 'Suspension', value: 'Mechanical', status: 'Pending' },
    { id: 'emissions', label: 'Emissions', value: 'Environment', status: 'Pending' },
    { id: 'tyres', label: 'Tyres & Wheels', value: 'Safety', status: 'Pending' },
    { id: 'steering', label: 'Steering', value: 'Mechanical', status: 'Pending' },
  ]);
  const [isVisualTestModalOpen, setIsVisualTestModalOpen] = useState(false);
  const [tempVisualTests, setTempVisualTests] = useState(visualTests);

  // File Preview State — one modal serves both the IN and OUT file; `previewKind`
  // decides which endpoint is called and what the modal is titled.
  const [previewKind, setPreviewKind] = useState<'IN' | 'OUT' | null>(null);
  const [previewContent, setPreviewContent] = useState<string>('');
  const [previewLoading, setPreviewLoading] = useState(false);

  const handlePreviewFile = async (kind: 'IN' | 'OUT') => {
    if (!id) return;
    setPreviewLoading(true);
    setPreviewKind(kind);
    try {
      if (id.startsWith('dummy-')) {
        setPreviewContent(
          kind === 'IN'
            ? 'MOCK FILE CONTENT:\nJob ID: 3\nVehicle Type: Sedan\nPlate No: 9876\nLine: 1\nResult: Pass\nTimestamp: 2026-07-13 20:16:41'
            : 'MOCK FILE CONTENT:\n[DateTime]\nDate=17/08/2026\nTime=18:32:00\n\n[TestResult]\nBDETESTRESULT_BDE=pass\nFWTTESTRESULT_FWT=pass\nOverallResult=APPROVED',
        );
      } else {
        const content =
          kind === 'IN'
            ? await jobService.getInFile(id)
            : await jobService.getOutFile(id);
        setPreviewContent(content || 'No content found in file.');
      }
    } catch (err) {
      const message = getApiErrorMessage(
        err,
        `Failed to load ${kind} file contents from server.`,
      );
      setPreviewContent(message);
      toast.error(message);
    } finally {
      setPreviewLoading(false);
    }
  };

  const openVisualTestModal = () => {
    setTempVisualTests(visualTests);
    setIsVisualTestModalOpen(true);
  };

  const handleTempStatusChange = (id: string, newStatus: 'Pass' | 'Fail') => {
    setTempVisualTests((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: newStatus } : item))
    );
  };

  const handleAllPassed = () => {
    setTempVisualTests((prev) => prev.map((item) => ({ ...item, status: 'Pass' })));
  };

  const handleAllFailed = () => {
    setTempVisualTests((prev) => prev.map((item) => ({ ...item, status: 'Fail' })));
  };

  const handleSaveVisualTests = () => {
    setVisualTests(tempVisualTests);
    setIsVisualTestModalOpen(false);
    toast.success('Visual test statuses updated successfully!');
  };

  const loadCharges = async () => {
    try {
      const res = await masterService.charges.getAll({ limit: 1000 });
      setChargesList(res.data || []);
    } catch (err) {
      console.error('Failed to load charges from master:', err);
    }
  };

  /**
   * Persists the operator's pricing choice on the job.
   *
   * The mapping IS the price — the server derives the payable amount from this
   * charge and refuses a payment that disagrees — so it has to be saved, not
   * held in component state where a refetch would drop it and quietly revert
   * the job to an unpriced vehicle type.
   */
  const persistCharge = async (chargeId: string | null): Promise<void> => {
    if (!id || id.startsWith('dummy-')) return;
    try {
      const updated = await jobService.setCharge(id, chargeId);
      setJob(toJobDetailView(updated));
      if (updated.pricing) setPricing(updated.pricing);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save the vehicle type'));
      // Reload so the dropdown shows what is actually stored rather than a
      // selection the server rejected.
      void loadJobDetail(id, { silent: true });
    }
  };

  const handleVehicleTypeChange = (newType: string) => {
    setVehicleType(newType);
    setSelectedCategoryChargeId('');
    setChargeTouched(true);

    // A type has many categories; save the first as a provisional choice so the
    // job is priced immediately, and let the category dropdown refine it.
    const firstForType = chargesList.find(
      (c) => (c.vehicle_type || '').toLowerCase() === newType.toLowerCase(),
    );
    if (firstForType) void persistCharge(firstForType.id);
  };

  const handleVehicleCategoryChange = (chargeId: string) => {
    setSelectedCategoryChargeId(chargeId);
    setChargeTouched(true);
    void persistCharge(chargeId);
  };

  useEffect(() => {
    void loadCharges();
  }, []);

  const displayCharges = chargesList;

  const vehicleTypes = useMemo(() => {
    const types = chargesList.map(c => c.vehicle_type).filter(Boolean);
    return Array.from(new Set(types)).sort();
  }, [chargesList]);

  useEffect(() => {
    if (!job) return;

    // Never overwrite a choice the operator has made. This effect re-runs on
    // every job/pricing refetch, and without this guard each refresh reset the
    // dropdown to the vehicle's own (unpriced) type and brought the "no charge
    // configured" warning back on a job that had just been mapped.
    if (chargeTouched) return;

    // A saved mapping is the authoritative choice — prefer the charge the job
    // is actually stored against over anything derived from the vehicle.
    const mappedCharge = job.raw?.charge_id
      ? chargesList.find((c) => c.id === job.raw.charge_id)
      : undefined;
    if (mappedCharge) {
      setVehicleType(mappedCharge.vehicle_type || '');
      setSelectedCategoryChargeId(mappedCharge.id);
      return;
    }

    // The exact Charges row the server priced this job from. Preferred over
    // matching on category id, because a category can appear against more than
    // one vehicle type — and it carries the category too, so the operator's
    // choice from the appointment lands on both dropdowns rather than the
    // category silently falling back to the first row for the type.
    const pricedChargeId = pricing?.charge_id ?? job.raw?.pricing?.charge_id;
    const pricedCharge = pricedChargeId
      ? chargesList.find((c) => c.id === pricedChargeId)
      : undefined;
    if (pricedCharge) {
      setVehicleType(pricedCharge.vehicle_type || '');
      setSelectedCategoryChargeId(pricedCharge.id);
      return;
    }

    const pricingCategoryId = pricing?.charge_category_id ?? job.raw?.pricing?.charge_category_id;
    const chargeFromPricing = pricingCategoryId
      ? chargesList.find((c) => c.charge_category_id === pricingCategoryId || c.id === pricingCategoryId)
      : undefined;
    if (chargeFromPricing) {
      setSelectedCategoryChargeId(chargeFromPricing.id);
    }

    const rawVehicleType =
      chargeFromPricing?.vehicle_type ||
      job.raw?.vehicleRecord?.vehicle_type ||
      job.raw?.pricing?.vehicle_type ||
      '';

    if (vehicleTypes.length > 0) {
      const matched = vehicleTypes.find(
        (t) => t.toLowerCase() === rawVehicleType.trim().toLowerCase()
      );
      if (matched) {
        setVehicleType(matched);
      } else if (rawVehicleType) {
        setVehicleType(rawVehicleType);
      } else {
        setVehicleType(vehicleTypes[0]);
      }
    } else if (rawVehicleType) {
      setVehicleType(rawVehicleType);
    }
  }, [job, pricing, chargesList, vehicleTypes, chargeTouched]);

  // "First charge in the master" was only ever a fallback for the category
  // label, and defaulting to an unrelated charge is exactly what made an
  // unpriced job look priced. Nothing selects a charge implicitly any more —
  // it comes from the operator's type/category choice or from the server.

  // Human label for a charge's category (legacy label, else weight/engine range).
  const chargeCategoryLabel = (c?: ApiCharge): string => {
    if (!c) return '—';
    if (c.category) return c.category;
    const cc = c.chargeCategory;
    return cc ? [cc.vehicle_weight, cc.engine_capacity].filter(Boolean).join(' – ') || '—' : '—';
  };

  // Charge rows for the currently selected vehicle type — each carries its own
  // category (charge_category_id), so this is also the Vehicle Category options list.
  const categoryChargesForType = useMemo(() => {
    if (!vehicleType) return [];
    return chargesList.filter(
      (c) => (c.vehicle_type || '').toLowerCase() === vehicleType.toLowerCase()
    );
  }, [chargesList, vehicleType]);

  const activeCharge = useMemo(() => {
    if (!vehicleType) return null;
    if (selectedCategoryChargeId) {
      const selected = categoryChargesForType.find((c) => c.id === selectedCategoryChargeId);
      if (selected) return selected;
    }
    return categoryChargesForType[0] ?? null;
  }, [categoryChargesForType, vehicleType, selectedCategoryChargeId]);

  /**
   * Invoice category — only ever the category of the charge this job is
   * actually priced from.
   *
   * A dash when there is none. The category belongs to a charge row, so
   * without a selected vehicle type that has one there is no category to name:
   * this previously fell back to the first charge in the master, which printed
   * a real-looking category ("Below 3 tones – Less than 1500cc") next to an
   * unpriced vehicle type and 0.000 amounts, describing a charge that had
   * nothing to do with the job.
   */
  const vehicleCategoryLabel = useMemo(() => {
    if (activeCharge) {
      return chargeCategoryLabel(activeCharge);
    }
    // The server resolved a charge even though the local list has not matched
    // one — trust its id rather than guessing from the type string.
    const fromPricing = pricing?.charge_id
      ? displayCharges.find((c: ApiCharge) => c.id === pricing.charge_id)
      : undefined;
    return fromPricing ? chargeCategoryLabel(fromPricing) : '—';
  }, [activeCharge, displayCharges, pricing]);

  // Real pricing from the backend (charges master). Falls back to activeCharge if matching.
  const chargeMissing = activeCharge ? false : (pricing?.charge_missing ?? true);
  const centerCharges = Number(activeCharge ? activeCharge.center_charges : (pricing && !pricing.charge_missing ? pricing.center_charges : 0));
  const ropCharges = Number(activeCharge ? activeCharge.rop_charges : (pricing && !pricing.charge_missing ? pricing.rop_charges : 0));
  const vatPercent = Number(activeCharge ? activeCharge.vat_percent : (pricing && !pricing.charge_missing ? pricing.vat_percent : 0));
  /**
   * The price is settled and the type it was priced under must not move.
   *
   * A walk-in pays the full charge at reception, against a vehicle type and
   * category the operator chose there — re-mapping afterwards would re-price
   * the job underneath a receipt the customer is already holding.
   *
   * Deliberately narrow, because two other cases must stay editable:
   *
   *   - An ONLINE booking's payment is an advance, settled at the provider
   *     before the vehicle arrived and not necessarily the final charge.
   *     Pricing subtracts it and shows what is still payable, which is the
   *     main case charge mapping exists for (see JobService.setCharge).
   *   - A job with NO configured charge has to stay fixable, or an unpriced
   *     vehicle type can never be mapped to a real one and the job is stuck.
   *
   * Cancelled payments do not count: that money did not stay taken.
   */
  const isPricingLocked = useMemo(() => {
    if (chargeMissing) return false;
    if (job?.raw?.appointment?.booking_type !== 'Walk-in') return false;
    return (job?.raw?.payments ?? []).some(
      (pay) => (pay.status ?? '').toLowerCase() !== 'cancelled',
    );
  }, [job, chargeMissing]);

  const grandTotal = Number(activeCharge ? activeCharge.grand_total : (pricing && !pricing.charge_missing ? pricing.grand_total : 0));

  /**
   * The vehicle's own type when the job is priced from a mapping instead.
   *
   * Taken from the server's resolved pricing rather than compared locally: the
   * server is what actually decided which charge produced the amount, and a
   * client-side guess could disagree with the number on screen.
   */
  const mappedFromVehicleType =
    pricing?.mapped_from_vehicle_type ??
    job?.raw?.pricing?.mapped_from_vehicle_type ??
    null;


  const advanceAmount = pricing ? pricing.advance : 0;
  const nextPaymentId = pricing?.next_payment_id ?? 0;
  const payableAmount = pricing ? pricing.payable : Math.max(0, grandTotal - advanceAmount);

  /**
   * Money actually taken, not money still owed.
   *
   * This read `payableAmount`, which is the outstanding balance — so a job paid
   * in full at the counter showed "Collected Amount 0.000" next to an invoice
   * total of 69.435. The two are opposites: everything settled is exactly what
   * the grand total is short of what is still payable.
   */
  const collectedAmount = Math.max(0, grandTotal - payableAmount);

  const vatAmount = useMemo(() => {
    if (!vatPercent) return 0;
    return (collectedAmount * vatPercent) / (100 + vatPercent);
  }, [vatPercent, collectedAmount]);

  const totalCollectedAmount = collectedAmount;

  // Advance / Payment Info tables — real data (advance from the payment API,
  // payments list not fetched on this screen → empty until added).
  // pay_date isn't returned by the payment API for these preview rows, so we
  // show today's date rather than a blank dash.
  const todayDisplay = useMemo(() => formatDateOnly(new Date().toISOString()), []);

  /**
   * Every payment the centre actually took, wherever it was taken.
   *
   * Reception collecting before the lane and an inspector collecting at it are
   * the same act — money received, with an id, a date and a mode. Splitting
   * them by whether the row predated the job put a settled walk-in under
   * "Advance Amount Info" and left "Payment Info" empty, which reads as unpaid.
   */
  const localPayments = useMemo(() => job?.raw?.payments ?? [], [job]);

  /**
   * Advance is what the third-party payment API reports with no local row
   * behind it — money settled somewhere we do not own. Anything with a row of
   * its own belongs in Payment Info, so this table is usually empty.
   */
  const advanceRows = useMemo<PaymentRow[]>(() => {
    const local = localPayments.reduce(
      (sum, p) => sum + Number(p.grand_total ?? 0),
      0,
    );
    const external = advanceAmount - local;
    if (external <= 0.0005) return [];

    const extVat = (external * vatPercent) / (100 + vatPercent);
    return [
      {
        paymentId: '—',
        payDate: todayDisplay,
        paymentType: 'Advance',
        charges: (external - extVat).toFixed(3),
        vat: extVat.toFixed(3),
        grandTotal: external.toFixed(3),
      },
    ];
  }, [localPayments, advanceAmount, vatPercent, todayDisplay]);
  /**
   * Payment Info — what has actually been settled against this job.
   *
   * Real rows win over the pricing preview. An online booking is paid at the
   * provider before the vehicle ever arrives, so by the time this screen opens
   * there is a genuine payment with an id, a date and an amount; showing a
   * computed preview instead reported "No records found" for money that had
   * already been taken, because the preview collapses to nothing whenever the
   * Charges master has no row for the centre and vehicle type.
   *
   * The preview is kept only for a job with no payment yet — a walk-in before
   * the operator reaches the Payment step — where it shows what will be
   * collected.
   */
  const paymentRows = useMemo<PaymentRow[]>(() => {
    // Every payment on file for this job, whenever it was taken.
    const settled = localPayments;

    if (settled.length > 0) {
      return settled.map((payment) => {
        const total = Number(payment.grand_total ?? 0);
        // Charges and VAT are not stored on a payment — only the total is (see
        // the payments entity). For a provider-settled payment there is no
        // local breakdown to show, so the total is reported as charges and VAT
        // is left blank rather than invented by back-computing a rate.
        return {
          paymentId: `#${payment.payment_id}`,
          payDate: payment.pay_date ? formatDateOnly(payment.pay_date) : '—',
          paymentType:
            payment.paymentType?.name ||
            formatEnumLabel(payment.provider_payment_method ?? '') ||
            job?.raw?.appointment?.booking_type ||
            'Walk-in',
          charges: total.toFixed(3),
          vat: '—',
          grandTotal: total.toFixed(3),
        };
      });
    }

    // Nothing collected yet. The preview shows what is still to come — so it
    // is pointless once the advance already covers the charge, which is the
    // normal state of a walk-in that paid in full at reception.
    if (chargeMissing || grandTotal <= 0 || payableAmount <= 0) return [];
    const baseCharges = centerCharges + ropCharges;
    const vatVal = Math.max(0, grandTotal - baseCharges);
    const resolvedPaymentType = job?.raw?.appointment?.booking_type || 'Walk-in';
    return [
      {
        paymentId: nextPaymentId ? `#${nextPaymentId}` : '—',
        payDate: todayDisplay,
        paymentType: resolvedPaymentType,
        charges: baseCharges.toFixed(3),
        vat: vatVal.toFixed(3),
        grandTotal: grandTotal.toFixed(3),
      },
    ];
  }, [
    chargeMissing,
    grandTotal,
    payableAmount,
    centerCharges,
    ropCharges,
    nextPaymentId,
    localPayments,
    job,
    todayDisplay,
  ]);

  // Created stage requires customer + driver details before advancing.
  const createdComplete =
    customerName.trim().length > 0 &&
    customerContact.trim().length > 0 &&
    driverName.trim().length > 0 &&
    driverContact.trim().length > 0 &&
    mulkiyaState.trim().length > 0;

  const loadJobDetail = useCallback(async (jobId: string, options?: { silent?: boolean }): Promise<boolean> => {
    const silent = options?.silent ?? false;
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const data = await jobService.getById(jobId);
      const mapped = toJobDetailView(data);
      setJob(mapped);

      // Prefill owner + driver fields — all stored on the customer. The driver
      // defaults to the owner's registered name and phone when not recorded.
      const custName = data.customer?.owner_name ?? '';
      const custPhone = data.customer?.owner_phone_number ?? '';
      setDriverName(data.customer?.driver_name || custName);
      setDriverContact(cleanTo8Digits(data.customer?.driver_phone_number || custPhone));
      setCustomerName(custName);
      setCustomerContact(cleanTo8Digits(custPhone));
      setMulkiyaState(data.customer?.mulkiya_id ?? '');

      // Pricing is included inline on the job response (calculated from the
      // configured charges by vehicle type). Fall back to the pricing endpoint.
      let resolvedPricing = data.pricing;
      if (resolvedPricing) {
        setPricing(resolvedPricing);
      } else {
        try {
          resolvedPricing = await jobService.getPricing(jobId);
          setPricing(resolvedPricing);
        } catch {
          setPricing(null);
        }
      }

      // Silent refresh (e.g. the Refresh button, or after an image upload) only
      // updates the data on the step the user is already viewing — it never
      // re-derives/jumps the step, unlike the initial load.
      if (!silent) {
        // Keep step from URL if valid, otherwise default based on status & payment info
        let urlStep: number | null = null;
        if (typeof window !== 'undefined') {
          const urlParams = new URLSearchParams(window.location.search);
          urlStep = parseInt(urlParams.get('step') || '', 10);
        }

        if (urlStep && urlStep >= 1 && urlStep <= 4) {
          setCurrentStep(urlStep as 1 | 2 | 3 | 4);
        } else {
          // Whether the job has actually been started (Start Test clicked) is
          // what decides Payment vs. Test & Submit — not the payable amount,
          // which can still show > 0 after a full payment due to pricing
          // recalculation quirks and wrongly bounce a started job back to Payment.
          const isStarted = Boolean(data.started_at || data.infile_name);
          if (data.status === 'Completed') {
            setCurrentStep(4);
          } else if (data.status === 'In Progress') {
            if (isStarted) {
              setCurrentStep(4);
            } else {
              setCurrentStep(3);
            }
          } else {
            setCurrentStep(1);
          }
        }
      }
      return true;
    } catch (err) {
      const message = getLoadApiErrorMessage(err, 'Failed to load job details');
      if (silent) {
        toast.error(message);
      } else {
        setError(message);
      }
      return false;
    } finally {
      if (silent) {
        setRefreshing(false);
      } else {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (id) {
      void loadJobDetail(id);
    }
  }, [id, loadJobDetail]);

  // Background refresh — silently re-fetches this job every 30s so the page
  // stays current (e.g. an OUT file landing, a payment posting elsewhere)
  // without a visible loading state. Reuses the same silent path as the
  // manual "Refresh now" button; the query itself is only a 30s trigger, the
  // actual state updates still go through loadJobDetail.
  useQuery({
    queryKey: id ? queryKeys.jobs.detail(id) : ['jobs', 'detail', 'disabled'],
    queryFn: async () => {
      if (id) await loadJobDetail(id, { silent: true });
      return null;
    },
    enabled: !!id,
    // Poll quickly while the lane result is outstanding so it appears within
    // seconds of the OUT file landing (the watcher scans every 5s).
    refetchInterval: () =>
      job?.status === 'In Progress' && !job.raw.outfile_name ? 5000 : 30000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  // Sync URL changes (e.g. browser back/forward) to state
  useEffect(() => {
    const urlStep = parseInt(searchParams.get('step') || '', 10);
    if (urlStep >= 1 && urlStep <= 4 && urlStep !== currentStep) {
      setCurrentStep(urlStep as 1 | 2 | 3 | 4);
    }
  }, [searchParams, currentStep]);

  // Created stage → save customer + driver details onto the customer record,
  // then advance to Invoice Details.
  const handleCreatedNext = async (): Promise<void> => {
    const linkedCustomerId = job?.raw.customer?.id;
    if (id && job && !id.startsWith('dummy-') && linkedCustomerId) {
      try {
        await customerTransactionService.update(linkedCustomerId, {
          owner_name: customerName.trim() || undefined,
          owner_phone_number: customerContact.trim() || undefined,
          driver_name: driverName.trim() || undefined,
          driver_phone_number: driverContact.trim() || undefined,
          mulkiya_id: mulkiyaState.trim() || undefined,
        });
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Failed to save details'));
        return;
      }
    }
    setCurrentStep(2);
  };

  const handleSaveDetails = async (): Promise<void> => {
    // --- Validate ---
    const errors: Record<string, string> = {};
    // Oman phone: exactly 8 digits
    const omanPhoneRegex = /^\d{8}$/;
    // Mulkiya ID: 10 digits + 1 uppercase/lowercase letter
    const mulkiyaRegex = /^\d{10}[A-Za-z]$/;

    // Names are required but otherwise unconstrained — stored as typed.
    if (!tempCustomerName.trim()) {
      errors.customerName = 'Customer name is required.';
    }

    if (!tempCustomerContact.trim()) {
      errors.customerContact = 'Phone number is required.';
    } else if (!omanPhoneRegex.test(tempCustomerContact.trim())) {
      errors.customerContact = 'Enter a valid 8-digit phone number (e.g. 91234567).';
    }

    if (!tempDriverName.trim()) {
      errors.driverName = 'Driver name is required.';
    }

    if (!tempDriverContact.trim()) {
      errors.driverContact = 'Phone number is required.';
    } else if (!omanPhoneRegex.test(tempDriverContact.trim())) {
      errors.driverContact = 'Enter a valid 8-digit phone number (e.g. 91234567).';
    }

    if (!tempMulkiyaState.trim()) {
      errors.mulkiyaState = 'Mulkiya ID is required.';
    } else if (!mulkiyaRegex.test(tempMulkiyaState.trim())) {
      errors.mulkiyaState = 'Must be exactly 10 digits followed by 1 letter (e.g. 1234567890A).';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    setFormErrors({});

    const linkedCustomerId = job?.raw.customer?.id;
    if (id && job && !id.startsWith('dummy-') && linkedCustomerId) {
      try {
        await customerTransactionService.update(linkedCustomerId, {
          owner_name: tempCustomerName.trim(),
          owner_phone_number: tempCustomerContact.trim(),
          driver_name: tempDriverName.trim(),
          driver_phone_number: tempDriverContact.trim(),
          mulkiya_id: tempMulkiyaState.trim(),
        });
        toast.success('Customer details updated successfully');
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Failed to save details'));
        return;
      }
    } else {
      toast.success('Customer details updated (mock/local only)');
    }

    // Apply the temp states to the main display state variables
    setCustomerName(tempCustomerName.trim());
    setCustomerContact(tempCustomerContact.trim());
    setDriverName(tempDriverName.trim());
    setDriverContact(tempDriverContact.trim());
    setMulkiyaState(tempMulkiyaState.trim());

    setIsEditModalOpen(false);
  };

  // Start Test → generate the IN file to the Admin PC + mark In Progress, then
  // move to the Test & Submit stage.
  const handleStartTest = async (): Promise<void> => {
    if (!id || !job) return;
    try {
      if (!id.startsWith('dummy-')) {
        const updated = await jobService.start(id);
        setJob(toJobDetailView(updated));
      } else {
        setJob({ ...job, status: 'In Progress' });
      }
      setCurrentStep(4);
      toast.success('Job started — IN file generated');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to start test'));
    }
  };

  /**
   * The invoice step's one action, rendered at the top and the bottom.
   *
   * Which action it is depends on whether anything is still owed: money
   * outstanding means Payment next, a fully settled invoice means the test can
   * start. Defined once so the two placements cannot disagree.
   */
  const invoiceAction =
    payableAmount > 0 ? (
      <button
        onClick={() => setCurrentStep(3)}
        disabled={chargeMissing}
        className="px-6 py-2.5 bg-[#111827] text-white hover:bg-gray-800 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Proceed to Payment
      </button>
    ) : (
      <button
        onClick={() => void handleStartTest()}
        disabled={chargeMissing}
        className="px-6 py-2.5 bg-[#111827] text-white hover:bg-gray-800 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Start Test
      </button>
    );

  // Submit → submit to ROP (same-day) + complete the job, then print.
  const handleSubmit = async (): Promise<void> => {
    if (!id || !job) return;
    setSubmitting(true);
    try {
      if (!id.startsWith('dummy-')) {
        const updated = await jobService.submit(id);
        setJob(toJobDetailView(updated));
      }
      setShowSubmitConfirm(false);
      setJustSubmitted(true);
      toast.success('Job submitted & completed');
      // Deliberately no navigate here: the operator still has to print the
      // certificate, and leaving the page would take the record away before
      // they could.
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to submit job'));
      setShowSubmitConfirm(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrint = (): void => {
    window.print();
  };

  // Redo Test → flag the job for a redo.
  const handleRedo = async (): Promise<void> => {
    if (!id || !job) return;
    try {
      if (!id.startsWith('dummy-')) {
        const updated = await jobService.redo(id);
        setJob(toJobDetailView(updated));
      }
      toast.success('Job flagged for redo');
      navigate(ROUTES.JOB_MANAGEMENT);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to flag redo'));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-100">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
      </div>
    );
  }

  if (error?.trim() || !job) {
    return (
      <div className="flex flex-col items-center justify-center min-h-100 text-gray-900 gap-4" style={{ marginLeft: '20px', marginRight: '20px' }}>
        <p className="text-red-500 font-semibold">{error?.trim() || 'Job not found'}</p>
        <button
          onClick={() => navigate(backToListPath)}
          className="px-4 py-2 bg-gray-950 text-white rounded-lg text-sm font-semibold hover:bg-gray-800 transition-colors"
        >
          Back to Job Management
        </button>
      </div>
    );
  }

  const jobLabel = job.displayId;
  const invoiceId = job.displayId.replace('#', '').replace('J', 'JO') + '-INV01';
  const invoiceDate = '11 May 2026';
  const cust = job.raw.customer;
  const vr = job.raw.vehicleRecord;
  const customerId = cust?.id_number || '—';
  const vin = vr?.chassis_no || '—';
  const mulkiyaId = mulkiyaState || '—';
  const brandModel = [vr?.vehicle_make, vr?.vehicle_model].filter(Boolean).join(' ') || '—';

  const renderNeetTable = (rows: PaymentRow[]) => {
    return (
      <div className="w-full bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
        <table className="w-full text-left" style={{ borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '2px solid #E5E7EB', backgroundColor: '#F9FAFB' }}>
              <th className="px-5 py-3 text-[10px] font-semibold text-gray-500 tracking-wider">Payment Id</th>
              <th className="px-5 py-3 text-[10px] font-semibold text-gray-500 tracking-wider">Pay Date</th>
              <th className="px-5 py-3 text-[10px] font-semibold text-gray-500 tracking-wider">Payment Type</th>
              <th className="px-5 py-3 text-[10px] font-semibold text-gray-500 tracking-wider text-right">Charges</th>
              <th className="px-5 py-3 text-[10px] font-semibold text-gray-500 tracking-wider text-right">Vat</th>
              <th className="px-5 py-3 text-[10px] font-semibold text-gray-500 tracking-wider text-right">Grand Total inc. vat</th>
            </tr>
          </thead>
          <tbody>
            {rows.length > 0 ? (
              rows.map((row, idx) => (
                <tr key={idx} className="hover:bg-gray-50/50 transition-colors" style={{ borderBottom: '1px solid #E5E7EB' }}>
                  <td className="px-5 py-3.5 font-semibold text-gray-900" style={{ fontSize: '16px' }}>{row.paymentId}</td>
                  <td className="px-5 py-3.5 text-gray-900" style={{ fontSize: '16px' }}>{row.payDate}</td>
                  <td className="px-5 py-3.5 text-gray-900" style={{ fontSize: '16px' }}>{row.paymentType}</td>
                  <td className="px-5 py-3.5 text-right font-medium text-gray-900" style={{ fontSize: '16px' }}>{row.charges}</td>
                  <td className="px-5 py-3.5 text-right font-medium text-gray-900" style={{ fontSize: '16px' }}>{row.vat}</td>
                  <td className="px-5 py-3.5 text-right font-semibold text-gray-900" style={{ fontSize: '16px' }}>{row.grandTotal}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-gray-400 text-xs">
                  No records found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6 text-gray-900">

      {/* Header Block */}
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-3.5">
          <button
            onClick={() => navigate(backToListPath)}
            className="p-2.5 flex items-center justify-center rounded-xl bg-white border border-neutral-200 text-[#475467] hover:text-[#101828] hover:bg-neutral-50 active:bg-neutral-100 transition-all cursor-pointer shadow-[0_1px_2px_rgba(16,24,40,0.05)]"
            title="Back to Job Management"
          >
            <svg className="w-5 h-5 stroke-[2.2]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
            </svg>
          </button>
          <div>
            <h1 className="flex items-center gap-3 text-[26px] font-semibold text-gray-900 tracking-tight leading-none">
              Job - {jobLabel}
              {job.raw.rop_required === false && (
                <span
                  title="ROP is turned off for this job: no ROP check and no ROP submission."
                  className="text-xs font-semibold tracking-normal text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-1"
                >
                  ROP: Disabled
                </span>
              )}
            </h1>
            <p className="flex items-center gap-1 text-sm text-gray-500 mt-1.5 font-semibold">
              {job.vehicle}
              <CopyButton value={job.vehicle !== '—' ? job.vehicle : null} label="Plate number" />
              {` • ${job.center} • ${job.line}`}
            </p>
          </div>
        </div>
        {currentStep === 2 && invoiceAction}
        {currentStep === 1 && (
          <button
            onClick={() => void handleCreatedNext()}
            disabled={!createdComplete}
            title={createdComplete ? undefined : 'Fill all customer and driver details to continue'}
            className="bg-[#111827] text-white w-40 py-2.5 rounded-lg text-sm font-semibold hover:bg-gray-800 transition-colors shadow-sm cursor-pointer text-center disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#111827]"
          >
            Next
          </button>
        )}

      </div>

      {/* Stepper progress indicator with Actions on the right */}
      <div className="flex items-center justify-between gap-4 w-full">
        <div className="max-w-150 flex-1 flex rounded-lg border border-[#D0D5DD] overflow-hidden bg-white select-none">
          {/* Step 1: Created (display-only — navigation is via the action buttons) */}
          <div
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-3 border-r border-[#D0D5DD] text-sm font-semibold transition-all cursor-default whitespace-nowrap ${currentStep >= 1
              ? 'bg-[#ECFDF5] text-[#15803D] hover:bg-[#D1FAE5]'
              : 'bg-white text-[#344054] hover:bg-gray-50'
              }`}
          >
            <span className={`w-5 h-5 rounded-full flex items-center justify-center font-semibold text-[11px] flex-none ${currentStep >= 1 ? 'bg-[#15803D] text-white' : 'bg-[#475467] text-white'
              }`}>
              {currentStep >= 2 ? (
                <svg className="w-2.5 h-2.5 text-white" fill="none" stroke="currentColor" strokeWidth="3.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              ) : '1'}
            </span>
            <span>Created</span>
          </div>

          {/* Step 2: Invoice Details */}
          <div
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-3 border-r border-[#D0D5DD] text-sm font-semibold transition-all cursor-default whitespace-nowrap ${currentStep >= 2
              ? 'bg-[#ECFDF5] text-[#15803D] hover:bg-[#D1FAE5]'
              : 'bg-white text-[#344054] hover:bg-gray-50'
              }`}
          >
            <span className={`w-5 h-5 rounded-full flex items-center justify-center font-semibold text-[11px] flex-none ${currentStep >= 2 ? 'bg-[#15803D] text-white' : 'bg-[#475467] text-white'
              }`}>
              {currentStep >= 3 ? (
                <svg className="w-2.5 h-2.5 text-white" fill="none" stroke="currentColor" strokeWidth="3.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              ) : '2'}
            </span>
            <span>Invoice Details</span>
          </div>

          {/* Step 3: Payment */}
          <div
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-3 border-r border-[#D0D5DD] text-sm font-semibold transition-all cursor-default whitespace-nowrap ${currentStep >= 3
              ? 'bg-[#ECFDF5] text-[#15803D] hover:bg-[#D1FAE5]'
              : 'bg-white text-[#344054] hover:bg-gray-50'
              }`}
          >
            <span className={`w-5 h-5 rounded-full flex items-center justify-center font-semibold text-[11px] flex-none ${currentStep >= 3 ? 'bg-[#15803D] text-white' : 'bg-[#475467] text-white'
              }`}>
              {currentStep >= 4 ? (
                <svg className="w-2.5 h-2.5 text-white" fill="none" stroke="currentColor" strokeWidth="3.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              ) : '3'}
            </span>
            <span>Payment</span>
          </div>

          {/* Step 4: Test & Submit */}
          <div
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-3 text-sm font-semibold transition-all cursor-default whitespace-nowrap ${currentStep >= 4
              ? 'bg-[#ECFDF5] text-[#15803D] hover:bg-[#D1FAE5]'
              : 'bg-white text-[#344054] hover:bg-gray-50'
              }`}
          >
            <span className={`w-5 h-5 rounded-full flex items-center justify-center font-semibold text-[11px] flex-none ${currentStep >= 4 ? 'bg-[#15803D] text-white' : 'bg-[#475467] text-white'
              }`}>
              4
            </span>
            <span>Test & Submit</span>
          </div>
        </div>



        {currentStep === 4 && (
          <div className="no-print flex items-center gap-3">
            <button
              onClick={() => {
                // Provider filing too — it is rendered on this screen, so a
                // refresh that left it stale would still show the operator an
                // out-of-date warning after they pressed the button.
                void loadProviderEvent();
                void loadJobDetail(id, { silent: true }).then((success) => {
                  if (success) toast.success('Job details refreshed successfully');
                });
              }}
              disabled={refreshing}
              className="group flex items-center gap-2 px-4 py-2 bg-white border border-[#d0d5dd] hover:bg-neutral-50 text-[#344054] rounded-lg text-sm font-semibold transition-all shadow-[0_1px_2px_rgba(16,24,40,0.05)] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <svg
                className={`w-4 h-4 text-slate-500 transition-transform duration-500 ease-out ${refreshing ? 'animate-spin' : 'group-hover:rotate-180'}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
              </svg>
              <span>{refreshing ? 'Refreshing...' : 'Refresh now'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Customer Details Table Group (Only visible in Step 1) */}
      {currentStep === 1 && (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden flex flex-col text-left mb-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left" style={{ borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #E5E7EB', backgroundColor: '#F9FAFB' }}>
                  <th className="px-5 py-3 text-[10px] font-semibold text-gray-500 tracking-wider">Customer / Owner Name</th>
                  <th className="px-5 py-3 text-[10px] font-semibold text-gray-500 tracking-wider">Customer / Owner Phone</th>
                  <th className="px-5 py-3 text-[10px] font-semibold text-gray-500 tracking-wider">Driver Name</th>
                  <th className="px-5 py-3 text-[10px] font-semibold text-gray-500 tracking-wider">Driver Phone</th>
                  <th className="px-5 py-3 text-[10px] font-semibold text-gray-500 tracking-wider">Mulkiya ID</th>
                  <th className="px-5 py-3 text-[10px] font-semibold text-gray-500 tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderTop: '1px solid #E5E7EB' }}>
                  <td className="px-5 py-4 font-semibold text-gray-900" style={{ fontSize: '16px' }}>{customerName || '—'}</td>
                  <td className="px-5 py-4 font-semibold text-gray-900" style={{ fontSize: '16px' }}>{customerContact || '—'}</td>
                  <td className="px-5 py-4 font-semibold text-gray-900" style={{ fontSize: '16px' }}>{driverName || '—'}</td>
                  <td className="px-5 py-4 font-semibold text-gray-900" style={{ fontSize: '16px' }}>{driverContact || '—'}</td>
                  <td className="px-5 py-4 font-semibold text-gray-900" style={{ fontSize: '16px' }}>{mulkiyaId || '—'}</td>
                  <td className="px-5 py-4 text-right">
                    <button
                      type="button"
                      onClick={handleOpenEditModal}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#111827] text-white hover:bg-gray-800 rounded-lg text-xs font-semibold transition-colors cursor-pointer shadow-sm"
                    >
                      <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.83 19.992a.75.75 0 01-.328.216l-3.58 1.074a.075.075 0 01-.093-.093l1.074-3.58a.75.75 0 01.216-.328L16.863 4.487zm0 0L19.5 7.125" />
                      </svg>
                      Edit
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail Content List */}
      <div className="flex flex-col gap-5 w-full">
        {currentStep === 1 && (
          <>
            {/* Info cards — 2 per row on wide screens, stacked on small */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
              {/* Card 1: Job Info */}
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="px-5 py-3 border-b border-gray-200 bg-[#F9FAFB]">
                  <h3 className="text-sm font-semibold text-gray-900">Job Info</h3>
                </div>
                <div className="divide-y divide-gray-200">
                  <div className="px-5 py-3 flex justify-between items-center text-sm">
                    <span className="text-gray-500 font-medium">Job ID</span>
                    <span className="text-gray-900 font-semibold">{job.id}</span>
                  </div>
                  <div className="px-5 py-3 flex justify-between items-center text-sm">
                    <span className="text-gray-500 font-medium">Job Status</span>
                    <span className="text-gray-900 font-semibold">{job.status}</span>
                  </div>
                  <div className="px-5 py-3 flex justify-between items-center text-sm">
                    <span className="text-gray-500 font-medium">Center Name</span>
                    <span className="text-gray-900 font-semibold">{job.center}</span>
                  </div>
                  <div className="px-5 py-3 flex justify-between items-center text-sm">
                    <span className="text-gray-500 font-medium">Line</span>
                    {isEditingLine ? (
                      <div className="flex items-center gap-2 flex-1 justify-end min-w-0">
                        <div className="w-72 relative z-30">
                          <CustomSelect
                            label="Select line"
                            options={linesForCentre.map((l) => ({ label: l.name, value: l.id }))}
                            value={selectedLineId}
                            onChange={setSelectedLineId}
                            buttonClassName="py-1.5 px-3 whitespace-nowrap"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleSaveLine}
                          disabled={isSavingLine}
                          className="shrink-0 px-2.5 py-1.5 bg-[#111827] text-white hover:bg-gray-800 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                        >
                          {isSavingLine ? '...' : 'Save'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsEditingLine(false)}
                          disabled={isSavingLine}
                          className="shrink-0 px-2.5 py-1.5 border border-gray-200 text-gray-600 hover:bg-gray-50 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="text-gray-900 font-semibold">{job.line}</span>
                        <button
                          type="button"
                          onClick={() => void handleOpenLineEdit()}
                          className="p-1 hover:bg-gray-100 text-gray-500 hover:text-gray-900 rounded-lg transition-colors cursor-pointer"
                          title="Change line"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.83 19.992a.75.75 0 01-.328.216l-3.58 1.074a.075.075 0 01-.093-.093l1.074-3.58a.75.75 0 01.216-.328L16.863 4.487zm0 0L19.5 7.125" />
                          </svg>
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="px-5 py-3 flex justify-between items-center text-sm">
                    <span className="text-gray-500 font-medium">Created</span>
                    <span className="text-gray-900 font-semibold">{job.created}</span>
                  </div>
                </div>
              </div>

              {/* Card 2: Vehicle Information */}
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="px-5 py-3 border-b border-gray-200 bg-[#F9FAFB]">
                  <h3 className="text-sm font-semibold text-gray-900">Vehicle Information</h3>
                </div>
                <div className="divide-y divide-gray-200">
                  <div className="px-5 py-3 flex justify-between items-center text-sm">
                    <span className="text-gray-500 font-medium">Plate Number</span>
                    <span className="text-gray-900 font-semibold">{job.vehicle}</span>
                  </div>
                  <div className="px-5 py-3 flex justify-between items-center text-sm">
                    <span className="text-gray-500 font-medium">VIN / Chassis No</span>
                    <span className="text-gray-900 font-semibold">{vin}</span>
                  </div>
                  <div className="px-5 py-3 flex justify-between items-center text-sm">
                    <span className="text-gray-500 font-medium">Type / Category</span>
                    <span className="text-gray-900 font-semibold">{vehicleType || '—'}</span>
                  </div>
                  <div className="px-5 py-3 flex justify-between items-center text-sm">
                    <span className="text-gray-500 font-medium">Mulkiya Id</span>
                    <span className="text-gray-900 font-semibold">{mulkiyaId}</span>
                  </div>
                  <div className="px-5 py-3 flex justify-between items-center text-sm">
                    <span className="text-gray-500 font-medium">Brand / Model</span>
                    <span className="text-gray-900 font-semibold">{brandModel}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Advance Amount Info — always shown. Walk-ins have no online advance,
                so the table renders empty (advance comes from the online API only). */}
            <div className="flex flex-col gap-3">
              <h3 className="text-[15px] font-semibold text-gray-900 text-left px-1">Advance Amount Info</h3>
              {renderNeetTable(advanceRows)}
            </div>

            {/* Payment Info Table Card */}
            <div className="flex flex-col gap-3">
              <h3 className="text-[15px] font-semibold text-gray-900 text-left px-1">Payment Info</h3>
              {renderNeetTable(paymentRows)}
            </div>

            {/* Repeated at the foot of the step: the two payment tables push the
                header off screen, so the control that moves the job on should be
                where the reading ends, not only where it started. */}
            <div className="flex justify-end">
              <button
                onClick={() => void handleCreatedNext()}
                disabled={!createdComplete}
                title={createdComplete ? undefined : 'Fill all customer and driver details to continue'}
                className="bg-[#111827] text-white w-40 py-2.5 rounded-lg text-sm font-semibold hover:bg-gray-800 transition-colors shadow-sm cursor-pointer text-center disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#111827]"
              >
                Next
              </button>
            </div>
          </>
        )}

        {currentStep === 3 && (
          <JobPaymentForm
            job={job}
            invoiceId={invoiceId}
            vehicleType={vehicleType}
            vehicleCategory={vehicleCategoryLabel}
            amount={payableAmount.toFixed(3)}
            centerCharges={centerCharges}
            ropCharges={ropCharges}
            vatPercent={vatPercent}
            advanceAmount={advanceAmount}
            payableAmount={payableAmount}
            bookingType={job?.raw?.appointment?.booking_type || (advanceAmount > 0 ? 'Online' : 'Appointment')}
            appointmentPaymentMode={job?.raw?.appointment?.payment_mode}
            isPrepaid={advanceAmount > 0 || (payableAmount === 0 && grandTotal > 0) || job?.raw?.appointment?.booking_type === 'Online'}
            onCancel={() => setCurrentStep(2)}
            onSuccess={() => void handleStartTest()}
          />
        )}

        {currentStep === 2 && (
          <>
            {/* Bento Grid: left = Invoice Details (top) + Customer Info (bottom) | right = Vehicle Info full height */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-stretch">

              {/* Left Column: Invoice Details + Customer Info stacked */}
              <div className="flex flex-col gap-3">

                {/* Invoice Details Card */}
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden text-left">
                  <div className="px-5 py-3 border-b border-gray-200 bg-[#F9FAFB]">
                    <h3 className="text-base font-semibold text-gray-900">Invoice Details</h3>
                  </div>
                  <div className="divide-y divide-gray-200">
                    <div className="px-5 py-3 flex justify-between items-center text-sm">
                      <span className="text-gray-500 font-semibold">Invoice ID</span>
                      <span className="text-gray-900 font-semibold">{invoiceId}</span>
                    </div>
                    <div className="px-5 py-3 flex justify-between items-center text-sm">
                      <span className="text-gray-500 font-semibold">Invoice Date</span>
                      <span className="text-gray-900 font-semibold">{invoiceDate}</span>
                    </div>
                  </div>
                </div>

                {/* Customer Info Card */}
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden text-left flex-1">
                  <div className="px-5 py-3 border-b border-gray-200 bg-[#F9FAFB]">
                    <h3 className="text-base font-semibold text-gray-900">Customer Info</h3>
                  </div>
                  <div className="divide-y divide-gray-200">
                    <div className="px-5 py-3 flex justify-between items-center text-sm">
                      <span className="text-gray-500 font-semibold">Name</span>
                      <span className="text-gray-900 font-semibold">{job.customer}</span>
                    </div>
                    <div className="px-5 py-3 flex justify-between items-center text-sm">
                      <span className="text-gray-500 font-semibold">Phone</span>
                      <span className="text-gray-900 font-semibold">{customerContact || '—'}</span>
                    </div>
                    <div className="px-5 py-3 flex justify-between items-center text-sm">
                      <span className="text-gray-500 font-semibold">ID Number</span>
                      <span className="text-gray-900 font-semibold">{customerId}</span>
                    </div>
                  </div>
                </div>

              </div>{/* end left column */}

              {/* Right Column: Vehicle Info spanning full height */}
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm text-left flex flex-col">
                <div className="px-5 py-3 border-b border-gray-200 bg-[#F9FAFB] rounded-t-xl">
                  <h3 className="text-base font-semibold text-gray-900">Vehicle Info</h3>
                </div>
                <div className="divide-y divide-gray-200 flex-1">
                  <div className="px-5 py-3 flex justify-between items-center text-sm">
                    <span className="text-gray-500 font-semibold">Plate Number</span>
                    <span className="text-gray-900 font-semibold">{job.vehicle}</span>
                  </div>
                  <div className="px-5 py-3 flex justify-between items-center text-sm">
                    <span className="text-gray-500 font-semibold">VIN</span>
                    <span className="text-gray-900 font-semibold">{vin}</span>
                  </div>
                  <div className="px-5 py-3 flex justify-between items-center text-sm">
                    <span className="text-gray-500 font-semibold">Mulkiya Id</span>
                    <span className="text-gray-900 font-semibold">{mulkiyaId}</span>
                  </div>
                  <div className="px-5 py-3 flex justify-between items-center text-sm">
                    <span className="text-gray-500 font-semibold">Brand / Model</span>
                    <span className="text-gray-900 font-semibold">{brandModel}</span>
                  </div>
                  <div className="px-5 py-2 flex justify-between items-center text-sm">
                    <span className="text-gray-500 font-semibold">Vehicle Type</span>
                    {vehicleTypes.length > 0 && !isPricingLocked ? (
                      <div className="w-32.5 relative z-40">
                        <CustomSelect
                          label={formatVehicleType(vehicleType) || 'Select type'}
                          options={vehicleTypes.map(type => ({ label: formatVehicleType(type), value: type }))}
                          value={vehicleType}
                          onChange={handleVehicleTypeChange}
                          buttonClassName="py-1.5 px-3"
                        />
                      </div>
                    ) : (
                      <span className="text-gray-900 font-semibold">{formatVehicleType(vehicleType) || '—'}</span>
                    )}
                  </div>
                  <div className="px-5 py-2 flex justify-between items-center text-sm">
                    <span className="flex items-center gap-1.5 text-gray-500 font-semibold">
                      Vehicle Category / Invoice Type
                      {isPricingLocked && (
                        <span
                          title="Paid at booking — the vehicle type and category are fixed at what the customer was charged."
                          className="inline-flex h-3.5 w-3.5 shrink-0 cursor-help select-none items-center justify-center rounded-full border border-slate-300 text-[9px] font-bold text-slate-400"
                        >
                          i
                        </span>
                      )}
                    </span>
                    {categoryChargesForType.length > 0 && !isPricingLocked ? (
                      <div className="w-100 relative z-30">
                        <CustomSelect
                          label="Select category"
                          options={categoryChargesForType.map((c) => ({
                            label: chargeCategoryLabel(c),
                            value: c.id,
                          }))}
                          value={activeCharge?.id ?? ''}
                          onChange={handleVehicleCategoryChange}
                          buttonClassName="py-1.5 px-3"
                        />
                      </div>
                    ) : (
                      <span className="text-gray-900 font-semibold">{vehicleCategoryLabel}</span>
                    )}
                  </div>

                </div>
              </div>{/* end right column */}

            </div>{/* end bento grid */}

            {/* Charges Breakdown Card */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 text-left flex flex-col gap-4">
              <h3 className="text-base font-semibold text-gray-900 border-b border-gray-100 pb-3 -mx-5 px-5">Charges Breakdown</h3>
              <div className="grid grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-500 mb-1.5">Cetner Charges</label>
                  <div className="bg-[#F8F9FC] border border-gray-100 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 font-semibold">
                    {centerCharges.toFixed(3)} OMR
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-500 mb-1.5">ROP Charges</label>
                  <div className="bg-[#F8F9FC] border border-gray-100 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 font-semibold">
                    {ropCharges.toFixed(3)} OMR
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-500 mb-1.5">VAT%</label>
                  <div className="bg-[#F8F9FC] border border-gray-100 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 font-semibold">
                    {vatPercent}%
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-500 mb-1.5">Grand Total INC VAT(A)</label>
                  <div className="bg-[#F8F9FC] border border-gray-100 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 font-semibold">
                    {grandTotal.toFixed(3)} OMR
                  </div>
                </div>
              </div>
            </div>

            {/* Calculation Matrix Card */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 text-left flex flex-col gap-4">
              <div className="grid grid-cols-5 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-500 mb-1.5">Advanced Amount inc tax(B)</label>
                  <div className="bg-[#F8F9FC] border border-gray-100 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 font-semibold">
                    {advanceAmount.toFixed(3)} OMR
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-500 mb-1.5">Customer Payable Amount(A-B)</label>
                  <div className="bg-[#F8F9FC] border border-gray-100 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 font-semibold">
                    {payableAmount.toFixed(3)}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-500 mb-1.5">Collected Amount</label>
                  <div className="bg-[#F8F9FC] border border-gray-100 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 font-semibold">
                    {collectedAmount.toFixed(3)}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-500 mb-1.5">VAT Amount</label>
                  <div className="bg-[#F8F9FC] border border-gray-100 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 font-semibold">
                    {vatAmount.toFixed(3)}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-500 mb-1.5">Total Collected Amount</label>
                  <div className="bg-[#F8F9FC] border border-gray-100 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 font-semibold">
                    {totalCollectedAmount.toFixed(3)} OMR
                  </div>
                </div>
              </div>
            </div>

            {chargeMissing && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
                No charge is configured in the Charges master for this vehicle type / category.
                Pick a configured type above to price this job, or add the charge in the
                Charges master — until then the payable amount is 0.
              </div>
            )}

            {/* A mapped job is priced as a DIFFERENT vehicle type than the one on
                the vehicle record. That has to be visible: the operator is
                collecting money under it, and the amount would otherwise look
                simply wrong next to the vehicle's own type. */}
            {!chargeMissing && mappedFromVehicleType && (
              <div className="rounded-lg border border-sky-300 bg-sky-50 px-4 py-3 text-sm font-medium text-sky-900">
                This vehicle is recorded as{' '}
                <span className="font-semibold">{formatVehicleType(mappedFromVehicleType)}</span>,
                which has no charge configured. It is priced as{' '}
                <span className="font-semibold">{formatVehicleType(vehicleType)}</span>
                {vehicleCategoryLabel !== '—' ? ` · ${vehicleCategoryLabel}` : ''} for this job only.
              </div>
            )}

            {/* Bottom Action Buttons Bar for Step 2 — the same action as the
                header, so a long invoice does not have to be scrolled back up. */}
            <div className="flex justify-end gap-3 w-full mt-5">{invoiceAction}</div>
          </>
        )}

        {currentStep === 4 && (
          <>
            {/* ── Row 1: In File + Out File combined card ─────────────────── */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="grid grid-cols-2 divide-x divide-gray-200">

                {/* In File */}
                <div className="p-5 flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-blue-500 flex-none"></span>
                    <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">In File</h3>
                  </div>
                  <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-3.5 bg-[#F9FAFB] hover:bg-gray-100 transition-colors">
                    <div className="w-9 h-9 rounded-lg bg-white flex items-center justify-center border border-gray-200 flex-none shadow-sm">
                      <svg className="w-4 h-4 text-blue-500" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div className="flex-1 min-w-0 text-left">
                      <p className="flex items-center gap-1 text-sm font-semibold text-gray-900 min-w-0">
                        <span className="truncate">{job.raw.infile_name || plateFileName(job.raw.vehicleRecord?.plate_number, 'data') || '—'}</span>
                        <CopyButton value={job.raw.infile_path || job.raw.infile_name} label="IN file path" />
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">{job.raw.infile_name ? (job.raw.infile_path || 'Generated') : 'Generated when the inspection starts'}</p>
                    </div>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full flex-none ${job.raw.infile_name ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                      {job.raw.infile_name ? 'Ready' : 'Pending'}
                    </span>
                    {job.raw.infile_name && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          void handlePreviewFile('IN');
                        }}
                        type="button"
                        className={`${ACTION_ICON_BUTTON} ${ACTION_ICON_TONE.default}`}
                        title="Preview file"
                        aria-label="Preview file"
                      >
                        <ScanEye size={18} primaryColor="currentColor" className="flex-none pointer-events-none" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Out File */}
                <div className="p-5 flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-purple-500 flex-none"></span>
                    <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Out File</h3>
                  </div>
                  <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-3.5 bg-[#F9FAFB] hover:bg-gray-100 transition-colors">
                    <div className="w-9 h-9 rounded-lg bg-white flex items-center justify-center border border-gray-200 flex-none shadow-sm">
                      {/* The rig writes this file on its own schedule, so while
                          it is outstanding the card spins rather than showing a
                          static icon that reads as "nothing is happening". */}
                      {job.raw.outfile_name ? (
                        <svg className="w-4 h-4 text-purple-500" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                        </svg>
                      ) : (
                        <Loader2 className="w-4 h-4 text-purple-500 animate-spin" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 text-left">
                      <p className="flex items-center gap-1 text-sm font-semibold text-gray-900 min-w-0">
                        <span className="truncate">{job.raw.outfile_name || plateFileName(job.raw.vehicleRecord?.plate_number, 'res') || '—'}</span>
                        <CopyButton value={job.raw.outfile_path || job.raw.outfile_name} label="OUT file path" />
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">{job.raw.outfile_name ? 'Received' : job.status === 'In Progress' ? 'Awaiting result from the lane…' : 'Expected after the inspection starts'}</p>
                    </div>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full flex-none ${job.raw.outfile_name ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                      {job.raw.outfile_name ? 'Received' : 'Waiting'}
                    </span>
                    {job.raw.outfile_name && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          void handlePreviewFile('OUT');
                        }}
                        type="button"
                        className={`${ACTION_ICON_BUTTON} ${ACTION_ICON_TONE.default}`}
                        title="Preview file"
                        aria-label="Preview file"
                      >
                        <ScanEye size={18} primaryColor="currentColor" className="flex-none pointer-events-none" />
                      </button>
                    )}
                  </div>
                </div>

              </div>
            </div>

            {/* ── Row 2: System Test ────────────────────────────────────────── */}
            {(() => {
              // Results come only from the lane's OUT file — nothing is shown
              // until it has been received and parsed.
              const results = getSystemTestResults(job.raw.test_results);
              const passed = results.filter((r) => r.pass).length;
              const failed = results.length - passed;
              const awaiting = job.status === 'In Progress';
              return (
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-gray-200 bg-[#F9FAFB] flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-gray-900">System Test</h3>
                    {results.length > 0 && (
                      <div className="flex items-center gap-2">
                        <span className="flex items-center gap-1.5 text-xs font-semibold bg-green-100 text-green-700 px-2.5 py-1 rounded-full">
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                          {passed} Passed
                        </span>
                        {failed > 0 && (
                          <span className="flex items-center gap-1.5 text-xs font-semibold bg-red-100 text-red-700 px-2.5 py-1 rounded-full">
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                            {failed} Failed
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="p-5">
                    {results.length > 0 ? (
                      <div className="grid grid-cols-3 gap-3">
                        {results.map((r) => (
                          <div
                            key={r.key}
                            className={`rounded-xl p-4 flex items-center gap-3 border ${r.pass ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}
                          >
                            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-white flex-none shadow-sm ${r.pass ? 'bg-green-500' : 'bg-red-500'}`}>
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d={r.pass ? 'M5 13l4 4L19 7' : 'M6 18L18 6M6 6l12 12'} />
                              </svg>
                            </div>
                            <div>
                              <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">{r.label} · {r.category}</p>
                              <p className={`text-sm font-semibold mt-0.5 ${r.pass ? 'text-green-700' : 'text-red-700'}`}>{r.value}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
                        {awaiting ? (
                          <Loader2 className="w-6 h-6 text-purple-500 animate-spin" />
                        ) : (
                          <svg className="w-6 h-6 text-gray-300" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                        )}
                        <p className="text-sm font-medium text-gray-700">
                          {awaiting
                            ? 'Waiting for the test result from the lane…'
                            : job.raw.outfile_name
                              ? 'The result file was received but contains no test results.'
                              : 'No test results yet.'}
                        </p>
                        <p className="text-xs text-gray-400">
                          {awaiting
                            ? 'Results appear here automatically once the OUT file is received.'
                            : 'Results are shown once the inspection has run on the lane.'}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* ── Row 3: Images ─────────────────────────────────────────────── */}
            <JobImagesSection
              jobId={id}
              anprCapture={job.raw.anprCapture ?? null}
              images={job.raw.images ?? []}
              onImagesChanged={() => void loadJobDetail(id, { silent: true })}
            />

            {/* ── Row 4: Visual Test ────────────────────────────────────────── */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-gray-200 bg-[#F9FAFB] flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-900">Visual Test</h3>
                <button
                  type="button"
                  onClick={openVisualTestModal}
                  className="px-3.5 py-2 border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 rounded-lg text-xs font-semibold transition-colors cursor-pointer shadow-sm"
                >
                  Update Test
                </button>
              </div>
              <div className="p-5 grid grid-cols-3 gap-3">
                {visualTests.map(({ label, value, status }) => {
                  const isPass = status === 'Pass';
                  const isFail = status === 'Fail';
                  const bgClass = isPass
                    ? 'bg-green-50/50 border-green-200'
                    : isFail
                      ? 'bg-rose-50/50 border-rose-200'
                      : 'bg-white border-gray-200';
                  const circleClass = isPass
                    ? 'bg-green-500'
                    : isFail
                      ? 'bg-rose-500'
                      : 'bg-gray-100 border border-gray-300';
                  return (
                    <div key={label} className={`rounded-xl p-4 flex items-center gap-3 border ${bgClass}`}>
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-none shadow-sm ${circleClass}`}>
                        {isPass && (
                          <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                        {isFail && (
                          <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" strokeWidth="3.5" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        )}
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">{label}</p>
                        <p className={`text-sm font-semibold mt-0.5 ${isPass ? 'text-green-700' : isFail ? 'text-rose-700' : 'text-gray-400'}`}>
                          {isPass ? 'Pass' : isFail ? 'Fail' : value}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ── Action Bar ────────────────────────────────────────────────── */}
            <div className="no-print flex justify-between items-center gap-3 w-full mt-5">
              <button
                onClick={() => navigate(backToListPath)}
                className="px-6 py-2.5 border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm"
              >
                Go back to list
              </button>
              {/* The booking behind this job was cancelled at the provider
                  after the job was created. The job is deliberately left
                  running — the car may be on the lane — so this is the only
                  thing that tells the operator to check before finishing. */}
              {job?.raw.appointment?.auto_convert_blocked_reason && (
                <div className="flex items-center gap-2 mr-auto ml-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2">
                  <span className="inline-flex h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                  <span
                    className="text-[12.5px] font-semibold text-amber-800 max-w-md truncate"
                    title={job.raw.appointment.auto_convert_blocked_reason}
                  >
                    {job.raw.appointment.auto_convert_blocked_reason}
                  </span>
                </div>
              )}

              {/* Provider delivery state. Shown only while the result is
                  not filed — a settled job, or one the provider holds no
                  booking for, has nothing to say here. The next attempt is
                  named so the 30-minute wait is visible rather than silent. */}
              {providerPending && (
                <div className="flex items-center gap-3 mr-auto ml-3">
                  <div className="flex flex-col text-left">
                    <span className="text-[12.5px] font-semibold text-amber-700">
                      Result not yet filed with the appointment provider
                    </span>
                    <span
                      className="text-[11.5px] text-gray-500 max-w-md truncate"
                      title={providerEvent?.last_error ?? undefined}
                    >
                      {providerEvent
                        ? describeProviderFiling(providerEvent)
                        : ''}
                      {providerEvent?.next_attempt_at
                        ? ` · Retrying ${formatDateTime(providerEvent.next_attempt_at)}`
                        : ''}
                    </span>
                  </div>
                  <button
                    onClick={() => void retryProviderPush()}
                    disabled={retryingProvider}
                    className="px-4 py-2 border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 rounded-lg text-[12.5px] font-semibold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    {retryingProvider ? 'Sending…' : 'Push to provider'}
                  </button>
                </div>
              )}

              {/* Booking present, event never queued. Deliberately has no push
                  button: there is no event to re-send, and the submit path will
                  keep skipping until the centre is mapped to a branch. */}
              {providerNeverFiled && (
                <div className="flex items-center gap-3 mr-auto ml-3">
                  <div className="flex flex-col text-left">
                    <span className="text-[12.5px] font-semibold text-amber-700">
                      Result was not filed with the appointment provider
                    </span>
                    <span className="text-[11.5px] text-gray-500 max-w-md">
                      This job holds a provider booking, but no result was
                      queued. Check that its centre is mapped to a provider
                      branch, then submit again.
                    </span>
                  </div>
                </div>
              )}

              <div className="flex gap-3">
                {isGlobalActor && (
                  <button
                    onClick={() => setCurrentStep(3)}
                    className="px-6 py-2.5 border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm"
                  >
                    ← Back
                  </button>
                )}
                {/* Hidden for now at the user's request. When it comes back it
                    belongs behind `submitted`: before submission the inspection
                    has not produced a result, so "redo" would mean redoing
                    something that never finished, and sitting next to Submit it
                    would be mistaken for it. */}
                {SHOW_REDO_TEST && submitted && (
                  <button
                    onClick={() => void handleRedo()}
                    className="px-6 py-2.5 border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm"
                  >
                    Redo Test
                  </button>
                )}
                {submitted ? (
                  <>
                    <span className="flex items-center gap-1.5 px-3 text-sm font-semibold text-emerald-600">
                      <CheckCircle2 className="h-4 w-4" />
                      Submitted
                    </span>
                    <button
                      onClick={handlePrint}
                      className="flex items-center gap-2 px-6 py-2.5 bg-[#111827] text-white hover:bg-gray-800 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm"
                    >
                      <Printer className="h-4 w-4" />
                      Print Certificate
                    </button>
                    <button
                      onClick={() => navigate(ROUTES.JOB_MANAGEMENT)}
                      className="px-6 py-2.5 border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm"
                    >
                      Done
                    </button>
                  </>
                ) : (
                  /*
                   * Submit stays disabled until the lane has written its OUT
                   * file. Submitting sends the inspection result to ROP and
                   * completes the job, and without the OUT file there is no
                   * result to send — the push would carry nothing and the job
                   * would be closed on an inspection that never reported.
                   */
                  <button
                    onClick={() => setShowSubmitConfirm(true)}
                    disabled={!hasOutFile}
                    title={
                      hasOutFile
                        ? undefined
                        : 'Waiting for the OUT file — the lane has not reported a result for this job yet.'
                    }
                    className="px-6 py-2.5 bg-[#111827] text-white hover:bg-gray-800 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm disabled:cursor-not-allowed disabled:bg-gray-300 disabled:hover:bg-gray-300"
                  >
                    Submit
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Submitting locks the job, sends the result to ROP and queues it to the
          appointment provider, who close the booking on it — none of which can
          be undone from here, hence the confirmation. */}
      <ConfirmationModal
        variant="warning"
        isOpen={showSubmitConfirm}
        onClose={() => setShowSubmitConfirm(false)}
        onConfirm={() => void handleSubmit()}
        title="Submit this job?"
        message={(() => {
          // Name only where the result actually goes: ROP is skipped when it is
          // off for this job, and only provider bookings are filed upstream.
          const destinations = [
            job.raw.rop_required !== false ? 'ROP' : null,
            job.raw.appointment?.provider_booking_id ? 'the appointment provider' : null,
          ].filter(Boolean);
          const result = job.raw.overall_result?.toLowerCase() ?? 'inspection';
          const plate = job.raw.vehicleRecord?.plate_number ?? 'this vehicle';
          const where = destinations.length
            ? `submits the ${result} result for ${plate} to ${destinations.join(' and ')}, and locks the job`
            : `completes the job for ${plate} with the ${result} result and locks it. ROP is disabled for this job, so nothing is sent to ROP`;
          return `This ${where}. This cannot be undone.`;
        })()}
        confirmText="Yes, Submit"
        cancelText="Cancel"
        isSubmitting={submitting}
      />

      {/* Customer Details Edit Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center animate-fadeIn">
          <div className="relative bg-white rounded-xl p-6 w-full max-w-lg shadow-2xl flex flex-col gap-6 text-left border border-gray-100 animate-scaleIn">
            {/* Close Button */}
            <button
              onClick={() => setIsEditModalOpen(false)}
              className="absolute top-5 right-5 p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
              title="Close Dialog"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            {/* Header */}
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Customer Details</h2>
              <p className="text-xs text-gray-500 mt-1">Vehicle {job.vehicle}</p>
            </div>

            {/* Fields Grid */}
            <div className="grid grid-cols-2 gap-4">
              {/* Customer Name */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Customer / Owner Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={tempCustomerName}
                  placeholder="e.g. Ahmed Al Said"
                  onChange={(e) => {
                    // Block digits
                    const val = e.target.value.replace(/[0-9]/g, '');
                    setTempCustomerName(val);
                    if (formErrors.customerName) setFormErrors(prev => ({ ...prev, customerName: '' }));
                  }}
                  className={`w-full bg-white border rounded-lg px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none font-medium placeholder-gray-400 shadow-sm transition-colors ${formErrors.customerName
                    ? 'border-red-400 focus:border-red-500 focus:ring-1 focus:ring-red-400'
                    : 'border-[#D0D5DD] focus:border-gray-950 focus:ring-1 focus:ring-gray-950'
                    }`}
                />
                {formErrors.customerName && (
                  <p className="mt-1 text-xs text-red-500 flex items-center gap-1">
                    <svg className="w-3 h-3 flex-none" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                    {formErrors.customerName}
                  </p>
                )}
              </div>

              {/* Customer Phone */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Customer / Owner Phone Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={tempCustomerContact}
                  placeholder="e.g. 91234567"
                  maxLength={8}
                  onChange={(e) => {
                    // Allow only digits
                    const val = e.target.value.replace(/\D/g, '');
                    setTempCustomerContact(val);
                    if (formErrors.customerContact) setFormErrors(prev => ({ ...prev, customerContact: '' }));
                  }}
                  className={`w-full bg-white border rounded-lg px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none font-medium placeholder-gray-400 shadow-sm transition-colors ${formErrors.customerContact
                    ? 'border-red-400 focus:border-red-500 focus:ring-1 focus:ring-red-400'
                    : 'border-[#D0D5DD] focus:border-gray-950 focus:ring-1 focus:ring-gray-950'
                    }`}
                />
                {formErrors.customerContact && (
                  <p className="mt-1 text-xs text-red-500 flex items-center gap-1">
                    <svg className="w-3 h-3 flex-none" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                    {formErrors.customerContact}
                  </p>
                )}
              </div>

              {/* Driver Name */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Driver Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={tempDriverName}
                  placeholder="e.g. Ahmed Al Said"
                  onChange={(e) => {
                    const val = e.target.value.replace(/[0-9]/g, '');
                    setTempDriverName(val);
                    if (formErrors.driverName) setFormErrors(prev => ({ ...prev, driverName: '' }));
                  }}
                  className={`w-full bg-white border rounded-lg px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none font-medium placeholder-gray-400 shadow-sm transition-colors ${formErrors.driverName
                    ? 'border-red-400 focus:border-red-500 focus:ring-1 focus:ring-red-400'
                    : 'border-[#D0D5DD] focus:border-gray-950 focus:ring-1 focus:ring-gray-950'
                    }`}
                />
                {formErrors.driverName && (
                  <p className="mt-1 text-xs text-red-500 flex items-center gap-1">
                    <svg className="w-3 h-3 flex-none" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                    {formErrors.driverName}
                  </p>
                )}
              </div>

              {/* Driver Phone */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Driver Phone <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={tempDriverContact}
                  placeholder="e.g. 91234567"
                  maxLength={8}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '');
                    setTempDriverContact(val);
                    if (formErrors.driverContact) setFormErrors(prev => ({ ...prev, driverContact: '' }));
                  }}
                  className={`w-full bg-white border rounded-lg px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none font-medium placeholder-gray-400 shadow-sm transition-colors ${formErrors.driverContact
                    ? 'border-red-400 focus:border-red-500 focus:ring-1 focus:ring-red-400'
                    : 'border-[#D0D5DD] focus:border-gray-950 focus:ring-1 focus:ring-gray-950'
                    }`}
                />
                {formErrors.driverContact && (
                  <p className="mt-1 text-xs text-red-500 flex items-center gap-1">
                    <svg className="w-3 h-3 flex-none" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                    {formErrors.driverContact}
                  </p>
                )}
              </div>

              {/* Mulkiya ID */}
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Mulkiya ID <span className="text-red-500">*</span>
                  <span className="ml-2 text-gray-400 font-normal">(10 digits + 1 letter, e.g. 1104857324A)</span>
                </label>
                <input
                  type="text"
                  value={tempMulkiyaState}
                  placeholder="e.g. 1104857324A"
                  maxLength={11}
                  onChange={(e) => {
                    // Allow digits and one trailing letter only
                    const val = e.target.value.replace(/[^0-9A-Za-z]/g, '').slice(0, 11);
                    setTempMulkiyaState(val);
                    if (formErrors.mulkiyaState) setFormErrors(prev => ({ ...prev, mulkiyaState: '' }));
                  }}
                  className={`w-full bg-white border rounded-lg px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none font-medium placeholder-gray-400 shadow-sm transition-colors ${formErrors.mulkiyaState
                    ? 'border-red-400 focus:border-red-500 focus:ring-1 focus:ring-red-400'
                    : 'border-[#D0D5DD] focus:border-gray-950 focus:ring-1 focus:ring-gray-950'
                    }`}
                />
                {formErrors.mulkiyaState && (
                  <p className="mt-1 text-xs text-red-500 flex items-center gap-1">
                    <svg className="w-3 h-3 flex-none" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                    {formErrors.mulkiyaState}
                  </p>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="flex justify-end gap-3 border-t border-gray-100 pt-4 w-full">
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="px-5 py-2.5 border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSaveDetails()}
                className="px-5 py-2.5 bg-[#111827] text-white hover:bg-gray-800 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm"
              >
                Save Details
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Visual Test Edit Modal */}
      {isVisualTestModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center animate-fadeIn">
          <div className="relative bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl flex flex-col gap-5 text-left border border-gray-100 animate-scaleIn">

            {/* Close Button */}
            <button
              onClick={() => setIsVisualTestModalOpen(false)}
              className="absolute top-5 right-5 p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
              title="Close Dialog"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            {/* Header */}
            <div>
              <h2 className="text-lg font-bold text-gray-900">Visual Test</h2>
              <p className="text-xs text-gray-500 mt-1">Update visual inspection status items</p>
            </div>

            {/* Table layout of items */}
            <div className="flex flex-col gap-3">
              {/* Table Header */}
              <div className="flex justify-between items-center border-b border-gray-100 pb-2 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                <span>Visual Test</span>
                <span className="pr-12">Status</span>
              </div>

              {/* Rows */}
              <div className="flex flex-col divide-y divide-gray-100 max-h-75 overflow-y-auto pr-1">
                {tempVisualTests.map((item) => (
                  <div key={item.id} className="flex justify-between items-center py-2.5 first:pt-0 last:pb-0">
                    <span className="text-sm font-semibold text-slate-800">{item.label}</span>
                    <div className="flex items-center gap-4">
                      {/* Pass radio option */}
                      <label className="flex items-center gap-1.5 cursor-pointer text-xs font-semibold select-none">
                        <input
                          type="radio"
                          name={item.id}
                          checked={item.status === 'Pass'}
                          onChange={() => handleTempStatusChange(item.id, 'Pass')}
                          className="w-4.5 h-4.5 text-emerald-600 border-gray-300 focus:ring-emerald-500 cursor-pointer"
                        />
                        <span className={item.status === 'Pass' ? 'text-green-600 font-bold' : 'text-gray-400'}>Pass</span>
                      </label>
                      {/* Fail radio option */}
                      <label className="flex items-center gap-1.5 cursor-pointer text-xs font-semibold select-none">
                        <input
                          type="radio"
                          name={item.id}
                          checked={item.status === 'Fail'}
                          onChange={() => handleTempStatusChange(item.id, 'Fail')}
                          className="w-4.5 h-4.5 text-rose-600 border-gray-300 focus:ring-rose-500 cursor-pointer"
                        />
                        <span className={item.status === 'Fail' ? 'text-rose-600 font-bold' : 'text-gray-400'}>Fail</span>
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Actions Panel */}
            {(() => {
              const isAllPassed = tempVisualTests.every(t => t.status === 'Pass');
              const isAllFailed = tempVisualTests.every(t => t.status === 'Fail');
              return (
                <div className="bg-gray-50 border border-gray-100 rounded-xl px-4 py-3.5 flex items-center justify-end gap-5 text-xs font-bold text-gray-700">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isAllPassed}
                      onChange={(e) => {
                        if (e.target.checked) handleAllPassed();
                      }}
                      className="w-4 h-4 rounded border-gray-300 text-slate-900 focus:ring-slate-950 cursor-pointer"
                    />
                    <span>All Passed</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isAllFailed}
                      onChange={(e) => {
                        if (e.target.checked) handleAllFailed();
                      }}
                      className="w-4 h-4 rounded border-gray-300 text-slate-900 focus:ring-slate-950 cursor-pointer"
                    />
                    <span>Failed</span>
                  </label>
                </div>
              );
            })()}

            {/* Footer Buttons */}
            <div className="flex justify-end gap-3 border-t border-gray-100 pt-4 w-full">
              <button
                type="button"
                onClick={() => setIsVisualTestModalOpen(false)}
                className="px-5 py-2.5 border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveVisualTests}
                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm"
              >
                Update Test
              </button>
            </div>

          </div>
        </div>
      )}

      {/* IN / OUT File Preview Modal */}
      {previewKind && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center animate-fadeIn">
          <div className="relative bg-white rounded-2xl p-6 w-full max-w-2xl shadow-2xl flex flex-col gap-5 text-left border border-gray-100 animate-scaleIn">

            {/* Close Button */}
            <button
              onClick={() => setPreviewKind(null)}
              className="absolute top-5 right-5 p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
              title="Close Dialog"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            {/* Header */}
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {previewKind} File Preview
              </h2>
              <p className="text-xs text-gray-500 mt-1">
                {previewKind === 'IN'
                  ? 'Raw file content preview generated for the inspection machine'
                  : 'Raw result file exactly as the inspection machine wrote it'}
              </p>
              <p className="text-xs text-gray-400 mt-1 font-mono truncate">
                {previewKind === 'IN' ? job?.raw.infile_name : job?.raw.outfile_name}
              </p>
            </div>

            {/* Content Container */}
            <div className="flex flex-col gap-3 min-h-60 justify-center">
              {previewLoading ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900"></div>
                  <span className="text-xs text-slate-500 font-semibold">Loading file content...</span>
                </div>
              ) : (
                <pre className="bg-slate-950 text-slate-50 border border-slate-800 rounded-xl p-4 overflow-auto max-h-96 font-mono text-[11px] leading-relaxed text-left whitespace-pre-wrap select-text">
                  {previewContent}
                </pre>
              )}
            </div>

            {/* Footer Buttons */}
            <div className="flex justify-end gap-3 border-t border-gray-100 pt-4 w-full">
              <button
                type="button"
                onClick={() => setPreviewKind(null)}
                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm"
              >
                Close Preview
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
};

export default JobDetailPage;
