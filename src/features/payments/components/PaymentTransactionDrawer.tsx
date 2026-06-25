import React, { useState } from 'react';
import { SideDrawer, RequiredStar } from '@/components/ui/SideDrawer';
import { cn } from '@/utils/cn';
import type { PaymentFormType } from '@/features/payments/types';
import type { PaymentTransactionDrawerProps } from '@/types/payment-transaction.interface';
import { jobService } from '@/features/jobs/api/jobs.api';
import { toast } from 'sonner';

const fieldClass =
  'w-full rounded-[10px] border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-800 outline-none focus:border-neutral-400 disabled:bg-neutral-50 disabled:text-neutral-400';
const labelClass = 'mb-1.5 block text-[13px] font-semibold text-neutral-600';

const DEFAULT_MODE_OPTIONS = ['Cash', 'UPI', 'Card'] as const;

function ModeIcon({ mode }: { mode: string }) {
  const normMode = mode.toLowerCase();
  if (normMode === 'cash') {
    return (
      <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" className="mb-1">
        <rect x="2" y="6" width="20" height="12" rx="2" />
        <circle cx="12" cy="12" r="3" />
        <path d="M6 10h.01M18 14h.01" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (normMode === 'upi') {
    return (
      <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" className="mb-1">
        <rect x="7" y="2" width="10" height="20" rx="2" />
        <path d="M11 5h2M12 19v.01" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (normMode === 'card' || normMode === 'credit card' || normMode.includes('card')) {
    return (
      <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" className="mb-1">
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <line x1="2" y1="10" x2="22" y2="10" />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" className="mb-1">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 10h18M7 15h.01M11 15h2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export const PaymentTransactionDrawer: React.FC<PaymentTransactionDrawerProps> = ({
  open,
  onOpenChange,
  onSubmit,
  form,
  onFormChange,
  paymentModeOptions,
  isSubmitting = false,
}) => {
  const modes = paymentModeOptions.length > 0 ? paymentModeOptions : [...DEFAULT_MODE_OPTIONS];
  const isFoc = form.paymentType === 'FOC';
  const [isFetchingJob, setIsFetchingJob] = useState(false);

  const handleFetchClick = async () => {
    const term = form.jobId.trim();
    if (!term) {
      toast.error('Please enter a Job ID first');
      return;
    }

    setIsFetchingJob(true);
    try {
      const cleanId = term.replace(/^#J/i, '').replace(/^0+/, '');

      let foundJob = null;

      // Try fetching by GUID if UUID format
      if (term.length > 10 && term.includes('-')) {
        try {
          foundJob = await jobService.getById(term);
        } catch {
          // ignore
        }
      }

      // Fallback search
      if (!foundJob) {
        const res = await jobService.getAll({ search: cleanId });
        if (res.data && res.data.length > 0) {
          foundJob = res.data.find((j) => String(j.job_id) === cleanId) || res.data[0];
        }
      }

      if (foundJob) {
        onFormChange('customerName', foundJob.customer?.name ?? '');
        onFormChange('vehicleNumber', foundJob.vehicleRecord?.plate_number ?? '');
        onFormChange('vehicleType', foundJob.vehicleRecord?.vehicle_type ?? '');
        onFormChange('vehicleCategory', foundJob.vehicleRecord?.vehicle_type ?? 'Light');

        if (foundJob.customer?.id) {
          onFormChange('customerId', foundJob.customer.id);
        }
        if (foundJob.vehicleRecord?.id) {
          onFormChange('vehicleRecordId', foundJob.vehicleRecord.id);
        }

        toast.success(`Job #${foundJob.job_id} details fetched successfully`);
      } else {
        toast.error('Job not found');
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to fetch job details');
    } finally {
      setIsFetchingJob(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void handleFetchClick();
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title="New Payment"
      description="Record customer payment details."
      showCloseButton={false}
      footer={
        <>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
            className="flex-1 rounded-[10px] border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-600 transition-colors hover:bg-neutral-50 disabled:opacity-60 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="new-payment-form"
            disabled={isSubmitting}
            className="flex-1 rounded-[10px] border border-[#1c1c1e] bg-[#1c1c1e] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-neutral-800 disabled:opacity-60 cursor-pointer"
          >
            Confirm Payment
          </button>
        </>
      }
    >
      <form id="new-payment-form" onSubmit={onSubmit} className="flex flex-col gap-4">
        {/* Job ID */}
        <div className="pt-2.5 text-left">
          <label className={labelClass}>Job ID (fetch job)</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={form.jobId}
              onChange={(e) => onFormChange('jobId', e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Enter"
              className={cn(fieldClass, 'flex-1')}
            />
            <button
              type="button"
              disabled={isFetchingJob}
              onClick={handleFetchClick}
              className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold rounded-[10px] transition-all disabled:opacity-60 cursor-pointer shadow-sm"
            >
              {isFetchingJob ? 'Fetching...' : 'Fetch'}
            </button>
          </div>
        </div>

        {/* Customer Name */}
        <div className="text-left">
          <label className={labelClass}>Customer Name(fetch job)<RequiredStar /></label>
          <input
            type="text"
            value={form.customerName}
            onChange={(e) => onFormChange('customerName', e.target.value)}
            placeholder="Enter"
            required
            className={fieldClass}
          />
        </div>

        {/* Vehicle Number */}
        <div className="text-left">
          <label className={labelClass}>Vehicle Number(fetch job)<RequiredStar /></label>
          <input
            type="text"
            value={form.vehicleNumber}
            onChange={(e) => onFormChange('vehicleNumber', e.target.value)}
            placeholder="Enter"
            required
            className={fieldClass}
          />
        </div>

        {/* Vehicle Type */}
        <div className="text-left">
          <label className={labelClass}>Vehicle Type (fetch job) <RequiredStar /></label>
          <input
            type="text"
            value={form.vehicleType}
            onChange={(e) => onFormChange('vehicleType', e.target.value)}
            placeholder="Enter"
            required
            className={fieldClass}
          />
        </div>

        {/* Vehicle Category */}
        <div className="text-left">
          <label className={labelClass}>Vehicle Category(fetch from master)<RequiredStar /></label>
          <input
            type="text"
            value={form.vehicleCategory}
            onChange={(e) => onFormChange('vehicleCategory', e.target.value)}
            placeholder="Enter"
            required
            className={fieldClass}
          />
        </div>

        {/* Amount */}
        <div className="text-left">
          <label className={labelClass}>Amount (OMR inc, vat)</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={isFoc ? '0' : form.amount}
            onChange={(e) => onFormChange('amount', e.target.value)}
            placeholder="Enter"
            disabled={isFoc}
            required={!isFoc}
            className={cn(fieldClass, isFoc && 'bg-neutral-50 text-neutral-400')}
          />
        </div>

        {/* Type (Paid vs FOC) */}
        <div className="text-left">
          <label className={cn(labelClass, 'mb-2')}>Type</label>
          <div className="flex items-center gap-6">
            {(['Paid', 'FOC'] as PaymentFormType[]).map((type) => (
              <label
                key={type}
                className="flex cursor-pointer items-center gap-2 text-sm font-medium text-neutral-700"
              >
                <input
                  type="radio"
                  name="paymentFormType"
                  checked={form.paymentType === type}
                  onChange={() => onFormChange('paymentType', type)}
                  className="h-4 w-4 accent-neutral-900"
                />
                {type}
              </label>
            ))}
          </div>
        </div>

        {/* Mode */}
        <div className="text-left">
          <label className={cn(labelClass, 'mb-2')}>Mode</label>
          <div className="grid grid-cols-3 gap-2.5">
            {modes.map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onFormChange('paymentMode', mode)}
                className={cn(
                  'flex flex-col items-center justify-center rounded-[10px] border px-2 py-3 text-xs transition-all cursor-pointer',
                  form.paymentMode === mode
                    ? 'border-[#101828] bg-[#f2f4f7] font-semibold text-[#101828] shadow-sm'
                    : 'border-gray-200 bg-white font-medium text-gray-500 hover:bg-gray-50 hover:border-neutral-300',
                )}
              >
                <ModeIcon mode={mode} />
                <span className="text-center leading-tight">{mode}</span>
              </button>
            ))}
          </div>
        </div>
      </form>
    </SideDrawer>
  );
};
