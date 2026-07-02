"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import tickImg from '@/assets/icons/tick_img.svg';
import { jobService } from '@/features/jobs/api/jobs.api';
import { customerTransactionService } from '@/features/customers/api/customers.api';
import { masterService } from '@/features/masters/api/masters.api';
import type { ApiCharge } from '@/types/charge.interface';
import type { JobPricing } from '@/types/job.interface';
import { toJobDetailView } from '../mappers';
import type { JobDetailView } from '../types';
import { getApiErrorMessage, getLoadApiErrorMessage } from '@/lib/apiResponse';
import { ROUTES } from '@/constants/routes';
import { DataTable } from '@/components/ui/DataTable';
import { JobPaymentForm } from '@/features/jobs/components/JobPaymentForm';

interface PaymentRow { paymentId: string; payDate: string; paymentType: string; charges: string; vat: string; grandTotal: string; }

const paymentColumns: import('@/types/ui.interfaces').ColumnDef<PaymentRow>[] = [
  {
    header: 'Payment Id',
    accessorKey: 'paymentId',
    cell: ({ row }) => (
      <span className="font-bold text-gray-900">{row.paymentId}</span>
    ),
  },
  {
    header: 'Pay Date',
    accessorKey: 'payDate',
  },
  {
    header: 'Payment Type',
    accessorKey: 'paymentType',
  },
  {
    header: 'Charges',
    accessorKey: 'charges',
  },
  {
    header: 'Vat',
    accessorKey: 'vat',
  },
  {
    header: 'Grant Total inc. vat',
    accessorKey: 'grandTotal',
  },
];

