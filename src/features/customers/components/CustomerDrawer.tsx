import React from 'react';
import { SideDrawer, RequiredStar } from '@/components/ui/SideDrawer';
import type { CustomerFormState } from '@/features/customers/types';

const fieldClass =
  'w-full rounded-[10px] border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-800 outline-none focus:border-neutral-400';
const labelClass = 'mb-1.5 block text-[13px] font-semibold text-neutral-600';

interface CustomerDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (e: React.FormEvent) => void;
  form: CustomerFormState;
  onFormChange: <K extends keyof CustomerFormState>(key: K, value: CustomerFormState[K]) => void;
  isSubmitting?: boolean;
}

export const CustomerDrawer: React.FC<CustomerDrawerProps> = ({
  open,
  onOpenChange,
  onSubmit,
  form,
  onFormChange,
  isSubmitting = false,
}) => {
  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title="New Customer"
      showCloseButton={false}
      footer={
        <>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
            className="px-6 py-2 border border-red-500 text-red-500 hover:bg-red-50 font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="new-customer-form"
            disabled={isSubmitting}
            className="px-6 py-2 bg-[#1f2937] hover:bg-[#111827] text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer disabled:opacity-60 shadow-sm"
          >
            {isSubmitting ? 'Saving…' : 'Create Customer'}
          </button>
        </>
      }
    >
      <form id="new-customer-form" onSubmit={onSubmit} className="flex flex-col gap-4 pt-2.5">
        <div className="text-left">
          <label className={labelClass}>Customer Name<RequiredStar /></label>
          <input
            className={fieldClass}
            value={form.customer_name}
            onChange={(e) => onFormChange('customer_name', e.target.value)}
            placeholder="Enter customer name"
            required
          />
        </div>

        <div className="text-left">
          <label className={labelClass}>Phone<RequiredStar /></label>
          <input
            className={fieldClass}
            value={form.phone}
            onChange={(e) => onFormChange('phone', e.target.value)}
            placeholder="e.g. +968 91000000"
            required
          />
        </div>

        <div className="text-left">
          <label className={labelClass}>Alternate Phone</label>
          <input
            className={fieldClass}
            value={form.alternate_phone}
            onChange={(e) => onFormChange('alternate_phone', e.target.value)}
            placeholder="e.g. +968 92000000"
          />
        </div>

        <div className="text-left">
          <label className={labelClass}>Owner Name</label>
          <input
            className={fieldClass}
            value={form.owner_name}
            onChange={(e) => onFormChange('owner_name', e.target.value)}
            placeholder="If different from customer"
          />
        </div>

        <div className="text-left">
          <label className={labelClass}>Owner Phone Number</label>
          <input
            className={fieldClass}
            value={form.owner_phone_number}
            onChange={(e) => onFormChange('owner_phone_number', e.target.value)}
            placeholder="e.g. +968 93000000"
          />
        </div>

        <div className="text-left">
          <label className={labelClass}>ID Number</label>
          <input
            className={fieldClass}
            value={form.id_number}
            onChange={(e) => onFormChange('id_number', e.target.value)}
            placeholder="National / civil ID"
          />
        </div>

        <div className="text-left">
          <label className={labelClass}>Mulkiya ID</label>
          <input
            className={fieldClass}
            value={form.mulkiya_id}
            onChange={(e) => onFormChange('mulkiya_id', e.target.value)}
            placeholder="e.g. MK-123456"
          />
        </div>

        <div className="text-left">
          <label className={labelClass}>Chassis No</label>
          <input
            className={fieldClass}
            value={form.chassis_no}
            onChange={(e) => onFormChange('chassis_no', e.target.value)}
            placeholder="Vehicle chassis / VIN"
          />
        </div>

        <div className="text-left">
          <label className={labelClass}>Plate Number</label>
          <input
            className={fieldClass}
            value={form.plate_number}
            onChange={(e) => onFormChange('plate_number', e.target.value)}
            placeholder="Links or creates the vehicle record"
          />
        </div>

        <div className="text-left">
          <label className={labelClass}>Plate Color</label>
          <input
            className={fieldClass}
            value={form.plate_color}
            onChange={(e) => onFormChange('plate_color', e.target.value)}
            placeholder="e.g. Green"
          />
        </div>
      </form>
    </SideDrawer>
  );
};
