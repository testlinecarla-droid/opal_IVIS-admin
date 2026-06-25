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
        className="flex items-center justify-between w-full bg-white border border-neutral-300 text-neutral-800 text-sm font-normal rounded-[10px] px-3.5 py-2.5 hover:bg-neutral-50 transition-all shadow-sm cursor-pointer disabled:bg-neutral-50 disabled:text-neutral-400 disabled:cursor-not-allowed"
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
  form,
  onOpenChange,
  onSubmit,
  onConvertToJob,
  onFormChange,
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

  const drawerTitle = form.id
    ? 'Edit Walk-in Entry (Without Camera - Manual)'
    : 'New Walk-in Entry (Without Camera - Manual Creation)';
  const drawerDescription = form.id
    ? 'Update appointment details for manual walk-in entry.'
    : 'Register a manual walk-in entry without camera.';

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="md"
      title={drawerTitle}
      description={drawerDescription}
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
          {!form.id && (
            <button
              type="button"
              onClick={onConvertToJob}
              className="rounded-[10px] border border-neutral-300 bg-white px-5 py-2.5 text-sm font-semibold text-neutral-800 transition-colors hover:bg-neutral-50 cursor-pointer"
            >
              Convert to Job
            </button>
          )}
          <button
            type="submit"
            form="walk-in-entry-form"
            className="rounded-[10px] border border-[#1c1c1e] bg-[#1c1c1e] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-neutral-800 cursor-pointer"
          >
            {form.id ? 'Save Changes' : 'Confirm Entry'}
          </button>
        </>
      }
    >
      <form
        id="walk-in-entry-form"
        onSubmit={onSubmit}
        className="flex flex-col gap-5 pt-4 max-w-xl mx-auto text-left"
      >

        {/* 1. Customer Name * */}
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

        {/* 2. Phone Number * */}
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

        {/* 3. Owner Name * */}
        <div>
          <label className={labelClass}>
            Owner Name <RequiredStar />
          </label>
          <input
            type="text"
            value={form.ownerName}
            onChange={(e) => onFormChange('ownerName', e.target.value)}
            placeholder="Enter"
            required
            className={fieldClass}
          />
        </div>

        {/* 4. Plate Number * */}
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

        {/* 5. Plate Colour * */}
        <div>
          <label className={labelClass}>
            Plate Colour <RequiredStar />
          </label>
          <input
            type="text"
            value={form.plateColour}
            onChange={(e) => onFormChange('plateColour', e.target.value)}
            placeholder="Enter"
            required
            className={fieldClass}
          />
        </div>

        {/* 6. Vehicle Type * */}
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

        {/* 7. Vehicle Category * */}
        <div>
          <label className={labelClass}>
            Vehicle Category <RequiredStar />
          </label>
          <CustomSelect
            label="Select Vehicle Category"
            value={form.vehicleCategory}
            onChange={(val) => onFormChange('vehicleCategory', val)}
            options={[
              { label: 'N/A', value: 'N/A' },
              { label: 'Light', value: 'Light' },
              { label: 'Medium', value: 'Medium' },
              { label: 'Heavy', value: 'Heavy' },
            ]}
          />
        </div>

        {/* 8. Chassis / VIN No (ROP) */}
        <div>
          <label className={labelClass}>Chasis / VIN No(ROP)</label>
          <input
            type="text"
            value={form.chassisNo}
            onChange={(e) => onFormChange('chassisNo', e.target.value)}
            placeholder="9003 30039"
            className={fieldClass}
          />
        </div>

        {/* 9. Mulkiya Id */}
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
      </form>
    </SideDrawer>
  );
};
