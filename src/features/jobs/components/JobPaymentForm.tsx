import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2 } from 'lucide-react';
import type { JobDetailView } from '../types';
import type { ApiPaymentType } from '@/types/payment-type.interface';
import { masterService } from '@/features/masters/api/masters.api';
import { paymentTransactionService } from '@/features/payments/api/payments.api';
import { getApiErrorMessage } from '@/lib/apiResponse';
import { DownloadIcon, DownloadIconHandle } from '@/components/icons/DownloadIcon';
import { formatDateShort, formatVehicleType } from '@/utils/format';

interface JobPaymentFormProps {
  job: JobDetailView;
  invoiceId: string;
  vehicleType: string;
  vehicleCategory: string;
  amount: string;
  centerCharges: number;
  ropCharges: number;
  vatPercent: number;
  advanceAmount?: number;
  payableAmount?: number;
  bookingType?: string;
  appointmentPaymentMode?: string;
  isPrepaid?: boolean;
  onCancel: () => void;
  onSuccess: () => void;
}

export const JobPaymentForm: React.FC<JobPaymentFormProps> = ({
  job,
  invoiceId,
  vehicleType,
  vehicleCategory,
  amount,
  centerCharges,
  ropCharges,
  vatPercent,
  advanceAmount = 0,
  payableAmount,
  bookingType,
  appointmentPaymentMode,
  isPrepaid = false,
  onCancel,
  onSuccess,
}) => {
  // Derive an initial pay mode from the appointment payment_mode if prepaid
  const resolveInitialMode = (): 'Cash' | 'UPI' | 'Card' => {
    if (!isPrepaid) return 'Cash';
    const raw = (appointmentPaymentMode ?? '').toLowerCase();
    if (raw.includes('card') || raw.includes('knet') || raw.includes('credit') || raw.includes('debit')) return 'Card';
    if (raw.includes('upi') || raw.includes('qr') || raw.includes('online') || raw.includes('net') || raw.includes('transfer')) return 'UPI';
    // Online booking with no explicit mode → default to UPI (online payment)
    if (bookingType === 'Online') return 'UPI';
    return 'Cash';
  };

  const [payType, setPayType] = useState<'Paid' | 'FOC'>('Paid');
  const [payMode, setPayMode] = useState<'Cash' | 'UPI' | 'Card'>(resolveInitialMode);
  const [paymentTypes, setPaymentTypes] = useState<ApiPaymentType[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const downloadIconRef = React.useRef<DownloadIconHandle>(null);

  // Re-sync mode if isPrepaid or appointmentPaymentMode changes after mount
  useEffect(() => {
    if (isPrepaid) {
      setPayMode(resolveInitialMode());
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPrepaid, appointmentPaymentMode, bookingType]);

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
    if (isPrepaid && (payableAmount === 0 || payableAmount === undefined)) {
      toast.success('Appointment payment verified successfully!');
      onSuccess();
      return;
    }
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
      setShowReceiptModal(true);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to confirm payment'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full items-start">
      
      {/* Left Column: Payment Options (7 cols) */}
      <div className="col-span-1 lg:col-span-7 bg-white rounded-xl border border-gray-200 shadow-sm p-6 flex flex-col gap-5 text-left">
        <div>
          <h3 className="text-base font-semibold text-gray-900">Select Payment Method</h3>
          <p className="text-xs text-gray-500 mt-1">
            {isPrepaid
              ? 'Payment for this job was completed during appointment booking.'
              : 'Choose how you would like to settle the invoice amount.'}
          </p>
        </div>

        {/* Already Paid Info Banner */}
        {isPrepaid && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-start gap-3 text-emerald-950">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-emerald-950 uppercase tracking-wider">Already Paid via Appointment</p>
              <p className="text-xs text-emerald-800 mt-0.5 leading-relaxed">
                This inspection job was pre-paid during appointment booking ({bookingType || 'Online'}). Payment collection is complete and payment method options are disabled.
              </p>
            </div>
          </div>
        )}

        {/* Payment Type */}
        <div className="flex flex-col gap-3">
          <span className="block text-xs font-semibold text-gray-750">Payment Type</span>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              type="button"
              disabled={isPrepaid}
              onClick={() => setPayType('Paid')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all ${
                isPrepaid
                  ? 'border-gray-200 bg-gray-50 text-gray-700 opacity-75 cursor-not-allowed'
                  : payType === 'Paid'
                    ? 'border-gray-950 bg-gray-50/50 text-gray-900 font-semibold shadow-sm cursor-pointer'
                    : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50/50 cursor-pointer'
              }`}
            >
              <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${payType === 'Paid' ? 'border-gray-950' : 'border-gray-300'}`}>
                {payType === 'Paid' && <div className="w-2 h-2 rounded-full bg-gray-950" />}
              </div>
              <div className="text-left">
                <p className="text-sm font-semibold text-gray-900">
                  {isPrepaid ? 'Pre-Paid (Appointment)' : 'Standard Payment'}
                </p>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  {isPrepaid ? `Settled via ${bookingType || 'Online'} booking` : 'Settle with Cash, UPI, or Card'}
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled={isPrepaid}
              onClick={() => setPayType('FOC')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all ${
                isPrepaid
                  ? 'border-gray-200 bg-gray-50 text-gray-400 opacity-50 cursor-not-allowed'
                  : payType === 'FOC'
                    ? 'border-gray-950 bg-gray-50/50 text-gray-900 font-semibold shadow-sm cursor-pointer'
                    : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50/50 cursor-pointer'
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
          <div className="flex flex-col gap-2.5 pt-3.5 border-t border-gray-100">
            <span className="block text-xs font-semibold text-gray-755">Payment Mode</span>
            <div className="grid grid-cols-3 gap-3">
              {/* Cash */}
              <button
                type="button"
                disabled={isPrepaid}
                onClick={() => setPayMode('Cash')}
                className={`flex flex-col items-center justify-center gap-1.5 py-3.5 rounded-xl border transition-all ${
                  isPrepaid
                    ? 'border-gray-200 bg-gray-50 text-gray-400 opacity-60 cursor-not-allowed'
                    : payMode === 'Cash'
                      ? 'border-gray-950 bg-gray-50/50 text-gray-900 font-semibold shadow-sm cursor-pointer'
                      : 'border-gray-200 bg-white text-gray-500 hover:bg-gray-50/50 cursor-pointer'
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
                disabled={isPrepaid}
                onClick={() => setPayMode('UPI')}
                className={`flex flex-col items-center justify-center gap-1.5 py-3.5 rounded-xl border transition-all ${
                  isPrepaid
                    ? 'border-gray-200 bg-gray-50 text-gray-400 opacity-60 cursor-not-allowed'
                    : payMode === 'UPI'
                      ? 'border-gray-950 bg-gray-50/50 text-gray-900 font-semibold shadow-sm cursor-pointer'
                      : 'border-gray-200 bg-white text-gray-500 hover:bg-gray-50/50 cursor-pointer'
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
                disabled={isPrepaid}
                onClick={() => setPayMode('Card')}
                className={`flex flex-col items-center justify-center gap-1.5 py-3.5 rounded-xl border transition-all ${
                  isPrepaid
                    ? 'border-gray-200 bg-gray-50 text-gray-400 opacity-60 cursor-not-allowed'
                    : payMode === 'Card'
                      ? 'border-gray-950 bg-gray-50/50 text-gray-900 font-semibold shadow-sm cursor-pointer'
                      : 'border-gray-200 bg-white text-gray-500 hover:bg-gray-50/50 cursor-pointer'
                }`}
              >
                <svg className="w-6 h-6 stroke-[1.8]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="M3 10h18" />
                </svg>
                <span className="text-[13px]">Card</span>
              </button>
            </div>
            
            {/* Context details for UPI or Card (when not prepaid) */}
            {!isPrepaid && payMode === 'UPI' && (
              <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl p-4 mt-2 text-xs text-[#1E40AF] font-medium leading-relaxed">
                Please present the UPI/QR code to the customer. Scan to complete the transaction.
              </div>
            )}
            {!isPrepaid && payMode === 'Card' && (
              <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl p-4 mt-2 text-xs text-[#1E40AF] font-medium leading-relaxed">
                Initiating card terminal sync. Swipe or tap the customer's card to complete the purchase.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right Column: Order Summary (5 cols) */}
      <div className="col-span-1 lg:col-span-5 bg-gray-50/70 border border-gray-250 rounded-xl p-6 flex flex-col gap-5 text-left shadow-sm">
        <div>
          <h3 className="text-base font-semibold text-gray-950">Order Summary</h3>
          <p className="text-xs text-gray-500 mt-1">Review transaction details before confirming.</p>
        </div>

        {/* Detail rows */}
        <div className="flex flex-col gap-3">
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

        <div className="border-t border-gray-200/80 pt-4 mt-1.5 flex flex-col gap-3">
          <div className="flex justify-between items-center text-sm">
            <span className="text-gray-500">Payment Status</span>
            <span className={`px-2.5 py-0.5 rounded text-xs font-semibold ${
              isPrepaid
                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                : payType === 'FOC'
                  ? 'bg-[#FEF3C7] text-[#92400E]'
                  : 'bg-[#D1FAE5] text-[#065F46]'
            }`}>
              {isPrepaid ? `Paid (${bookingType || 'Appointment'})` : payType === 'FOC' ? 'FOC Waived' : 'Payable'}
            </span>
          </div>

          {isPrepaid && advanceAmount > 0 && (
            <div className="flex justify-between items-center text-sm">
              <span className="text-gray-500">Advance Paid</span>
              <span className="font-semibold text-emerald-700">{advanceAmount.toFixed(3)} OMR</span>
            </div>
          )}
          
          <div className="flex justify-between items-baseline border-t border-gray-200/60 pt-3.5 mt-2">
            <span className="text-sm font-semibold text-gray-950">
              {isPrepaid ? 'Collected Amount' : 'Total Amount'}
            </span>
            <span className="text-2xl font-bold text-gray-950">
              {isPrepaid
                ? `${(advanceAmount > 0 ? advanceAmount : parseFloat(amount) || 0).toFixed(3)} OMR`
                : payType === 'FOC'
                  ? '0.000 OMR'
                  : `${amount} OMR`}
            </span>
          </div>
          {isPrepaid && (
            <p className="text-[11px] font-semibold text-emerald-600 text-right mt-0.5">
              ✓ 0.000 OMR Due (Fully Paid)
            </p>
          )}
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
            ) : isPrepaid && (payableAmount === 0 || payableAmount === undefined) ? (
              'Proceed to Next Step'
            ) : (
              'Confirm Payment & Proceed'
            )}
          </button>
        </div>
      </div>

      {showReceiptModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center animate-fadeIn p-4 overflow-y-auto">
          <style dangerouslySetInnerHTML={{ __html: `
            @media print {
              body * {
                visibility: hidden !important;
              }
              #print-receipt-modal, #print-receipt-modal * {
                visibility: visible !important;
              }
              #print-receipt-modal {
                position: absolute;
                left: 0;
                top: 0;
                width: 100%;
                box-shadow: none !important;
                border: none !important;
                padding: 0 !important;
                margin: 0 !important;
              }
              #print-receipt-actions {
                display: none !important;
              }
            }
          `}} />
          
          <div 
            id="print-receipt-modal" 
            className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-5 border border-gray-100 flex flex-col gap-4 text-left relative animate-scaleIn"
          >
            {/* Header */}
            <div className="flex flex-col items-center text-center border-b border-dashed border-gray-200 pb-3.5 gap-2">
              <div className="w-12 h-12 rounded-full bg-emerald-50/50 border border-emerald-100 flex items-center justify-center text-emerald-500 shadow-sm">
                <svg className="w-6 h-6 stroke-[2.2]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                </svg>
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900 tracking-tight">Opal Inspection Center</h3>
                <p className="text-[10px] text-gray-400 font-semibold mt-0.5">Salalah, Sultanate of Oman</p>
                <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 text-[9px] font-bold px-2 py-0.5 rounded-full border border-emerald-200 mt-1.5 uppercase tracking-wide">
                  <span className="w-1 h-1 rounded-full bg-emerald-500 animate-pulse"></span>
                  Payment Successful
                </span>
              </div>
            </div>

            {/* Receipt metadata grid */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-3.5 text-xs border-b border-dashed border-gray-200 pb-3.5">
              <div>
                <span className="text-gray-400 block font-semibold text-[9px] uppercase tracking-wider mb-0.5">Invoice No</span>
                <span className="text-gray-800 font-bold text-[13px]">{invoiceId}</span>
              </div>
              <div>
                <span className="text-gray-400 block font-semibold text-[9px] uppercase tracking-wider mb-0.5">Date</span>
                <span className="text-gray-800 font-bold text-[13px]">
                  {formatDateShort(new Date().toISOString())}
                </span>
              </div>
              <div>
                <span className="text-gray-400 block font-semibold text-[9px] uppercase tracking-wider mb-0.5">Customer Name</span>
                <span className="text-gray-800 font-bold text-[13px]">{job.customer}</span>
              </div>
              <div>
                <span className="text-gray-400 block font-semibold text-[9px] uppercase tracking-wider mb-0.5">Payment Mode</span>
                <span className="text-gray-800 font-bold text-[13px]">
                  {payType === 'FOC' ? 'FOC Waived' : payMode}
                </span>
              </div>
              <div>
                <span className="text-gray-400 block font-semibold text-[9px] uppercase tracking-wider mb-0.5">Plate Number</span>
                <span className="text-gray-800 font-bold text-[13px]">{job.vehicle}</span>
              </div>
              <div>
                <span className="text-gray-400 block font-semibold text-[9px] uppercase tracking-wider mb-0.5">Vehicle Type</span>
                <span className="text-gray-800 font-bold text-[13px]">{formatVehicleType(vehicleType)}</span>
              </div>
            </div>

            {/* Charges Breakdown list */}
            <div className="flex flex-col gap-2 text-xs border-b border-dashed border-gray-200 pb-3.5">
              <span className="text-[9px] font-semibold text-gray-400 uppercase tracking-widest block mb-1">Charges Details</span>
              <div className="flex justify-between items-center">
                <span className="text-gray-500 font-medium">Center Inspection Charges</span>
                <span className="text-gray-800 font-semibold">{centerCharges.toFixed(3)} OMR</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500 font-medium">ROP Verification Charges</span>
                <span className="text-gray-800 font-semibold">{ropCharges.toFixed(3)} OMR</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500 font-medium">VAT ({vatPercent}%)</span>
                <span className="text-gray-800 font-semibold">
                  {((payType === 'FOC' ? 0 : parseFloat(amount) * vatPercent) / (100 + vatPercent)).toFixed(3)} OMR
                </span>
              </div>
            </div>

            {/* Total Paid block */}
            <div className="flex justify-between items-center bg-slate-50 border border-slate-100 rounded-xl px-4.5 py-3 mt-0.5">
              <span className="text-xs font-semibold text-slate-700">Total Paid</span>
              <span className="text-base font-bold text-slate-900">
                {payType === 'FOC' ? '0.000 OMR' : `${parseFloat(amount).toFixed(3)} OMR`}
              </span>
            </div>

            {/* Print & Proceed Action Buttons */}
            <div id="print-receipt-actions" className="flex gap-3 mt-1 pt-1">
              <button
                type="button"
                onClick={() => window.print()}
                onMouseEnter={() => downloadIconRef.current?.startAnimation()}
                onMouseLeave={() => downloadIconRef.current?.stopAnimation()}
                className="flex-1 py-2.5 border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 hover:text-gray-900 rounded-lg text-xs font-bold transition-all cursor-pointer shadow-sm text-center flex items-center justify-center gap-1.5"
              >
                <DownloadIcon ref={downloadIconRef} size={16} className="text-gray-500" isAnimated={true} />
                Print / Download
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowReceiptModal(false);
                  onSuccess();
                }}
                className="flex-1 py-2.5 bg-slate-900 hover:bg-slate-800 active:bg-black text-white rounded-lg text-xs font-bold transition-all cursor-pointer shadow-md text-center"
              >
                Proceed to Step-4
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
