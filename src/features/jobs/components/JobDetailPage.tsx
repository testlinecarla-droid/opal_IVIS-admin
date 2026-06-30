"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import tickImg from '@/assets/icons/tick_img.svg';
import { jobService } from '@/features/jobs/api/jobs.api';
import { masterService } from '@/features/masters/api/masters.api';
import type { ApiCharge } from '@/types/charge.interface';
import type { JobPricing } from '@/types/job.interface';
import { toJobDetailView } from '../mappers';
import type { JobDetailView } from '../types';
import { getApiErrorMessage, getLoadApiErrorMessage } from '@/lib/apiResponse';
import { ROUTES } from '@/constants/routes';
import { DataTable } from '@/components/ui/DataTable';
import { JobPaymentForm } from '@/features/jobs/components/JobPaymentForm';
import { ChevronDown, Plus } from 'lucide-react';
import { RequiredStar } from '@/components/ui/SideDrawer';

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


  // Customer picker — populated from the job's linked customer on load.
  const [customers, setCustomers] = useState<{ name: string; contact: string; id: string }[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);
  const [customerContact, setCustomerContact] = useState('');
  const [driverName, setDriverName] = useState('');
  const [isDriverDropdownOpen, setIsDriverDropdownOpen] = useState(false);
  const [driverContact, setDriverContact] = useState('');

  // Modal State for new customer creation
  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerContact, setNewCustomerContact] = useState('');
  const [newCustomerId, setNewCustomerId] = useState('');

  const handleAddCustomerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomerName.trim()) {
      toast.error('Customer name is required');
      return;
    }
    const newCust = {
      name: newCustomerName.trim(),
      contact: newCustomerContact.trim(),
      id: newCustomerId.trim(),
    };
    
    setCustomers((prev) => [...prev, newCust]);
    setCustomerName(newCust.name);
    setCustomerContact(newCust.contact);
    setShowAddCustomerModal(false);
    toast.success('Customer added successfully');
  };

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

  // Real pricing from the backend (charges master). Falls back to the mock
  // selectedCharge for dummy/unloaded jobs.
  const chargeMissing = pricing?.charge_missing ?? false;
  const centerCharges = Number(pricing && !chargeMissing ? pricing.center_charges : (selectedCharge?.center_charges ?? 0));
  const ropCharges = Number(pricing && !chargeMissing ? pricing.rop_charges : (selectedCharge?.rop_charges ?? 0));
  const vatPercent = Number(pricing && !chargeMissing ? pricing.vat_percent : (selectedCharge?.vat_percent ?? 0));
  const grandTotal = Number(pricing && !chargeMissing ? pricing.grand_total : (selectedCharge?.grand_total ?? 0));

  const advanceAmount = pricing ? pricing.advance : 0;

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
  const paymentRows: PaymentRow[] = [];

  const loadJobDetail = async (jobId: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await jobService.getById(jobId);
      const mapped = toJobDetailView(data);
      setJob(mapped);

      // Prefill driver + customer fields from the job (Created stage).
      setDriverName(data.driver_name ?? '');
      setDriverContact(data.driver_phone ?? '');
      const custName = data.customer?.customer_name ?? data.customer?.name ?? '';
      setCustomerName(custName);
      setCustomerContact(data.customer?.phone ?? '');
      setCustomers(
        data.customer
          ? [{ name: custName, contact: data.customer.phone ?? '', id: data.customer.id_number ?? '' }]
          : [],
      );

      // Resolve invoice pricing from the charges master.
      try {
        setPricing(await jobService.getPricing(jobId));
      } catch {
        setPricing(null);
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

  // Created stage → save driver details, then advance to Invoice Details.
  const handleCreatedNext = async (): Promise<void> => {
    if (id && job && !id.startsWith('dummy-')) {
      try {
        await jobService.update(id, {
          driver_name: driverName.trim() || undefined,
          driver_phone: driverContact.trim() || undefined,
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
  const customerPhone = job.raw.customer?.phone || '+968 91000000';
  const customerId = job.raw.customer?.id_number || 'ID20000000';
  const vin = job.raw.vehicleRecord?.chassis_no || 'JT2BF22K0W0123456';
  const mulkiyaId = '00093 0394';
  const brandModel = job.raw.vehicleRecord?.make && job.raw.vehicleRecord?.model
    ? `${job.raw.vehicleRecord.make} ${job.raw.vehicleRecord.model}`
    : 'Toyota Corolla';

  return (
    <div className="flex flex-col gap-6 text-gray-900" style={{ marginLeft: '20px', marginRight: '20px', marginTop: '10px' }}>

      {/* Breadcrumb Navigation */}
      <div className="flex items-center gap-2.5 text-sm font-medium text-gray-500">
        <button
          onClick={() => navigate(ROUTES.JOB_MANAGEMENT)}
          className="hover:text-gray-900 transition-colors bg-transparent border-none cursor-pointer p-0 font-medium text-sm"
        >
          Job Management
        </button>
        <span>&gt;</span>
        <div className="flex items-center gap-1.5 text-gray-900 cursor-pointer">
          <span>{jobLabel}</span>
          <svg className="w-3.5 h-3.5 text-gray-600" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </div>

      {/* Header Block */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-[26px] font-bold text-gray-900 tracking-tight leading-none">
            Job - {jobLabel}
          </h1>
          <p className="text-sm text-gray-500 mt-1.5 font-semibold">
            {`${job.vehicle} • ${job.center} • ${job.line}`}
          </p>
        </div>
        {currentStep === 1 && (
          <button
            onClick={() => void handleCreatedNext()}
            className="bg-[#111827] text-white w-40 py-2.5 rounded-lg text-sm font-semibold hover:bg-gray-800 transition-colors shadow-sm cursor-pointer text-center"
          >
            Next
          </button>
        )}

      </div>

      {/* Stepper progress indicator with Actions on the right */}
      <div className="flex items-center justify-between gap-4 w-full">
        <div className="max-w-150 flex-1 flex rounded-lg border border-[#D0D5DD] overflow-hidden bg-white select-none">
          {/* Step 1: Created */}
          <div
            onClick={() => setCurrentStep(1)}
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-3 border-r border-[#D0D5DD] text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${currentStep >= 1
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
            onClick={() => setCurrentStep(2)}
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-3 border-r border-[#D0D5DD] text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${currentStep >= 2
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

          {/* Step 3: Payment — shown only when there is a balance to collect */}
          {payableAmount > 0 && (
          <div
            onClick={() => setCurrentStep(3)}
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-3 border-r border-[#D0D5DD] text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${currentStep >= 3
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
          )}

          {/* Step 4: Test & Submit */}
          <div
            onClick={() => setCurrentStep(4)}
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-3 text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${currentStep >= 4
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

      {/* Form fields (Only visible in Step 1) */}
      {currentStep === 1 && (
        <div className="grid grid-cols-2 gap-4 max-w-250 mb-4">
          <div className="relative">
            <label className="block text-xs font-bold text-gray-600 mb-1.5">Customer Name</label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1 flex items-center">
                <input
                  type="text"
                  value={customerName}
                  placeholder="Select or enter customer name"
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    setIsCustomerDropdownOpen(true);
                  }}
                  onFocus={() => setIsCustomerDropdownOpen(true)}
                  className="w-full bg-white border border-[#D0D5DD] rounded-lg pl-3.5 pr-10 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-gray-400 font-semibold"
                />
                <ChevronDown 
                  onClick={() => setIsCustomerDropdownOpen(!isCustomerDropdownOpen)}
                  className={`absolute right-3 w-4 h-4 text-gray-500 transition-transform duration-200 cursor-pointer ${isCustomerDropdownOpen ? 'rotate-180' : ''}`} 
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setNewCustomerName('');
                  setNewCustomerContact('');
                  setNewCustomerId('');
                  setShowAddCustomerModal(true);
                }}
                className="flex items-center justify-center p-3 bg-[#111827] text-white hover:bg-gray-800 rounded-lg transition-colors cursor-pointer shrink-0 shadow-sm"
                title="Add Customer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            
            {isCustomerDropdownOpen && (
              <>
                <div 
                  className="fixed inset-0 z-10" 
                  onClick={() => setIsCustomerDropdownOpen(false)}
                ></div>
                <div className="absolute z-20 w-full mt-1.5 bg-white border border-gray-200 rounded-xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.1)] py-1.5 overflow-hidden transform origin-top animate-in fade-in slide-in-from-top-2 duration-200 max-h-60 overflow-y-auto">
                  {customers
                    .filter((c) => (c.name ?? '').toLowerCase().includes((customerName ?? '').toLowerCase()))
                    .map((c) => (
                      <div
                        key={c.name}
                        onClick={() => {
                          setCustomerName(c.name);
                          setCustomerContact(c.contact);
                          setIsCustomerDropdownOpen(false);
                        }}
                        className="px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-100 cursor-pointer transition-colors flex items-center justify-between"
                      >
                        <span className="text-gray-700">{c.name}</span>
                        {customerName === c.name && (
                          <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </div>
                    ))}
                </div>
              </>
            )}
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1.5">Customer Contact No</label>
            <input
              type="text"
              placeholder="Enter"
              value={customerContact}
              onChange={(e) => setCustomerContact(e.target.value)}
              className="w-full bg-white border border-[#D0D5DD] rounded-lg px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-gray-400 font-semibold"
            />
          </div>
          <div className="relative">
            <label className="block text-xs font-bold text-gray-600 mb-1.5">Driver Name</label>
            <div className="relative flex items-center">
              <input
                type="text"
                value={driverName}
                placeholder="Select or enter driver name"
                onChange={(e) => {
                  setDriverName(e.target.value);
                  setIsDriverDropdownOpen(true);
                }}
                onFocus={() => setIsDriverDropdownOpen(true)}
                className="w-full bg-white border border-[#D0D5DD] rounded-lg pl-3.5 pr-10 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-gray-400 font-semibold"
              />
              <ChevronDown 
                onClick={() => setIsDriverDropdownOpen(!isDriverDropdownOpen)}
                className={`absolute right-3 w-4 h-4 text-gray-500 transition-transform duration-200 cursor-pointer ${isDriverDropdownOpen ? 'rotate-180' : ''}`} 
              />
            </div>
            
            {isDriverDropdownOpen && (
              <>
                <div 
                  className="fixed inset-0 z-10" 
                  onClick={() => setIsDriverDropdownOpen(false)}
                ></div>
                <div className="absolute z-20 w-full mt-1.5 bg-white border border-gray-200 rounded-xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.1)] py-1.5 overflow-hidden transform origin-top animate-in fade-in slide-in-from-top-2 duration-200">
                  {['John', 'Smith']
                    .filter((option) => option.toLowerCase().includes(driverName.toLowerCase()))
                    .map((option) => (
                      <div
                        key={option}
                        onClick={() => {
                          setDriverName(option);
                          setIsDriverDropdownOpen(false);
                        }}
                        className="px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-100 cursor-pointer transition-colors flex items-center justify-between"
                      >
                        {option}
                        {driverName === option && (
                          <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </div>
                    ))}
                </div>
              </>
            )}
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1.5">Driver Contact No</label>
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
                  <span className="text-gray-500 font-medium">VIN</span>
                  <span className="text-gray-900 font-bold">JT2BF22K0W0123456</span>
                </div>
                <div className="px-5 py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">Type / Category</span>
                  <span className="text-gray-900 font-bold">Sedan</span>
                </div>
                <div className="px-5 py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">Mulkiya Id</span>
                  <span className="text-gray-900 font-bold">Toyota Corolla</span>
                </div>
                <div className="px-5 py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">Brand / Model</span>
                  <span className="text-gray-900 font-bold">Toyota Corolla</span>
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
                  <span className="text-gray-500 font-medium">Name</span>
                  <span className="text-gray-900 font-bold">{job.customer}</span>
                </div>
                <div className="px-5 py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">Phone</span>
                  <span className="text-gray-900 font-bold">+986 91000000</span>
                </div>
                <div className="px-5 py-3 flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">ID Number</span>
                  <span className="text-gray-900 font-bold">ID20000000</span>
                </div>
              </div>
            </div>

            {/* Advance Amount Info Table Card */}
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
            vehicleCategory={selectedCharge?.category || ''}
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
                  <span className="text-gray-900 font-bold">{customerPhone}</span>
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
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-bold text-gray-500 mb-1.5">Vehicle Type (fetch job) <RequiredStar /></label>
                  <input
                    type="text"
                    placeholder="Enter"
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value)}
                    className="w-full bg-white border border-[#D0D5DD] rounded-lg px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-gray-400 font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 mb-1.5">Vehicle Category / Invoice Category (fetch from master) <RequiredStar /></label>
                  <select
                    value={selectedChargeId}
                    onChange={(e) => setSelectedChargeId(e.target.value)}
                    className="w-full bg-white border border-[#D0D5DD] rounded-lg px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-gray-400 font-semibold cursor-pointer"
                  >
                    {displayCharges.map((c: ApiCharge) => (
                      <option key={c.id} value={c.id}>
                        {c.category}
                      </option>
                    ))}
                  </select>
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

            {/* Bottom Actions Bar */}
            <div className="flex justify-end gap-3 w-full mt-2">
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
                  className="px-6 py-2 bg-[#111827] text-white hover:bg-gray-800 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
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

      {/* Add Customer Modal */}
      {showAddCustomerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm transition-all duration-300">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-gray-100 transform transition-transform duration-300 scale-100">
            <div className="flex justify-between items-center border-b border-gray-100 pb-4 mb-4">
              <h2 className="text-lg font-bold text-gray-900">Add New Customer</h2>
              <button 
                type="button"
                onClick={() => setShowAddCustomerModal(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-full hover:bg-gray-100 cursor-pointer"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <form onSubmit={handleAddCustomerSubmit} className="space-y-4 text-left">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Customer Name <RequiredStar />
                </label>
                <input
                  type="text"
                  required
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  placeholder="Enter customer name"
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:border-gray-400 font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Contact Number
                </label>
                <input
                  type="text"
                  value={newCustomerContact}
                  onChange={(e) => setNewCustomerContact(e.target.value)}
                  placeholder="e.g. +968 91000000"
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:border-gray-400 font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  ID Number
                </label>
                <input
                  type="text"
                  value={newCustomerId}
                  onChange={(e) => setNewCustomerId(e.target.value)}
                  placeholder="e.g. ID20000000"
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:border-gray-400 font-semibold"
                />
              </div>
              
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddCustomerModal(false)}
                  className="px-4 py-2 border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 rounded-lg text-sm font-semibold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#111827] text-white hover:bg-gray-800 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-sm"
                >
                  Add Customer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default JobDetailPage;
