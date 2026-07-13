'use client';

import { toast } from 'sonner';
import { AlertTriangle } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

import type { AppointmentListRow } from '@/features/appointments/types';
import type { UpdateAppointmentPayload } from '@/types/appointment.interface';
import { isValidMulkiyaId } from '@/utils/validators';

interface AppointmentCustomerModalProps {
  open: boolean;
  row: AppointmentListRow | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSave: (id: string, payload: UpdateAppointmentPayload) => Promise<{ ok: boolean; error?: string }>;
}

const fieldLabel = 'block text-[13px] font-semibold text-slate-700 mb-1.5';
const baseInput =
  'w-full bg-white border text-[#101828] text-sm rounded-xl px-3.5 py-2.5 placeholder-slate-400 focus:outline-none focus:ring-1 transition-all shadow-sm';
const okInput = 'border-[#D0D5DD] focus:border-slate-500 focus:ring-slate-500/20';
const errInput = 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20';

const Req = () => <span className="text-rose-500">*</span>;

export const AppointmentCustomerModal: React.FC<AppointmentCustomerModalProps> = ({
  open,
  row,
  isSubmitting,
  onClose,
  onSave,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [mulkiyaId, setMulkiyaId] = useState('');
  // Tracks whether the operator edited the driver name manually. Until then the
  // driver name mirrors the customer/owner name.
  const [driverNameEdited, setDriverNameEdited] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  useEffect(() => {
    if (open && row) {
      const c = row.raw.customer;
      const owner = c?.owner_name ?? '';
      const drv = c?.driver_name ?? '';
      setCustomerName(owner);
      setCustomerPhone(c?.owner_phone_number ?? '');
      setDriverName(drv || owner);
      setDriverPhone(c?.driver_phone_number ?? '');
      setMulkiyaId(c?.mulkiya_id ?? '');
      // If a distinct driver name already exists, treat it as manually set.
      setDriverNameEdited(!!drv && drv !== owner);
      setShowErrors(false);
    }
  }, [open, row]);

  // #2 — customer/owner name auto-populates driver name until it's edited by hand.
  const handleCustomerName = (value: string) => {
    setCustomerName(value);
    if (!driverNameEdited) setDriverName(value);
  };
  const handleDriverName = (value: string) => {
    setDriverName(value);
    setDriverNameEdited(true);
  };

  const mulkiyaInvalid = mulkiyaId.trim().length > 0 && !isValidMulkiyaId(mulkiyaId);

  const missing = useMemo(
    () => ({
      customerName: !customerName.trim(),
      customerPhone: !customerPhone.trim(),
      driverName: !driverName.trim(),
      driverPhone: !driverPhone.trim(),
      mulkiyaId: !mulkiyaId.trim() || !isValidMulkiyaId(mulkiyaId),
    }),
    [customerName, customerPhone, driverName, driverPhone, mulkiyaId],
  );

  if (!open || !row) return null;

  const cls = (isMissing: boolean) => `${baseInput} ${showErrors && isMissing ? errInput : okInput}`;

  const handleSubmit = async () => {
    if (Object.values(missing).some(Boolean)) {
      setShowErrors(true);
      if (mulkiyaInvalid) {
        toast.error('Mulkiya ID must be 11 characters: 10 digits and 1 letter.');
      } else {
        toast.error('Please fill all required fields.');
      }
      return;
    }
    const payload: UpdateAppointmentPayload = {
      customer_name: customerName.trim(),
      customer_phone: customerPhone.trim(),
      driver_name: driverName.trim(),
      driver_phone: driverPhone.trim(),
      mulkiya_id: mulkiyaId.trim(),
    };
    const res = await onSave(row.id, payload);
    if (res.ok) {
      toast.success('Customer details saved.');
      onClose();
    } else {
      toast.error(res.error || 'Failed to save customer details.');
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

        {showErrors && Object.values(missing).some(Boolean) && (
          <div className="flex items-center gap-2 mb-4 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[12.5px] font-medium text-amber-700">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Some required details are missing — please complete the highlighted fields.
          </div>
        )}

        <div className="flex flex-col gap-4">
          <div>
            <label className={fieldLabel}>Customer / Owner Name <Req /></label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => handleCustomerName(e.target.value)}
              placeholder="e.g. Ahmed Al Said"
              className={cls(missing.customerName)}
              autoFocus
            />
          </div>

          <div>
            <label className={fieldLabel}>Customer / Owner Phone Number <Req /></label>
            <input
              type="text"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="+968 91234567"
              className={cls(missing.customerPhone)}
            />
          </div>

          <div>
            <label className={fieldLabel}>Driver Name <Req /></label>
            <input
              type="text"
              value={driverName}
              onChange={(e) => handleDriverName(e.target.value)}
              placeholder="e.g. Ahmed Al Said"
              className={cls(missing.driverName)}
            />
          </div>

          <div>
            <label className={fieldLabel}>Driver Phone <Req /></label>
            <input
              type="text"
              value={driverPhone}
              onChange={(e) => setDriverPhone(e.target.value)}
              placeholder="+968 91234567"
              className={cls(missing.driverPhone)}
            />
          </div>

          <div>
            <label className={fieldLabel}>Mulkiya ID <Req /></label>
            <input
              type="text"
              value={mulkiyaId}
              onChange={(e) => setMulkiyaId(e.target.value.slice(0, 11))}
              placeholder="10 digits + 1 letter"
              maxLength={11}
              className={cls(missing.mulkiyaId)}
            />
            {showErrors && mulkiyaInvalid && (
              <p className="mt-1 text-[12px] text-rose-500">
                Must be 11 characters: 10 digits and 1 letter.
              </p>
            )}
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
