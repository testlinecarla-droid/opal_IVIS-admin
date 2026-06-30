import React, { useEffect, useMemo, useState, useRef } from 'react';

import { cn } from '@/utils/cn';
import { masterService } from '@/features/masters/api/masters.api';
import { SideDrawer, RequiredStar } from '@/components/ui/SideDrawer';

import type { WalkInEntryDrawerProps } from '@/types/appointment.interface';
import type { ApiChargeCategory } from '@/types/charge-category.interface';

import { VEHICLE_TYPES } from '@/types/vehicle.interface';
import type { ApiVehicle } from '@/types/vehicle.interface';


const chargeCategoryLabel = (c: Pick<ApiChargeCategory, 'vehicle_weight' | 'engine_capacity'>) =>
  c.engine_capacity ? `${c.vehicle_weight} – ${c.engine_capacity}` : c.vehicle_weight;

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

export const WalkInEntryDrawer: React.FC<WalkInEntryDrawerProps> = ({
  open,
  form,
  centreName,
  lineName,
  onOpenChange,
  onSubmit,
  onConvertToJob,
  onFormChange,
}) => {
  const [vehicles, setVehicles] = useState<ApiVehicle[]>([]);
  const [categories, setCategories] = useState<ApiChargeCategory[]>([]);

  useEffect(() => {
    if (!open) return;
    const fetchData = async () => {
      try {
        const [veh, cats] = await Promise.all([
          masterService.vehicles.getAll({ nonPaginated: true }),
          masterService.chargeCategories.getAll({ limit: 1000 }),
        ]);
        setVehicles(veh.data.filter((v: ApiVehicle) => v.status === 'Active'));
        setCategories(cats.data.filter((c) => c.status === 'Active'));
      } catch (err) {
        console.error('Failed to fetch lookups in WalkInEntryDrawer:', err);
      }
    };
    void fetchData();
  }, [open]);

  // Match the typed plate against the Vehicle Master (code or name).
  const matchedVehicle = useMemo(() => {
    const p = form.plate.trim().toLowerCase();
    if (!p) return undefined;
    return vehicles.find(
      (v) => v.code?.toLowerCase() === p || v.name?.toLowerCase() === p,
    );
  }, [vehicles, form.plate]);

  // When a vehicle matches, auto-fill (and lock) Type / Category / VIN from the master.
  useEffect(() => {
    if (!matchedVehicle) return;
    if (matchedVehicle.vehicle_type && matchedVehicle.vehicle_type !== form.type) {
      onFormChange('type', matchedVehicle.vehicle_type);
    }
    const cid = matchedVehicle.charge_category_id ?? '';
    if (cid !== form.vehicleCategory) onFormChange('vehicleCategory', cid);
    if (matchedVehicle.vin_no && matchedVehicle.vin_no !== form.chassisNo) {
      onFormChange('chassisNo', matchedVehicle.vin_no);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchedVehicle]);

  const autoFilled = !!matchedVehicle;

  const drawerTitle = form.id ? 'Edit Walk-in Entry' : 'New Walk-in Entry';
  const drawerDescription = form.id
    ? 'Update appointment details · without camera, manual entry.'
    : 'Register a manual walk-in entry · without camera.';

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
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
        className="flex flex-col gap-5 pt-4 text-left"
      >

        {/* 1. Customer Name * */}
        <div>
          <label className='block text-[13px] font-semibold text-[#344054] mb-1.5'>
            Customer Name <RequiredStar />
          </label>
          <input
            type="text"
            value={form.customerName}
            onChange={(e) => onFormChange('customerName', e.target.value)}
            placeholder="Enter"
            required
            className='w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm'
          />
        </div>

        {/* 2. Phone Number * */}
        <div>
          <label className='block text-[13px] font-semibold text-[#344054] mb-1.5'>
            Phone Number <RequiredStar />
          </label>
          <input
            type="tel"
            value={form.phoneNumber}
            onChange={(e) => onFormChange('phoneNumber', e.target.value)}
            placeholder="Enter"
            required
            className='w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm'
          />
        </div>

        {/* 3. Mulkiya Id * */}
        <div>
          <label className='block text-[13px] font-semibold text-[#344054] mb-1.5'>Mulkiya Id</label>
          <input
            type="text"
            value={form.mulkiyaId}
            onChange={(e) => onFormChange('mulkiyaId', e.target.value)}
            placeholder="OMN 0934"
            className='w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm'
          />
        </div>

        {/* 4. Plate Number * — drives the auto-fill below */}
        <div>
          <label className='block text-[13px] font-semibold text-[#344054] mb-1.5'>
            Plate Number <RequiredStar />
          </label>
          <input
            type="text"
            value={form.plate}
            onChange={(e) => onFormChange('plate', e.target.value)}
            placeholder="Enter plate number"
            required
            className='w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm'
          />
          {autoFilled && (
            <p className="mt-1 text-[11.5px] text-emerald-600">Matched vehicle — details auto-filled.</p>
          )}
        </div>

        {/* Auto-filled vehicle attributes (editable only for an unmatched plate) */}
        <div>
          <label className='block text-[13px] font-semibold text-[#344054] mb-1.5'>Vehicle Type</label>
          <CustomSelect
            label="Select Vehicle Type"
            value={form.type}
            disabled={autoFilled}
            onChange={(val) => onFormChange('type', val)}
            options={VEHICLE_TYPES.map((t) => ({ label: t, value: t }))}
          />
        </div>

        <div>
          <label className='block text-[13px] font-semibold text-[#344054] mb-1.5'>Vehicle Category</label>
          <CustomSelect
            label="Select Vehicle Category"
            value={form.vehicleCategory}
            disabled={autoFilled}
            onChange={(val) => onFormChange('vehicleCategory', val)}
            options={categories.map((c) => ({ label: chargeCategoryLabel(c), value: c.id }))}
          />
        </div>

        <div>
          <label className='block text-[13px] font-semibold text-[#344054] mb-1.5'>Chasis / VIN No (ROP)</label>
          <input
            type="text"
            value={form.chassisNo}
            readOnly={autoFilled}
            onChange={(e) => onFormChange('chassisNo', e.target.value)}
            placeholder="9003 30039"
            className={cn('w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm', autoFilled && 'bg-neutral-50 text-neutral-500')}
          />
        </div>

        {/* Centre / Line — from the logged-in operator (read-only) */}
        <div>
          <label className='block text-[13px] font-semibold text-[#344054] mb-1.5'>Centre</label>
          <input type="text" value={centreName ?? '—'} readOnly className={cn('w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm', 'bg-neutral-50 text-neutral-500')} />
        </div>
        <div>
          <label className='block text-[13px] font-semibold text-[#344054] mb-1.5'>Line</label>
          <input type="text" value={lineName ?? '—'} readOnly className={cn('w-full px-3.5 py-2.5 border border-[#d0d5dd] rounded-xl text-[14px] text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-neutral-100 focus:border-neutral-400 transition-all shadow-sm', 'bg-neutral-50 text-neutral-500')} />
        </div>
      </form>
    </SideDrawer>
  );
};