const JobDetailPage: React.FC = () => {
  const params = useParams();
  const id = params?.id as string;
  const router = useRouter();
  const navigate = (path: string) => router.push(path);

  const [job, setJob] = useState<JobDetailView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);


  // Customer + driver fields — prefilled from the job's linked customer on load.
  const [customerName, setCustomerName] = useState('');
  const [customerContact, setCustomerContact] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverContact, setDriverContact] = useState('');

  const [vehicleType, setVehicleType] = useState('');
  const [selectedChargeId, setSelectedChargeId] = useState('');
  const [chargesList, setChargesList] = useState<ApiCharge[]>([]);
  const [pricing, setPricing] = useState<JobPricing | null>(null);

  const loadCharges = async () => {
    try {
      const res = await masterService.charges.getAll({ limit: 100, page: 1 });
      setChargesList(res.data || []);
    } catch (err) {
      console.error('Failed to load charges from master:', err);
    }
  };

  useEffect(() => {
    void loadCharges();
  }, []);

  useEffect(() => {
    if (job) {
      setVehicleType(job.raw?.vehicleRecord?.vehicle_type || 'Sedan');
    }
  }, [job]);

  const displayCharges = chargesList;

  useEffect(() => {
    if (!selectedChargeId && displayCharges.length > 0) {
      setSelectedChargeId(displayCharges[0].id);
    }
  }, [selectedChargeId, displayCharges]);

  const selectedCharge = useMemo(() => {
    return displayCharges.find((c: ApiCharge) => c.id === selectedChargeId) || displayCharges[0];
  }, [selectedChargeId, displayCharges]);

  // Human label for a charge's category (legacy label, else weight/engine range).
  const chargeCategoryLabel = (c?: ApiCharge): string => {
    if (!c) return '—';
    if (c.category) return c.category;
    const cc = c.chargeCategory;
    return cc ? [cc.vehicle_weight, cc.engine_capacity].filter(Boolean).join(' – ') || '—' : '—';
  };

  // Invoice category — resolved from the charge configured for this job (matched
  // by the mapped charge_category_id, then vehicle type). Read-only.
  const vehicleCategoryLabel = useMemo(() => {
    const byCategory = pricing?.charge_category_id
      ? displayCharges.find((c: ApiCharge) => c.charge_category_id === pricing.charge_category_id)
      : undefined;
    const byType = displayCharges.find(
      (c: ApiCharge) => (c.vehicle_type || '').toLowerCase() === (vehicleType || '').toLowerCase(),
    );
    return chargeCategoryLabel(byCategory ?? byType ?? selectedCharge);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayCharges, vehicleType, selectedCharge, pricing]);

  // Real pricing from the backend (charges master). Falls back to the mock
  // selectedCharge for dummy/unloaded jobs.
  const chargeMissing = pricing?.charge_missing ?? false;
  const centerCharges = Number(pricing && !chargeMissing ? pricing.center_charges : (selectedCharge?.center_charges ?? 0));
  const ropCharges = Number(pricing && !chargeMissing ? pricing.rop_charges : (selectedCharge?.rop_charges ?? 0));
  const vatPercent = Number(pricing && !chargeMissing ? pricing.vat_percent : (selectedCharge?.vat_percent ?? 0));
  const grandTotal = Number(pricing && !chargeMissing ? pricing.grand_total : (selectedCharge?.grand_total ?? 0));

  const advanceAmount = pricing ? pricing.advance : 0;
  const nextPaymentId = pricing?.next_payment_id ?? 0;
  // Booking type comes from the linked appointment; jobs created directly via
  // intake have no appointment and are treated as walk-ins.
  const isWalkIn = /walk/i.test(job?.raw?.appointment?.booking_type ?? 'Walk-in');

  const payableAmount = pricing ? pricing.payable : Math.max(0, grandTotal - advanceAmount);

  const collectedAmount = payableAmount;

  const vatAmount = useMemo(() => {
    if (!vatPercent) return 0;
    return (collectedAmount * vatPercent) / (100 + vatPercent);
  }, [vatPercent, collectedAmount]);

  const totalCollectedAmount = collectedAmount;

  // Advance / Payment Info tables — real data (advance from the payment API,
  // payments list not fetched on this screen → empty until added).
  const advanceRows = useMemo<PaymentRow[]>(() => {
    if (!advanceAmount) return [];
    const advVat = (advanceAmount * vatPercent) / (100 + vatPercent);
    return [
      {
        paymentId: '—',
        payDate: '—',
        paymentType: '—',
        charges: (advanceAmount - advVat).toFixed(3),
        vat: advVat.toFixed(3),
        grandTotal: advanceAmount.toFixed(3),
      },
    ];
  }, [advanceAmount, vatPercent]);
  // Payment Info — preview of the payment that will be generated for this job.
  // Shows the next payment id and, for walk-ins, the charges to be collected.
  const paymentRows = useMemo<PaymentRow[]>(() => {
    if (chargeMissing || grandTotal <= 0) return [];
    const baseCharges = centerCharges + ropCharges;
    const vatVal = Math.max(0, grandTotal - baseCharges);
    return [
      {
        paymentId: nextPaymentId ? `#${nextPaymentId}` : '—',
        payDate: '—',
        paymentType: isWalkIn ? 'Walk-in' : '—',
        charges: baseCharges.toFixed(3),
        vat: vatVal.toFixed(3),
        grandTotal: grandTotal.toFixed(3),
      },
    ];
  }, [chargeMissing, grandTotal, centerCharges, ropCharges, nextPaymentId, isWalkIn]);

  // Created stage requires customer + driver details before advancing.
  const createdComplete =
    customerName.trim().length > 0 &&
    customerContact.trim().length > 0 &&
    driverName.trim().length > 0 &&
    driverContact.trim().length > 0;

  const loadJobDetail = async (jobId: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await jobService.getById(jobId);
      const mapped = toJobDetailView(data);
      setJob(mapped);

      // Prefill owner + driver fields — all stored on the customer.
      setDriverName(data.customer?.driver_name ?? '');
      setDriverContact(data.customer?.driver_phone_number ?? '');
      const custName = data.customer?.owner_name ?? '';
      const custPhone = data.customer?.owner_phone_number ?? '';
      setCustomerName(custName);
      setCustomerContact(custPhone);

      // Pricing is included inline on the job response (calculated from the
      // configured charges by vehicle type). Fall back to the pricing endpoint.
      if (data.pricing) {
        setPricing(data.pricing);
      } else {
        try {
          setPricing(await jobService.getPricing(jobId));
        } catch {
          setPricing(null);
        }
      }

      // Always default to Step 1 (Created) on detail page load
      setCurrentStep(1);
    } catch (err) {
      setError(getLoadApiErrorMessage(err, 'Failed to load job details'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      void loadJobDetail(id);
    }
  }, [id]);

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
        });
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Failed to save details'));
        return;
      }
    }
    setCurrentStep(2);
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

  // Submit & Print → submit to ROP (same-day) + complete the job.
  const handleSubmit = async (): Promise<void> => {
    if (!id || !job) return;
    try {
      if (!id.startsWith('dummy-')) {
        const updated = await jobService.submit(id);
        setJob(toJobDetailView(updated));
      }
      toast.success('Job submitted & completed');
      navigate(ROUTES.JOB_MANAGEMENT);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to submit job'));
    }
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
          onClick={() => navigate(ROUTES.JOB_MANAGEMENT)}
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
  const mulkiyaId = cust?.mulkiya_id || '—';
  const brandModel = [vr?.vehicle_make, vr?.vehicle_model].filter(Boolean).join(' ') || '—';

  return (
    <div className="flex flex-col gap-6 text-gray-900" style={{ marginLeft: '20px', marginRight: '20px', marginTop: '10px' }}>

      {/* Header Block */}
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-3.5">
          <button
            onClick={() => navigate(ROUTES.JOB_MANAGEMENT)}
            className="p-2.5 flex items-center justify-center rounded-xl bg-white border border-neutral-200 text-[#475467] hover:text-[#101828] hover:bg-neutral-50 active:bg-neutral-100 transition-all cursor-pointer shadow-[0_1px_2px_rgba(16,24,40,0.05)]"
            title="Back to Job Management"
          >
            <svg className="w-5 h-5 stroke-[2.2]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
            </svg>
          </button>
          <div>
            <h1 className="text-[26px] font-bold text-gray-900 tracking-tight leading-none">
              Job - {jobLabel}
            </h1>
            <p className="text-sm text-gray-500 mt-1.5 font-semibold">
              {`${job.vehicle} • ${job.center} • ${job.line}`}
            </p>
          </div>
        </div>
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
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-3 border-r border-[#D0D5DD] text-xs font-bold transition-all cursor-default whitespace-nowrap ${currentStep >= 1
              ? 'bg-[#ECFDF5] text-[#15803D] hover:bg-[#D1FAE5]'
              : 'bg-white text-[#344054] hover:bg-gray-50'
              }`}
          >
            <span className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px] flex-none ${currentStep >= 1 ? 'bg-[#15803D] text-white' : 'bg-[#475467] text-white'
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
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-3 border-r border-[#D0D5DD] text-xs font-bold transition-all cursor-default whitespace-nowrap ${currentStep >= 2
              ? 'bg-[#ECFDF5] text-[#15803D] hover:bg-[#D1FAE5]'
              : 'bg-white text-[#344054] hover:bg-gray-50'
              }`}
          >
            <span className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px] flex-none ${currentStep >= 2 ? 'bg-[#15803D] text-white' : 'bg-[#475467] text-white'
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
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-3 border-r border-[#D0D5DD] text-xs font-bold transition-all cursor-default whitespace-nowrap ${currentStep >= 3
              ? 'bg-[#ECFDF5] text-[#15803D] hover:bg-[#D1FAE5]'
              : 'bg-white text-[#344054] hover:bg-gray-50'
              }`}
          >
            <span className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px] flex-none ${currentStep >= 3 ? 'bg-[#15803D] text-white' : 'bg-[#475467] text-white'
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
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-3 text-xs font-bold transition-all cursor-default whitespace-nowrap ${currentStep >= 4
              ? 'bg-[#ECFDF5] text-[#15803D] hover:bg-[#D1FAE5]'
              : 'bg-white text-[#344054] hover:bg-gray-50'
              }`}
          >
            <span className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px] flex-none ${currentStep >= 4 ? 'bg-[#15803D] text-white' : 'bg-[#475467] text-white'
              }`}>
              4
            </span>
            <span>Test & Submit</span>
          </div>
        </div>

        {currentStep === 2 && (
          <div className="flex items-center gap-3">
            <button
              onClick={() => toast('Printing invoice...')}
              className="px-6 py-2 border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm"
            >
              Print
            </button>
            {payableAmount > 0 ? (
              <button
                onClick={() => setCurrentStep(3)}
                disabled={chargeMissing}
                className="px-6 py-2 bg-[#111827] text-white hover:bg-gray-800 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm animate-pulse-subtle disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Proceed to Payment
              </button>
            ) : (
              <button
                onClick={() => void handleStartTest()}
                disabled={chargeMissing}
                className="px-6 py-2 bg-[#111827] text-white hover:bg-gray-800 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Start Test
              </button>
            )}
          </div>
        )}

        {currentStep === 4 && (
          <div className="flex items-center gap-3">
            <button
              onClick={() => window.location.reload()}
              className="flex items-center gap-2 px-5 py-2.5 border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 rounded-lg text-sm font-semibold transition-colors shadow-sm cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h5M20 20v-5h-5M20.49 9A9 9 0 005.64 5.64L4 4m16.01 16.01A9 9 0 018.36 18.36L20 20" />
              </svg>
              Refresh now
            </button>
          </div>
        )}
      </div>

      {/* Form fields (Only visible in Step 1) — single row, compact widths.
          Values are prefilled from the customer; edits are saved back to it. */}
      {currentStep === 1 && (
        <div className="grid grid-cols-4 gap-3 mb-4">
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1.5">Customer / Owner Name</label>
            <input
              type="text"
              value={customerName}
              placeholder="Enter name"
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full bg-white border border-[#D0D5DD] rounded-lg px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-gray-400 font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1.5">Customer / Owner Phone Number</label>
            <input
              type="text"
              placeholder="Enter"
              value={customerContact}
              onChange={(e) => setCustomerContact(e.target.value)}
              className="w-full bg-white border border-[#D0D5DD] rounded-lg px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-gray-400 font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1.5">Driver Name</label>
            <input
              type="text"
              value={driverName}
              placeholder="Enter driver name"
              onChange={(e) => setDriverName(e.target.value)}
              className="w-full bg-white border border-[#D0D5DD] rounded-lg px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-gray-400 font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1.5">Driver Phone</label>
            <input
              type="text"
              placeholder="Enter"
              value={driverContact}
              onChange={(e) => setDriverContact(e.target.value)}
              className="w-full bg-white border border-[#D0D5DD] rounded-lg px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-gray-400 font-semibold"
            />
          </div>
        </div>
      )}

      {/* Detail Content List */}
      <div className="flex flex-col gap-5 w-full">
        {currentStep === 1 && (
          <>
            {/* Info cards — 2 per row on wide screens, stacked on small */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            {/* Card 1: Job Info */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3 border-b border-gray-100 bg-[#F9FAFB]">
                <h3 className="text-sm font-bold text-gray-900">Job Info</h3>
              </div>
              <div className="divide-y divide-gray-100">
                <div className="px-5 py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">Job ID</span>
                  <span className="text-gray-900 font-bold">{job.id}</span>
                </div>
                <div className="px-5 py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">Job Status</span>
                  <span className="text-gray-900 font-bold">{job.status}</span>
                </div>
                <div className="px-5 py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">Source</span>
                  <span className="text-gray-900 font-bold">{job.center}</span>
                </div>
                <div className="px-5 py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">Created</span>
                  <span className="text-gray-900 font-bold">{job.created}</span>
                </div>
              </div>
            </div>

            {/* Card 2: Vehicle Information */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3 border-b border-gray-100 bg-[#F9FAFB]">
                <h3 className="text-sm font-bold text-gray-900">Vehicle Information</h3>
              </div>
              <div className="divide-y divide-gray-100">
                <div className="px-5 py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">Plate Number</span>
                  <span className="text-gray-900 font-bold">{job.vehicle}</span>
                </div>
                <div className="px-5 py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">VIN / Chassis No</span>
                  <span className="text-gray-900 font-bold">{vin}</span>
                </div>
                <div className="px-5 py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">Type / Category</span>
                  <span className="text-gray-900 font-bold">{vehicleType || '—'}</span>
                </div>
                <div className="px-5 py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">Mulkiya Id</span>
                  <span className="text-gray-900 font-bold">{mulkiyaId}</span>
                </div>
                <div className="px-5 py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">Brand / Model</span>
                  <span className="text-gray-900 font-bold">{brandModel}</span>
                </div>
              </div>
            </div>

            {/* Card 3: Customer Info */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3 border-b border-gray-100 bg-[#F9FAFB]">
                <h3 className="text-sm font-bold text-gray-900">Customer Info</h3>
              </div>
              <div className="divide-y divide-gray-100">
                <div className="px-5 py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">Owner Name</span>
                  <span className="text-gray-900 font-bold">{customerName || '—'}</span>
                </div>
                <div className="px-5 py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">Owner Phone</span>
                  <span className="text-gray-900 font-bold">{customerContact || '—'}</span>
                </div>
                <div className="px-5 py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">Driver Name</span>
                  <span className="text-gray-900 font-bold">{driverName || '—'}</span>
                </div>
                <div className="px-5 py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">Driver Phone</span>
                  <span className="text-gray-900 font-bold">{driverContact || '—'}</span>
                </div>
              </div>
            </div>
            </div>

            {/* Advance Amount Info — always shown. Walk-ins have no online advance,
                so the table renders empty (advance comes from the online API only). */}
            <div className="flex flex-col gap-3">
              <h3 className="text-[15px] font-bold text-gray-900 text-left px-1">Advance Amount Info</h3>
              <DataTable
                data={advanceRows}
                columns={paymentColumns}
                showControls={false}
                showPagination={false}
              />
            </div>

            {/* Payment Info Table Card */}
            <div className="flex flex-col gap-3">
              <h3 className="text-[15px] font-bold text-gray-900 text-left px-1">Payment Info</h3>
              <DataTable
                data={paymentRows}
                columns={paymentColumns}
                showControls={false}
                showPagination={false}
              />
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
            onCancel={() => setCurrentStep(2)}
            onSuccess={() => void handleStartTest()}
          />
        )}

        {currentStep === 2 && (
          <>
            {/* Invoice Details Card */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 flex flex-col gap-4 text-left">
              <h3 className="text-[15px] font-bold text-gray-900">Invoice Details</h3>
              <div className="flex items-center gap-8 text-sm">
                <div className="flex-1 flex justify-between items-center">
                  <span className="text-gray-500 font-semibold">Invoice ID</span>
                  <span className="text-gray-900 font-bold">{invoiceId}</span>
                </div>
                <div className="text-gray-300">|</div>
                <div className="flex-1 flex justify-between items-center">
                  <span className="text-gray-500 font-semibold">Invoice Date</span>
                  <span className="text-gray-900 font-bold">{invoiceDate}</span>
                </div>
              </div>
            </div>

            {/* Customer Info Card */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden text-left">
              <div className="px-5 py-3 border-b border-gray-100 bg-white">
                <h3 className="text-[15px] font-bold text-gray-900">Customer Info</h3>
              </div>
              <div className="divide-y divide-gray-100">
                <div className="px-5 py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-semibold">Name</span>
                  <span className="text-gray-900 font-bold">{job.customer}</span>
                </div>
                <div className="px-5 py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-semibold">Phone</span>
                  <span className="text-gray-900 font-bold">{customerContact || '—'}</span>
                </div>
                <div className="px-5 py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-semibold">ID Number</span>
                  <span className="text-gray-900 font-bold">{customerId}</span>
                </div>
              </div>
            </div>

            {/* Vehicle Info Card */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 text-left flex flex-col gap-4">
              <h3 className="text-[15px] font-bold text-gray-900 border-b border-gray-100 pb-3 -mx-5 px-5">Vehicle Info</h3>
              <div className="divide-y divide-gray-100">
                <div className="py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-semibold">Plate Number</span>
                  <span className="text-gray-900 font-bold">{job.vehicle}</span>
                </div>
                <div className="py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-semibold">VIN</span>
                  <span className="text-gray-900 font-bold">{vin}</span>
                </div>
                <div className="py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-semibold">Mulkiya Id</span>
                  <span className="text-gray-900 font-bold">{mulkiyaId}</span>
                </div>
                <div className="py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-semibold">Brand / Model</span>
                  <span className="text-gray-900 font-bold">{brandModel}</span>
                </div>
                <div className="py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-semibold">Vehicle Type</span>
                  <span className="text-gray-900 font-bold">{vehicleType || '—'}</span>
                </div>
                <div className="py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-semibold">Vehicle Category</span>
                  <span className="text-gray-900 font-bold">{vehicleCategoryLabel}</span>
                </div>
              </div>
            </div>

            {/* Charges Breakdown Card */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 text-left flex flex-col gap-4">
              <h3 className="text-[15px] font-bold text-gray-900 border-b border-gray-100 pb-3 -mx-5 px-5">Charges Breakdown</h3>
              <div className="grid grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">Cetner Charges</label>
                  <div className="bg-[#F8F9FC] border border-gray-100 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 font-bold">
                    {centerCharges.toFixed(3)} OMR
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">ROP Charges</label>
                  <div className="bg-[#F8F9FC] border border-gray-100 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 font-bold">
                    {ropCharges.toFixed(3)} OMR
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">VAT%</label>
                  <div className="bg-[#F8F9FC] border border-gray-100 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 font-bold">
                    {vatPercent}%
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">Grand Total INC VAT(A)</label>
                  <div className="bg-[#F8F9FC] border border-gray-100 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 font-bold">
                    {grandTotal.toFixed(3)} OMR
                  </div>
                </div>
              </div>
            </div>

            {/* Calculation Matrix Card */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 text-left flex flex-col gap-4">
              <div className="grid grid-cols-5 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">Advanced Amount inc tax(B)</label>
                  <div className="bg-[#F8F9FC] border border-gray-100 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 font-bold">
                    {advanceAmount.toFixed(3)} OMR
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">Customer Payable Amount(A-B)</label>
                  <div className="bg-[#F8F9FC] border border-gray-100 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 font-bold">
                    {payableAmount.toFixed(3)}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">Collected Amount</label>
                  <div className="bg-[#F8F9FC] border border-gray-100 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 font-bold">
                    {collectedAmount.toFixed(3)}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">VAT Amount</label>
                  <div className="bg-[#F8F9FC] border border-gray-100 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 font-bold">
                    {vatAmount.toFixed(3)}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">Total Collected Amount</label>
                  <div className="bg-[#F8F9FC] border border-gray-100 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 font-bold">
                    {totalCollectedAmount.toFixed(3)} OMR
                  </div>
                </div>
              </div>
            </div>

            {chargeMissing && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
                No charge is configured in the Charges master for this vehicle type / category.
                Add the charge before proceeding — the payable amount is shown as 0.
              </div>
            )}
          </>
        )}

        {currentStep === 4 && (
          <>
            {/* In File / Out File Card */}
            <div className="grid grid-cols-2 gap-5 w-full">
              {/* In File */}
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 flex flex-col gap-3">
                <h3 className="text-sm font-bold text-gray-900 text-left">In File</h3>
                <div className="flex items-center gap-3 border border-[#E4E7EC] rounded-xl p-3.5 bg-white">
                  <div className="w-9 h-9 rounded-lg bg-gray-50 flex items-center justify-center border border-gray-100 flex-none">
                    <svg className="w-4.5 h-4.5 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0 text-left">
                    <p className="text-sm font-bold text-gray-900 truncate">{job.raw.infile_name || `IN_JOB-${job.displayId.replace('#', '')}`}</p>
                    <p className="text-xs text-[#667085] mt-0.5 font-semibold">{job.raw.infile_name ? 'Generated' : 'Pending'}</p>
                  </div>
                  <button className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer flex-none">
                    <svg className="w-5 h-5 text-gray-400" fill="currentColor" viewBox="0 0 24 24">
                      <circle cx="12" cy="5" r="1.5" />
                      <circle cx="12" cy="12" r="1.5" />
                      <circle cx="12" cy="19" r="1.5" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Out File */}
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 flex flex-col gap-3">
                <h3 className="text-sm font-bold text-gray-900 text-left">Out File</h3>
                <div className="flex items-center gap-3 border border-[#E4E7EC] rounded-xl p-3.5 bg-white">
                  <div className="w-9 h-9 rounded-lg bg-gray-50 flex items-center justify-center border border-gray-100 flex-none">
                    <svg className="w-4.5 h-4.5 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0 text-left">
                    <p className="text-sm font-bold text-gray-900 truncate">{job.raw.outfile_name || `OUT_JOB-${job.displayId.replace('#', '')}`}</p>
                    <p className="text-xs text-[#667085] mt-0.5 font-semibold">{job.raw.outfile_name ? 'Received' : 'Awaiting result'}</p>
                  </div>
                  <button className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer flex-none">
                    <svg className="w-5 h-5 text-gray-400" fill="currentColor" viewBox="0 0 24 24">
                      <circle cx="12" cy="5" r="1.5" />
                      <circle cx="12" cy="12" r="1.5" />
                      <circle cx="12" cy="19" r="1.5" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>

            {/* System Test Card */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 w-full flex flex-col gap-4 text-left">
              <h3 className="text-sm font-bold text-gray-900">System Test</h3>
              {job.raw.test_results ? (
                <div className="grid grid-cols-3 gap-4">
                  {Object.entries(
                    ((job.raw.test_results as Record<string, Record<string, string>>)?.FlatResults) ?? {},
                  )
                    .filter(([k]) => /genResult$|TestResult$/i.test(k))
                    .map(([k, v]) => {
                      const pass = String(v).toLowerCase().includes('pass');
                      const label = k.replace(/_?(genResult|TestResult)$/i, '');
                      return (
                        <div
                          key={k}
                          className={`rounded-xl p-4 flex items-center gap-3 border ${pass ? 'bg-[#f2fbf4] border-[#DCFCE7]' : 'bg-[#FEF2F2] border-[#FEE2E2]'}`}
                        >
                          <div
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-white flex-none ${pass ? 'bg-[#16A34A]' : 'bg-[#DC2626]'}`}
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="3.5" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d={pass ? 'M5 13l4 4L19 7' : 'M6 18L18 6M6 6l12 12'} />
                            </svg>
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-gray-500">{label}</p>
                            <p className={`text-sm font-bold ${pass ? 'text-green-700' : 'text-red-700'}`}>{String(v)}</p>
                          </div>
                        </div>
                      );
                    })}
                </div>
              ) : (
              <div className="grid grid-cols-3 gap-4">
                {/* Brake System */}
                <div className="bg-[#f2fbf4] border border-[#DCFCE7] rounded-xl p-4 flex items-center gap-3">
                  <img src={typeof tickImg === 'string' ? tickImg : tickImg.src} alt="Tick" className="w-4.75 h-4.75 flex-none" />
                  <div>
                    <p className="text-xs font-semibold text-gray-500">Brake System</p>
                    <p className="text-sm font-bold text-gray-900">Safety</p>
                  </div>
                </div>
                {/* Headlights */}
                <div className="bg-[#f2fbf4] border border-[#DCFCE7] rounded-xl p-4 flex items-center gap-3">
                  <img src={typeof tickImg === 'string' ? tickImg : tickImg.src} alt="Tick" className="w-4.75 h-4.75 flex-none" />
                  <div>
                    <p className="text-xs font-semibold text-gray-500">Headlights</p>
                    <p className="text-sm font-bold text-gray-900">Lights</p>
                  </div>
                </div>
                {/* Suspension */}
                <div className="bg-[#f2fbf4] border border-[#DCFCE7] rounded-xl p-4 flex items-center gap-3">
                  <img src={typeof tickImg === 'string' ? tickImg : tickImg.src} alt="Tick" className="w-4.75 h-4.75 flex-none" />
                  <div>
                    <p className="text-xs font-semibold text-gray-500">Suspension</p>
                    <p className="text-sm font-bold text-gray-900">Mechanical</p>
                  </div>
                </div>
                {/* Emissions */}
                <div className="bg-[#FEF2F2] border border-[#FEE2E2] rounded-xl p-4 flex items-center gap-3">
                  <div className="w-6 h-6 rounded-full bg-[#DC2626] flex items-center justify-center text-white flex-none">
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="3.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-500">Emissions</p>
                    <p className="text-sm font-bold text-gray-900">Environment</p>
                  </div>
                </div>
                {/* Tyres & Wheels */}
                <div className="bg-[#FEF2F2] border border-[#FEE2E2] rounded-xl p-4 flex items-center gap-3">
                  <div className="w-6 h-6 rounded-full bg-[#DC2626] flex items-center justify-center text-white flex-none">
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="3.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-500">Tyres & Wheels</p>
                    <p className="text-sm font-bold text-gray-900">Safety</p>
                  </div>
                </div>
                {/* Steering */}
                <div className="bg-[#FEF2F2] border border-[#FEE2E2] rounded-xl p-4 flex items-center gap-3">
                  <div className="w-6 h-6 rounded-full bg-[#DC2626] flex items-center justify-center text-white flex-none">
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="3.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-500">Steering</p>
                    <p className="text-sm font-bold text-gray-900">Mechanical</p>
                  </div>
                </div>
              </div>
              )}
            </div>

            {/* In File (Image Gallery) Card */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 w-full flex flex-col gap-4 text-left">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-bold text-gray-900">Images</h3>
                <button
                  type="button"
                  onClick={() => toast('Camera activated to capture image...')}
                  className="px-4 py-2.5 border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm"
                >
                  Capture Image
                </button>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="aspect-video rounded-lg overflow-hidden border border-gray-200 bg-gray-50">
                  <img src="/images/vehicle_damage.png" alt="Vehicle Damage" className="w-full h-full object-cover" />
                </div>
                <div className="aspect-video rounded-lg border border-gray-200 bg-[#EFEFEF]"></div>
                <div className="aspect-video rounded-lg border border-gray-200 bg-[#EFEFEF]"></div>
              </div>
            </div>

            {/* Visual Test Card */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 w-full flex flex-col gap-4 text-left">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-bold text-gray-900">Visual Test</h3>
                <button
                  type="button"
                  onClick={() => toast('Updating test details...')}
                  className="px-4 py-2.5 border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm"
                >
                  Update Test
                </button>
              </div>
              <div className="grid grid-cols-3 gap-4">
                {/* Brake System */}
                <div className="bg-[#f2fbf4] border border-[#DCFCE7] rounded-xl p-4 flex items-center gap-3">
                  <img src={typeof tickImg === 'string' ? tickImg : tickImg.src} alt="Tick" className="w-4.75 h-4.75 flex-none" />
                  <div>
                    <p className="text-xs font-semibold text-gray-500">Brake System</p>
                    <p className="text-sm font-bold text-gray-900">Safety</p>
                  </div>
                </div>
                {/* Headlights */}
                <div className="bg-[#f2fbf4] border border-[#DCFCE7] rounded-xl p-4 flex items-center gap-3">
                  <img src={typeof tickImg === 'string' ? tickImg : tickImg.src} alt="Tick" className="w-4.75 h-4.75 flex-none" />
                  <div>
                    <p className="text-xs font-semibold text-gray-500">Headlights</p>
                    <p className="text-sm font-bold text-gray-900">Lights</p>
                  </div>
                </div>
                {/* Suspension */}
                <div className="bg-[#f2fbf4] border border-[#DCFCE7] rounded-xl p-4 flex items-center gap-3">
                  <img src={typeof tickImg === 'string' ? tickImg : tickImg.src} alt="Tick" className="w-4.75 h-4.75 flex-none" />
                  <div>
                    <p className="text-xs font-semibold text-gray-500">Suspension</p>
                    <p className="text-sm font-bold text-gray-900">Mechanical</p>
                  </div>
                </div>
                {/* Emissions */}
                <div className="bg-white border border-gray-200 rounded-xl p-4 flex items-center gap-3 shadow-sm">
                  <div className="w-5 h-5 rounded-full border-2 border-gray-300 flex-none bg-white"></div>
                  <div>
                    <p className="text-xs font-semibold text-gray-500">Emissions</p>
                    <p className="text-sm font-bold text-gray-900">Environment</p>
                  </div>
                </div>
                {/* Tyres & Wheels */}
                <div className="bg-white border border-gray-200 rounded-xl p-4 flex items-center gap-3 shadow-sm">
                  <div className="w-5 h-5 rounded-full border-2 border-gray-300 flex-none bg-white"></div>
                  <div>
                    <p className="text-xs font-semibold text-gray-500">Tyres & Wheels</p>
                    <p className="text-sm font-bold text-gray-900">Safety</p>
                  </div>
                </div>
                {/* Steering */}
                <div className="bg-white border border-gray-200 rounded-xl p-4 flex items-center gap-3 shadow-sm">
                  <div className="w-5 h-5 rounded-full border-2 border-gray-300 flex-none bg-white"></div>
                  <div>
                    <p className="text-xs font-semibold text-gray-500">Steering</p>
                    <p className="text-sm font-bold text-gray-900">Mechanical</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons Bar */}
            <div className="bg-[#F9FAFB] border border-gray-200 rounded-xl p-4 flex justify-end gap-3 w-full">
              <button
                onClick={() => setCurrentStep(3)}
                className="px-6 py-2.5 border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm"
              >
                Cancel
              </button>
              <button
                onClick={() => void handleSubmit()}
                className="px-6 py-2.5 bg-[#111827] text-white hover:bg-gray-800 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm"
              >
                Submit & Print
              </button>
              <button
                onClick={() => void handleRedo()}
                className="px-6 py-2.5 bg-[#1F2937] text-white hover:bg-gray-800 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm"
              >
                Redo Test
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default JobDetailPage;
