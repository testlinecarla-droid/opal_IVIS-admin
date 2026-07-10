import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import type { JobDetailView } from '../types';
import type { ApiPaymentType } from '@/types/payment-type.interface';
import { masterService } from '@/features/masters/api/masters.api';
import { paymentTransactionService } from '@/features/payments/api/payments.api';
import { getApiErrorMessage } from '@/lib/apiResponse';

interface JobPaymentFormProps {
  job: JobDetailView;
  invoiceId: string;
  vehicleType: string;
  vehicleCategory: string;
  amount: string;
  onCancel: () => void;
  onSuccess: () => void;
}

export const JobPaymentForm: React.FC<JobPaymentFormProps> = ({
  job,
  invoiceId,
  vehicleType,
  vehicleCategory,
  amount,
  onCancel,
  onSuccess,
}) => {
  const [payType, setPayType] = useState<'Paid' | 'FOC'>('Paid');
  const [payMode, setPayMode] = useState<'Cash' | 'UPI' | 'Card'>('Cash');
  const [paymentTypes, setPaymentTypes] = useState<ApiPaymentType[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const res = await masterService.paymentTypes.getAll({ limit: 100 });
        setPaymentTypes(res.data.filter((t) => t.status === 'Active'));
      } catch {
        setPaymentTypes([]);
      }
    })();
  }, []);

  const handleConfirm = async () => {
    const raw = job.raw;
    if (!raw?.customer_id || !raw?.vehicle_record_id) {
      toast.error('Job is missing customer or vehicle details');
      return;
    }
    // Map the selected mode to a payment_types master id (by code/name).
    const mode = paymentTypes.find(
      (t) =>
        t.code?.toLowerCase() === payMode.toLowerCase() ||
        t.name?.toLowerCase() === payMode.toLowerCase(),
    );
    const grandTotal = payType === 'FOC' ? 0 : parseFloat(amount) || 0;

    setSubmitting(true);
    try {
      await paymentTransactionService.create({
        job_id: raw.id,
        customer_id: raw.customer_id,
        vehicle_record_id: raw.vehicle_record_id,
        payment_type_id: mode?.id,
        grand_total: grandTotal,
        auto_create_job: false,
      });
      toast.success('Payment confirmed successfully!');
      onSuccess();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to confirm payment'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full items-start">
      
      {/* Left Column: Payment Options (7 cols) */}
      <div className="col-span-1 lg:col-span-7 bg-white rounded-xl border border-gray-200 shadow-sm p-6 flex flex-col gap-6 text-left">
        <div>
          <h3 className="text-base font-semibold text-gray-900">Select Payment Method</h3>
          <p className="text-xs text-gray-500 mt-1">Choose how you would like to settle the invoice amount.</p>
        </div>

        {/* Payment Type */}
        <div className="flex flex-col gap-3">
          <span className="block text-xs font-semibold text-gray-750">Payment Type</span>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setPayType('Paid')}
              className={`flex items-center gap-3 px-4 py-3.5 rounded-xl border transition-all cursor-pointer ${
                payType === 'Paid'
                  ? 'border-gray-950 bg-gray-50/50 text-gray-900 font-semibold shadow-sm'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50/50'
              }`}
            >
              <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${payType === 'Paid' ? 'border-gray-950' : 'border-gray-300'}`}>
                {payType === 'Paid' && <div className="w-2 h-2 rounded-full bg-gray-950" />}
              </div>
              <div className="text-left">
                <p className="text-sm font-semibold text-gray-900">Standard Payment</p>
                <p className="text-[11px] text-gray-400 mt-0.5">Settle with Cash, UPI, or Card</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setPayType('FOC')}
              className={`flex items-center gap-3 px-4 py-3.5 rounded-xl border transition-all cursor-pointer ${
                payType === 'FOC'
                  ? 'border-gray-950 bg-gray-50/50 text-gray-900 font-semibold shadow-sm'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50/50'
              }`}
            >
              <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${payType === 'FOC' ? 'border-gray-950' : 'border-gray-300'}`}>
                {payType === 'FOC' && <div className="w-2 h-2 rounded-full bg-gray-950" />}
              </div>
              <div className="text-left">
                <p className="text-sm font-semibold text-gray-900">Free of Charge (FOC)</p>
                <p className="text-[11px] text-gray-400 mt-0.5">Waive payment for this job</p>
              </div>
            </button>
          </div>
        </div>

        {/* Payment Mode Selection (Only visible if payType is 'Paid') */}
        {payType === 'Paid' && (
          <div className="flex flex-col gap-3 pt-4 border-t border-gray-100">
            <span className="block text-xs font-semibold text-gray-755">Payment Mode</span>
            <div className="grid grid-cols-3 gap-3">
              {/* Cash */}
              <button
                type="button"
                onClick={() => setPayMode('Cash')}
                className={`flex flex-col items-center justify-center gap-2 py-4 rounded-xl border transition-all cursor-pointer ${
                  payMode === 'Cash'
                    ? 'border-gray-950 bg-gray-50/50 text-gray-900 font-semibold shadow-sm'
                    : 'border-gray-200 bg-white text-gray-500 hover:bg-gray-50/50'
                }`}
              >
                <svg className="w-6 h-6 stroke-[1.8]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <rect x="2" y="6" width="20" height="12" rx="2" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
                <span className="text-[13px]">Cash</span>
              </button>

              {/* UPI */}
              <button
                type="button"
                onClick={() => setPayMode('UPI')}
                className={`flex flex-col items-center justify-center gap-2 py-4 rounded-xl border transition-all cursor-pointer ${
                  payMode === 'UPI'
                    ? 'border-gray-950 bg-gray-50/50 text-gray-900 font-semibold shadow-sm'
                    : 'border-gray-200 bg-white text-gray-500 hover:bg-gray-50/50'
                }`}
              >
                <svg className="w-6 h-6 stroke-[1.8]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
                <span className="text-[13px]">UPI / QR</span>
              </button>

              {/* Card */}
              <button
                type="button"
                onClick={() => setPayMode('Card')}
                className={`flex flex-col items-center justify-center gap-2 py-4 rounded-xl border transition-all cursor-pointer ${
                  payMode === 'Card'
                    ? 'border-gray-950 bg-gray-50/50 text-gray-900 font-semibold shadow-sm'
                    : 'border-gray-200 bg-white text-gray-500 hover:bg-gray-50/50'
                }`}
              >
                <svg className="w-6 h-6 stroke-[1.8]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="M3 10h18" />
                </svg>
                <span className="text-[13px]">Card</span>
              </button>
            </div>
            
            {/* Context details for UPI or Card */}
            {payMode === 'UPI' && (
              <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl p-4 mt-2 text-xs text-[#1E40AF] font-medium leading-relaxed">
                Please present the UPI/QR code to the customer. Scan to complete the transaction.
              </div>
            )}
            {payMode === 'Card' && (
              <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl p-4 mt-2 text-xs text-[#1E40AF] font-medium leading-relaxed">
                Initiating card terminal sync. Swipe or tap the customer's card to complete the purchase.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right Column: Order Summary (5 cols) */}
      <div className="col-span-1 lg:col-span-5 bg-gray-50/70 border border-gray-250 rounded-xl p-6 flex flex-col gap-6 text-left shadow-sm">
        <div>
          <h3 className="text-base font-semibold text-gray-950">Order Summary</h3>
          <p className="text-xs text-gray-500 mt-1">Review transaction details before confirming.</p>
        </div>

        {/* Detail rows */}
        <div className="flex flex-col gap-3.5">
          <div className="flex justify-between items-center text-sm">
            <span className="text-gray-500">Job ID</span>
            <span className="font-semibold text-gray-950">{job.displayId || '—'}</span>
          </div>
          <div className="flex justify-between items-center text-sm">
            <span className="text-gray-500">Invoice ID</span>
            <span className="font-semibold text-gray-950">{invoiceId || '—'}</span>
          </div>
          <div className="flex justify-between items-center text-sm">
            <span className="text-gray-500">Vehicle Number</span>
            <span className="font-semibold text-gray-950">{job.vehicle || '—'}</span>
          </div>
          <div className="flex justify-between items-center text-sm">
            <span className="text-gray-500">Customer Name</span>
            <span className="font-semibold text-gray-950">{job.customer || '—'}</span>
          </div>
          <div className="flex justify-between items-center text-sm">
            <span className="text-gray-500">Vehicle Type / Category</span>
            <span className="font-semibold text-gray-950">
              {vehicleType || '—'} ({vehicleCategory || '—'})
            </span>
          </div>
        </div>

        <div className="border-t border-gray-200/80 pt-5 mt-2 flex flex-col gap-3">
          <div className="flex justify-between items-center text-sm">
            <span className="text-gray-500">Payment Status</span>
            <span className={`px-2 py-0.5 rounded text-xs font-semibold ${payType === 'FOC' ? 'bg-[#FEF3C7] text-[#92400E]' : 'bg-[#D1FAE5] text-[#065F46]'}`}>
              {payType === 'FOC' ? 'FOC Waived' : 'Payable'}
            </span>
          </div>
          
          <div className="flex justify-between items-baseline border-t border-gray-200/60 pt-4 mt-2">
            <span className="text-sm font-semibold text-gray-950">Total Amount</span>
            <span className="text-2xl font-bold text-gray-950">
              {payType === 'FOC' ? '0.000 OMR' : `${amount} OMR`}
            </span>
          </div>
        </div>

        {/* Action Buttons inside summary card */}
        <div className="grid grid-cols-2 gap-3 mt-4 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="w-full py-3 border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 rounded-xl text-sm font-semibold transition-colors cursor-pointer shadow-sm text-center"
          >
            Back to Invoice Details
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={submitting}
            className="w-full py-3 bg-gray-950 hover:bg-gray-800 text-white rounded-xl text-sm font-semibold transition-colors cursor-pointer shadow-md disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center"
          >
            {submitting ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Processing...
              </span>
            ) : (
              'Confirm Payment & Proceed'
            )}
          </button>
        </div>
    </div>
  </div>
  );
};
