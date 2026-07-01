'use client';

import { toast } from 'sonner';
import React, { useEffect, useState } from 'react';

import type { AppointmentListRow } from '@/features/appointments/types';
import type { UpdateAppointmentPayload } from '@/types/appointment.interface';

interface AppointmentCustomerModalProps {
  open: boolean;
  row: AppointmentListRow | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSave: (id: string, payload: UpdateAppointmentPayload) => Promise<boolean>;
}

const fieldLabel = 'block text-[13px] font-semibold text-slate-700 mb-1.5';
const textInput =
  'w-full bg-white border border-[#D0D5DD] text-[#101828] text-sm rounded-xl px-3.5 py-2.5 placeholder-slate-400 focus:outline-none focus:border-slate-500 focus:ring-1 focus:ring-slate-500/20 transition-all shadow-sm';

export const AppointmentCustomerModal: React.FC<AppointmentCustomerModalProps> = ({
  open,
  row,
  isSubmitting,
  onClose,
  onSave,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [mulkiyaId, setMulkiyaId] = useState('');

  useEffect(() => {
    if (open && row) {
      const c = row.raw.customer;
      setCustomerName(c?.customer_name ?? '');
      setCustomerPhone(c?.customer_phone_number ?? '');
      setOwnerPhone(c?.owner_phone_number ?? '');
      setMulkiyaId(c?.mulkiya_id ?? '');
    }
  }, [open, row]);

  if (!open || !row) return null;

  const handleSubmit = async () => {
    if (!customerName.trim() || !customerPhone.trim()) {
      toast.error('Customer name and phone number are required.');
      return;
    }
    const payload: UpdateAppointmentPayload = {
      customer_name: customerName.trim(),
      customer_phone: customerPhone.trim(),
      owner_phone: ownerPhone.trim() || undefined,
      mulkiya_id: mulkiyaId.trim() || undefined,
    };
    const ok = await onSave(row.id, payload);
    if (ok) {
      toast.success('Customer details saved.');
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 backdrop-blur-[2px]">
      <div className="bg-white rounded-2xl w-120 p-6 shadow-2xl border border-neutral-100 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between mb-5">
          <div>
            <h3 className="text-[18px] font-bold text-slate-900">Customer Details</h3>
            <p className="text-[13px] text-slate-500 mt-0.5">
              {row.vehicle !== '—' ? `Vehicle ${row.vehicle}` : 'Fill customer information'}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div>
            <label className={fieldLabel}>Customer / Owner Name</label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Ahmed Al Said"
              className={textInput}
              autoFocus
            />
          </div>

          <div>
            <label className={fieldLabel}>Customer / Owner Phone Number</label>
            <input
              type="text"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="+968 91234567"
              className={textInput}
            />
          </div>

          <div>
            <label className={fieldLabel}>Driver Name</label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Ahmed Al Said"
              className={textInput}
              autoFocus
            />
          </div>

          <div>
            <label className={fieldLabel}>Driver Phone</label>
            <input
              type="text"
              value={ownerPhone}
              onChange={(e) => setOwnerPhone(e.target.value)}
              placeholder="+968 91234567"
              className={textInput}
            />
          </div>

          <div>
            <label className={fieldLabel}>Mulkiya ID</label>
            <input
              type="text"
              value={mulkiyaId}
              onChange={(e) => setMulkiyaId(e.target.value)}
              placeholder="10 digits + 1 letter"
              className={textInput}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 mt-6">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-6 py-2.5 border border-slate-300 hover:bg-slate-50 font-semibold text-[14px] text-slate-700 rounded-lg transition-all cursor-pointer disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="px-6 py-2.5 bg-[#1c1c1e] hover:bg-black font-semibold text-[14px] text-white rounded-lg transition-all cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? 'Saving…' : 'Save Details'}
          </button>
        </div>
      </div>
    </div>
  );
};
