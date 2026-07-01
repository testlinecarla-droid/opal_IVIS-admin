'use client';

import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { X } from 'lucide-react';

import { CustomSelect } from '@/components/ui/CustomSelect';
import { masterService } from '@/features/masters/api/masters.api';
import { nowOmanInput, omanInputToISO } from '@/utils/format';
import { getApiErrorMessage } from '@/lib/apiResponse';
import type {
  CreateAppointmentPayload,
  PlateLookupResult,
} from '@/types/appointment.interface';

interface AppointmentWalkInModalProps {
  open: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onCreate: (payload: CreateAppointmentPayload) => Promise<boolean>;
  plateLookup: (plate: string) => Promise<PlateLookupResult | null>;
}

interface Option {
  id: string;
  name: string;
}

const fieldLabel = 'block text-[13px] font-semibold text-slate-700 mb-1.5';
const textInput =
  'w-full bg-white border border-[#D0D5DD] text-[#101828] text-sm rounded-xl px-3.5 py-2.5 placeholder-slate-400 focus:outline-none focus:border-slate-500 focus:ring-1 focus:ring-slate-500/20 transition-all shadow-sm';

export const AppointmentWalkInModal: React.FC<AppointmentWalkInModalProps> = ({
  open,
  isSubmitting,
  onClose,
  onCreate,
  plateLookup,
}) => {
  const [plate, setPlate] = useState('');
  const [vehicleType, setVehicleType] = useState('');
  const [centreId, setCentreId] = useState('');
  const [lineId, setLineId] = useState('');
  const [centres, setCentres] = useState<Option[]>([]);
  const [lines, setLines] = useState<Option[]>([]);
  const [looking, setLooking] = useState(false);

  // Reset the form each time the modal opens.
  useEffect(() => {
    if (open) {
      setPlate('');
      setVehicleType('');
      setCentreId('');
      setLineId('');
      setLines([]);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    masterService.centres
      .getAll({ nonPaginated: true })
      .then((res) => {
        if (!active) return;
        setCentres(
          res.data
            .filter((c) => c.status === 'Active')
            .map((c) => ({ id: c.id, name: c.name })),
        );
      })
      .catch((err) => toast.error(getApiErrorMessage(err, 'Failed to load centres')));
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (!centreId) {
      setLines([]);
      setLineId('');
      return;
    }
    let active = true;
    masterService.lines
      .getAll({ nonPaginated: true, centre_id: centreId })
      .then((res) => {
        if (!active) return;
        setLines(
          res.data
            .filter((l) => l.status === 'Active')
            .map((l) => ({ id: l.id, name: l.name })),
        );
      })
      .catch((err) => toast.error(getApiErrorMessage(err, 'Failed to load lines')));
    return () => {
      active = false;
    };
  }, [centreId]);

  if (!open) return null;

  const handlePlateBlur = async () => {
    const p = plate.trim();
    if (!p) return;
    setLooking(true);
    try {
      const result = await plateLookup(p);
      if (result?.vehicle_type && !vehicleType) {
        setVehicleType(result.vehicle_type);
      }
    } catch {
      // Lookup is best-effort; ignore failures (unknown plate is valid).
    } finally {
      setLooking(false);
    }
  };

  const handleSubmit = async () => {
    if (!plate.trim()) {
      toast.error('Plate number is required.');
      return;
    }
    const payload: CreateAppointmentPayload = {
      plate_number: plate.trim(),
      vehicle_type: vehicleType.trim() || undefined,
      centre_id: centreId || undefined,
      line_id: lineId || undefined,
      booking_type: 'Walk-in',
      appointment_at: omanInputToISO(nowOmanInput()),
    };
    const ok = await onCreate(payload);
    if (ok) {
      toast.success('Walk-in appointment created. Add customer details to continue.');
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 backdrop-blur-[2px]">
      <div className="bg-white rounded-2xl w-[30rem] p-6 shadow-2xl border border-neutral-100 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between mb-5">
          <div>
            <h3 className="text-[18px] font-bold text-slate-900">New Walk-in</h3>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Register the vehicle. Customer details are added next.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col gap-4">
          <div>
            <label className={fieldLabel}>Plate Number</label>
            <input
              type="text"
              value={plate}
              onChange={(e) => setPlate(e.target.value)}
              onBlur={handlePlateBlur}
              placeholder="e.g. 5876 FR"
              className={textInput}
              autoFocus
            />
            {looking && <p className="text-[12px] text-slate-400 mt-1">Looking up vehicle…</p>}
          </div>

          <div>
            <label className={fieldLabel}>Vehicle Type</label>
            <input
              type="text"
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value)}
              placeholder="e.g. Sedan"
              className={textInput}
            />
          </div>

          <div>
            <label className={fieldLabel}>Centre</label>
            <CustomSelect
              label="Select centre"
              value={centreId}
              onChange={setCentreId}
              options={centres.map((c) => ({ label: c.name, value: c.id }))}
            />
          </div>

          <div>
            <label className={fieldLabel}>Line</label>
            <CustomSelect
              label={centreId ? 'Select line' : 'Select a centre first'}
              value={lineId}
              onChange={setLineId}
              disabled={!centreId}
              options={lines.map((l) => ({ label: l.name, value: l.id }))}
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
            {isSubmitting ? 'Creating…' : 'Create Walk-in'}
          </button>
        </div>
      </div>
    </div>
  );
};
