import React, { useEffect, useState, useRef } from 'react';
import { SideDrawer, RequiredStar } from '@/components/ui/SideDrawer';
import { cn } from '@/utils/cn';
import type { WalkInEntryDrawerProps } from '@/types/appointment.interface';
import { masterService } from '@/features/masters/api/masters.api';
import type { ApiVehicle } from '@/types/vehicle.interface';

function CustomSelect({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: { label: string; value: string }[];
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedOption = options.find((opt) => opt.value === value);

  return (
    <div className="relative w-full text-left" ref={ref}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between w-full bg-white border border-neutral-300 text-neutral-800 text-sm font-semibold rounded-[10px] px-3.5 py-2.5 hover:bg-neutral-50 transition-all shadow-sm cursor-pointer disabled:bg-neutral-50 disabled:text-neutral-400 disabled:cursor-not-allowed"
      >
        <span className={cn('truncate', !selectedOption && 'italic font-normal text-slate-400')}>{selectedOption ? selectedOption.label : label}</span>
        <svg
          className="w-4 h-4 ml-2 text-gray-500"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && !disabled && (
        <div className="absolute left-0 mt-1.5 w-full bg-white border border-neutral-200 rounded-[10px] shadow-lg py-1.5 z-50 animate-fadeInMenu text-left max-h-60 overflow-y-auto">
          {options.length === 0 ? (
            <div className="px-4 py-2.5 text-sm font-semibold text-neutral-400 text-center">
              No data
            </div>
          ) : (
            options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setIsOpen(false);
                  }}
                  className={cn(
                    'flex items-center justify-between w-full px-4 py-2.5 text-sm font-semibold cursor-pointer transition-colors text-left first:rounded-t-[10px] last:rounded-b-[10px]',
                    isSelected
                      ? 'bg-neutral-100 text-[#101828]'
                      : 'text-[#344054] hover:bg-neutral-50'
                  )}
                >
                  <span>{opt.label}</span>
                  {isSelected && (
                    <svg
                      className="w-4 h-4 text-neutral-800"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

const fieldClass =
  'w-full rounded-[10px] border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-800 outline-none focus:border-neutral-400';
const labelClass = 'mb-1.5 block text-[13px] font-semibold text-neutral-600';

export const WalkInEntryDrawer: React.FC<WalkInEntryDrawerProps> = ({
  open,
  currentMonth,
  currentYear,
  daysInMonth,
  form,
  payment,
  onOpenChange,
  onSubmit,
  onConvertToJob,
  onFormChange,
  onPaymentChange,
}) => {
  const [vehicles, setVehicles] = useState<ApiVehicle[]>([]);

  useEffect(() => {
    const fetchVehicles = async () => {
      try {
        const res = await masterService.vehicles.getAll({ nonPaginated: true });
        setVehicles(res.data.filter((v: ApiVehicle) => v.status === 'Active'));
      } catch (err) {
        console.error('Failed to fetch vehicles in WalkInEntryDrawer:', err);
      }
    };
    if (open) {
      fetchVehicles();
    }
  }, [open]);

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title="New Walk-in Entry"
      description="Register a walk-in appointment and optional payment."
      showCloseButton={false}
      footer={
        <>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="px-6 py-2 border border-red-500 text-red-500 hover:bg-red-50 font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConvertToJob}
            className="rounded-[10px] border border-neutral-300 bg-white px-5 py-2.5 text-sm font-semibold text-neutral-800 transition-colors hover:bg-neutral-50"
          >
            Convert to Job
          </button>
          <button
            type="submit"
            form="walk-in-entry-form"
            className="rounded-[10px] border border-[#1c1c1e] bg-[#1c1c1e] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-neutral-800"
          >
            Confirm Entry
          </button>
        </>
      }
    >
      <form
        id="walk-in-entry-form"
        onSubmit={onSubmit}
        className="grid grid-cols-1 gap-8 xl:grid-cols-[1fr_auto_1fr]"
      >
        <div className="flex flex-col gap-3 pt-4 xl:pr-3">
          <h3 className="text-base font-bold text-[#111827]">Entry details</h3>

          <div>
            <label className={labelClass}>
              Plate Number <RequiredStar />
            </label>
            <input
              type="text"
              value={form.plate}
              onChange={(e) => onFormChange('plate', e.target.value)}
              placeholder="Enter"
              required
              className={fieldClass}
            />
          </div>

          <div>
            <label className={labelClass}>
              Appointment Day <RequiredStar />
            </label>
            <CustomSelect
              label="Select Day"
              value={form.day}
              onChange={(val) => onFormChange('day', val)}
              options={Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => ({
                label: `${d} (${currentMonth} ${d}, ${currentYear})`,
                value: String(d),
              }))}
            />
          </div>

          <div>
            <label className={labelClass}>
              Customer Name <RequiredStar />
            </label>
            <input
              type="text"
              value={form.customerName}
              onChange={(e) => onFormChange('customerName', e.target.value)}
              placeholder="Enter"
              required
              className={fieldClass}
            />
          </div>

          <div>
            <label className={labelClass}>
              Phone Number <RequiredStar />
            </label>
            <input
              type="tel"
              value={form.phoneNumber}
              onChange={(e) => onFormChange('phoneNumber', e.target.value)}
              placeholder="Enter"
              required
              className={fieldClass}
            />
          </div>

          <div>
            <label className={labelClass}>
              Vehicle Type <RequiredStar />
            </label>
            <CustomSelect
              label="Select Vehicle Type"
              value={form.type}
              onChange={(val) => onFormChange('type', val)}
              options={vehicles.map((v) => ({
                label: v.name,
                value: v.name,
              }))}
            />
          </div>

          <div>
            <label className={labelClass}>Chassis No</label>
            <input
              type="text"
              value={form.chassisNo}
              onChange={(e) => onFormChange('chassisNo', e.target.value)}
              placeholder="9003 30039"
              className={fieldClass}
            />
          </div>

          <div>
            <label className={labelClass}>Mulkiya Id</label>
            <input
              type="text"
              value={form.mulkiyaId}
              onChange={(e) => onFormChange('mulkiyaId', e.target.value)}
              placeholder="OMN 0934"
              className={fieldClass}
            />
          </div>
        </div>

        <div className="hidden w-px self-stretch bg-neutral-200 xl:block" />

        <div className="flex flex-col gap-3 pt-4 xl:pr-3">
          <h3 className="text-base font-bold text-[#111827]">Add Payment</h3>

          <div>
            <label className={labelClass}>
              Phone <RequiredStar />
            </label>
            <input
              type="tel"
              value={payment.phone}
              onChange={(e) => onPaymentChange('phone', e.target.value)}
              placeholder="Enter"
              className={fieldClass}
            />
          </div>

          <div>
            <label className={labelClass}>Amount (OMR)</label>
            <input
              type="text"
              value={payment.amount}
              onChange={(e) => onPaymentChange('amount', e.target.value)}
              placeholder="Enter"
              className={fieldClass}
            />
          </div>

          <div>
            <label className={cn(labelClass, 'mb-2')}>Type</label>
            <div className="flex items-center gap-6">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-neutral-700">
                <input
                  type="radio"
                  name="paymentType"
                  checked={payment.type === 'Paid'}
                  onChange={() => onPaymentChange('type', 'Paid')}
                  className="h-4 w-4 accent-neutral-900"
                />
                Paid
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-neutral-700">
                <input
                  type="radio"
                  name="paymentType"
                  checked={payment.type === 'FOC'}
                  onChange={() => onPaymentChange('type', 'FOC')}
                  className="h-4 w-4 accent-neutral-900"
                />
                FOC
              </label>
            </div>
          </div>

          <div>
            <label className={cn(labelClass, 'mb-2')}>Mode</label>
            <div className="grid grid-cols-3 gap-3">
              {[
                {
                  id: 'Cash' as const,
                  label: 'Cash',
                  icon: (
                    <svg
                      className="w-5 h-5 mb-1.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <rect x="2" y="7" width="20" height="10" rx="1.5" />
                      <circle cx="12" cy="12" r="2" />
                      <path strokeLinecap="round" d="M5 10h2M17 10h2M5 14h2M17 14h2" />
                    </svg>
                  ),
                },
                {
                  id: 'UPI' as const,
                  label: 'UPI',
                  icon: (
                    <svg
                      className="w-5 h-5 mb-1.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z"
                      />
                    </svg>
                  ),
                },
                {
                  id: 'Card' as const,
                  label: 'Card',
                  icon: (
                    <svg
                      className="w-5 h-5 mb-1.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <rect x="3" y="5" width="18" height="14" rx="2" />
                      <path d="M3 10h18" />
                    </svg>
                  ),
                },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onPaymentChange('mode', item.id)}
                  className={cn(
                    'flex flex-col items-center justify-center rounded-xl border px-3 py-3 text-center text-[13px] transition-all cursor-pointer',
                    payment.mode === item.id
                      ? 'border-neutral-400 bg-neutral-100 font-semibold text-neutral-900'
                      : 'border-neutral-200 bg-white font-normal text-neutral-500 hover:border-neutral-300'
                  )}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </form>
    </SideDrawer>
  );
};
