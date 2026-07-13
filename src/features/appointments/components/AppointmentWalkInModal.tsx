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

const fieldLabel = 'block text-[13px] font-semibold text-slate-700 mb-1';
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
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [plateColor, setPlateColor] = useState('');
  const [vehicleType, setVehicleType] = useState('');
  const [chargeCategoryId, setChargeCategoryId] = useState('');
  const [chassisNo, setChassisNo] = useState('');
  const [mulkiyaId, setMulkiyaId] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [centreId, setCentreId] = useState('');
  const [lineId, setLineId] = useState('');

  const [centres, setCentres] = useState<Option[]>([]);
  const [lines, setLines] = useState<Option[]>([]);
  const [chargeCategories, setChargeCategories] = useState<{ label: string; value: string }[]>([]);
  const [vehicleTypes, setVehicleTypes] = useState<{ label: string; value: string }[]>([]);
  const [looking, setLooking] = useState(false);

  // Reset the form each time the modal opens.
  useEffect(() => {
    if (open) {
      setPlate('');
      setCustomerName('');
      setCustomerPhone('');
      setOwnerName('');
      setPlateColor('');
      setVehicleType('');
      setChargeCategoryId('');
      setChassisNo('');
      setMulkiyaId('');
      setDriverPhone('');
      setCentreId('');
      setLineId('');
      setLines([]);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let active = true;

    // Load centres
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

    // Load charge categories
    masterService.chargeCategories
      .getAll({ limit: 1000 })
      .then((res) => {
        if (!active) return;
        setChargeCategories(
          res.data
            .filter((cc) => cc.status === 'Active')
            .map((cc) => ({
              label: `${cc.vehicle_weight}${cc.engine_capacity ? ' - ' + cc.engine_capacity : ''}`,
              value: cc.id,
            })),
        );
      })
      .catch((err) => toast.error(getApiErrorMessage(err, 'Failed to load charge categories')));

    // Load charges to get vehicle types
    masterService.charges
      .getAll({ limit: 1000 })
      .then((res) => {
        if (!active) return;
        const types = Array.from(new Set(res.data.map((c) => c.vehicle_type).filter(Boolean)));
        setVehicleTypes(types.map((type) => ({ label: type, value: type })));
      })
      .catch((err) => toast.error(getApiErrorMessage(err, 'Failed to load vehicle types')));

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
      if (result) {
        if (result.customer_name && !customerName) setCustomerName(result.customer_name);
        if (result.customer_phone && !customerPhone) setCustomerPhone(result.customer_phone);
        if (result.owner_name && !ownerName) setOwnerName(result.owner_name);
        if (result.plate_color && !plateColor) setPlateColor(result.plate_color);
        if (result.vehicle_type && !vehicleType) setVehicleType(result.vehicle_type);
        if (result.charge_category_id && !chargeCategoryId) setChargeCategoryId(result.charge_category_id);
        if (result.chassis_no && !chassisNo) setChassisNo(result.chassis_no);
        if (result.owner_phone && !driverPhone) setDriverPhone(result.owner_phone);
      }
    } catch {
      // Lookup is best-effort; ignore failures (unknown plate is valid).
    } finally {
      setLooking(false);
    }
  };

  const handleSubmit = async () => {
    const customerNameTrimmed = customerName.trim();
    if (!customerNameTrimmed) {
      toast.error('Customer name is required.');
      return;
    }
    const nameRegex = /^[A-Za-z\s.'-]+$/;
    if (!nameRegex.test(customerNameTrimmed)) {
      toast.error('Customer name must contain letters only.');
      return;
    }

    const customerPhoneTrimmed = customerPhone.trim();
    if (!customerPhoneTrimmed) {
      toast.error('Phone number is required.');
      return;
    }
    const phoneRegex = /^\d{8}$/;
    if (!phoneRegex.test(customerPhoneTrimmed)) {
      toast.error('Phone number must be exactly 8 digits (e.g. 91234567).');
      return;
    }

    const ownerNameTrimmed = ownerName.trim();
    if (!ownerNameTrimmed) {
      toast.error('Owner name is required.');
      return;
    }
    if (!nameRegex.test(ownerNameTrimmed)) {
      toast.error('Owner name must contain letters only.');
      return;
    }

    const plateTrimmed = plate.trim();
    if (!plateTrimmed) {
      toast.error('Plate number is required.');
      return;
    }

    const plateColorTrimmed = plateColor.trim();
    if (!plateColorTrimmed) {
      toast.error('Plate colour is required.');
      return;
    }

    if (!vehicleType) {
      toast.error('Vehicle type is required.');
      return;
    }

    if (!chargeCategoryId) {
      toast.error('Vehicle category is required.');
      return;
    }

    const chassisNoTrimmed = chassisNo.trim();
    if (!chassisNoTrimmed) {
      toast.error('Chassis / VIN No is required.');
      return;
    }
    const vinRegex = /^[A-Za-z0-9]{17}$/;
    if (!vinRegex.test(chassisNoTrimmed)) {
      toast.error('Chassis number must be a 17-character VIN.');
      return;
    }

    const mulkiyaIdTrimmed = mulkiyaId.trim();
    if (!mulkiyaIdTrimmed) {
      toast.error('Mulkiya ID is required.');
      return;
    }
    const mulkiyaRegex = /^\d{10}[A-Za-z]$/;
    if (!mulkiyaRegex.test(mulkiyaIdTrimmed)) {
      toast.error('Mulkiya ID must have 10 digits and 1 letter (e.g. 1234567890A).');
      return;
    }

    const driverPhoneTrimmed = driverPhone.trim();
    if (driverPhoneTrimmed) {
      const phoneRegex = /^\d{8}$/;
      if (!phoneRegex.test(driverPhoneTrimmed)) {
        toast.error('Driver phone number must be exactly 8 digits (e.g. 91234567).');
        return;
      }
    }

    if (!centreId) {
      toast.error('Centre allocation is required.');
      return;
    }
    if (!lineId) {
      toast.error('Line allocation is required.');
      return;
    }

    const payload: CreateAppointmentPayload = {
      plate_number: plateTrimmed,
      customer_name: customerNameTrimmed,
      customer_phone: customerPhoneTrimmed,
      owner_name: ownerNameTrimmed,
      plate_color: plateColorTrimmed,
      vehicle_type: vehicleType,
      charge_category_id: chargeCategoryId,
      chassis_no: chassisNoTrimmed,
      mulkiya_id: mulkiyaIdTrimmed,
      driver_phone: driverPhoneTrimmed || undefined,
      centre_id: centreId || undefined,
      line_id: lineId || undefined,
      booking_type: 'Walk-in',
      appointment_at: omanInputToISO(nowOmanInput()),
    };

    const ok = await onCreate(payload);
    if (ok) {
      toast.success('Walk-in appointment created successfully.');
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/45 flex items-center justify-center z-50 backdrop-blur-[2px]">
      <div className="bg-white rounded-xl w-[36rem] shadow-[4px_4px_0px_0px_#D6D6D6] border border-neutral-200 max-h-[92vh] overflow-hidden flex flex-col text-left animate-fadeInFast">
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between pb-3 border-b border-neutral-100">
            <div>
              <h3 className="text-[17px] font-bold text-slate-900">New Walk-in Entry</h3>
              <p className="text-[12.5px] text-slate-500 mt-0.5 font-medium">
                Manual Creation (Without Camera)
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-700 cursor-pointer p-1.5 rounded-lg hover:bg-slate-100 transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form Body */}
          <div className="space-y-4">
            {/* Section 1: Customer Details */}
            <div>
              <h4 className="text-[12px] font-bold text-slate-400 uppercase tracking-wider mb-2">Customer Information</h4>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                <div>
                  <label className={fieldLabel}>Customer Name <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value.replace(/[^A-Za-z\s.'-]/g, ''))}
                    placeholder="Enter name"
                    className={textInput}
                    required
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Phone Number <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    value={customerPhone}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '');
                      if (val.length <= 8) {
                        setCustomerPhone(val);
                      }
                    }}
                    placeholder="Enter phone"
                    className={textInput}
                    required
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Owner Name <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value.replace(/[^A-Za-z\s.'-]/g, ''))}
                    placeholder="Enter owner name"
                    className={textInput}
                    required
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Driver Phone</label>
                  <input
                    type="text"
                    value={driverPhone}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '');
                      if (val.length <= 8) {
                        setDriverPhone(val);
                      }
                    }}
                    placeholder="Enter driver phone"
                    className={textInput}
                  />
                </div>
              </div>
            </div>

            <hr className="border-neutral-100" />

            {/* Section 2: Vehicle Details */}
            <div>
              <h4 className="text-[12px] font-bold text-slate-400 uppercase tracking-wider mb-2">Vehicle Details</h4>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                <div>
                  <label className={fieldLabel}>Plate Number <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    value={plate}
                    onChange={(e) => setPlate(e.target.value)}
                    onBlur={handlePlateBlur}
                    placeholder="e.g. 5876 FR"
                    className={textInput}
                    required
                  />
                  {looking && <p className="text-[11.5px] text-slate-400 mt-1 animate-pulse">Looking up vehicle details...</p>}
                </div>

                <div>
                  <label className={fieldLabel}>Plate Colour <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    value={plateColor}
                    onChange={(e) => setPlateColor(e.target.value.replace(/[^A-Za-z\s]/g, ''))}
                    placeholder="Enter plate color"
                    className={textInput}
                    required
                  />
                </div>

                <div>
                  <label className={fieldLabel}>Vehicle Type <span className="text-red-500">*</span></label>
                  <CustomSelect
                    label="Select vehicle type"
                    value={vehicleType}
                    onChange={setVehicleType}
                    options={vehicleTypes}
                  />
                </div>

                <div>
                  <label className={fieldLabel}>Vehicle Category <span className="text-red-500">*</span></label>
                  <CustomSelect
                    label="Select category"
                    value={chargeCategoryId}
                    onChange={setChargeCategoryId}
                    options={chargeCategories}
                  />
                </div>

                <div>
                  <label className={fieldLabel}>Chassis / VIN No (ROP) <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    value={chassisNo}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^A-Za-z0-9]/g, '');
                      if (val.length <= 17) {
                        setChassisNo(val.toUpperCase());
                      }
                    }}
                    placeholder="Enter chassis number"
                    className={textInput}
                    required
                  />
                </div>

                <div>
                  <label className={fieldLabel}>Mulkiya ID <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    value={mulkiyaId}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^A-Za-z0-9]/g, '');
                      if (val.length <= 11) {
                        setMulkiyaId(val.toUpperCase());
                      }
                    }}
                    placeholder="Enter Mulkiya ID"
                    className={textInput}
                    required
                  />
                </div>
              </div>
            </div>

            <hr className="border-neutral-100" />

            {/* Section 3: Allocation */}
            <div>
              <h4 className="text-[12px] font-bold text-slate-400 uppercase tracking-wider mb-2">Service & Lane Allocation</h4>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                <div>
                  <label className={fieldLabel}>Centre <span className="text-red-500">*</span></label>
                  <CustomSelect
                    label="Select centre"
                    value={centreId}
                    onChange={setCentreId}
                    options={centres.map((c) => ({ label: c.name, value: c.id }))}
                  />
                </div>

                <div>
                  <label className={fieldLabel}>Line <span className="text-red-500">*</span></label>
                  <CustomSelect
                    label={centreId ? 'Select line' : 'Select centre first'}
                    value={lineId}
                    onChange={setLineId}
                    disabled={!centreId}
                    options={lines.map((l) => ({ label: l.name, value: l.id }))}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="pt-4 border-t border-neutral-100 flex items-center justify-end gap-3 bg-white">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-5 py-2.5 border border-slate-300 hover:bg-slate-50 font-semibold text-[13.5px] text-slate-700 rounded-xl transition-all cursor-pointer disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="px-5 py-2.5 bg-[#1c1c1e] hover:bg-black font-semibold text-[13.5px] text-white rounded-xl transition-all cursor-pointer disabled:opacity-60 shadow-sm"
            >
              {isSubmitting ? 'Creating…' : 'Create Walk-in'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
