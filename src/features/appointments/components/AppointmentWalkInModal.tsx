'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { X, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

import { CustomSelect } from '@/components/ui/CustomSelect';
import { masterService } from '@/features/masters/api/masters.api';
import { nowOmanInput, omanInputToISO } from '@/utils/format';
import { getApiErrorMessage } from '@/lib/apiResponse';
import type {
  CreateAppointmentPayload,
  PlateLookupResult,
} from '@/types/appointment.interface';
import type { ApiCharge } from '@/types/charge.interface';

interface AppointmentWalkInModalProps {
  open: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onCreate: (payload: CreateAppointmentPayload) => Promise<boolean>;
  plateLookup: (plate: string) => Promise<PlateLookupResult | null>;
}

const fieldLabel = 'block text-[13px] font-semibold text-slate-700 mb-1';
const textInput =
  'w-full bg-white border border-[#D0D5DD] text-[#101828] text-sm rounded-xl px-3.5 py-2.5 placeholder-slate-400 focus:outline-none focus:border-slate-500 focus:ring-1 focus:ring-slate-500/20 transition-all shadow-sm';

const slideVariants = {
  enter: (dir: 'forward' | 'backward') => ({
    x: dir === 'forward' ? 24 : -24,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (dir: 'forward' | 'backward') => ({
    x: dir === 'forward' ? -24 : 24,
    opacity: 0,
  }),
};

export const AppointmentWalkInModal: React.FC<AppointmentWalkInModalProps> = ({
  open,
  isSubmitting,
  onClose,
  onCreate,
  plateLookup,
}) => {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const [plate, setPlate] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [plateColor, setPlateColor] = useState('');
  const [vehicleColor, setVehicleColor] = useState('');
  const [plateType, setPlateType] = useState('');
  const [vehicleType, setVehicleType] = useState('');
  const [chargeCategoryId, setChargeCategoryId] = useState('');
  const [chassisNo, setChassisNo] = useState('');
  const [mulkiyaId, setMulkiyaId] = useState('');
  const [driverPhone, setDriverPhone] = useState('');

  const [allCharges, setAllCharges] = useState<ApiCharge[]>([]);
  const [chargeCategories, setChargeCategories] = useState<{ label: string; value: string }[]>([]);
  const [plateFile, setPlateFile] = useState<File | null>(null);
  const [sceneFile, setSceneFile] = useState<File | null>(null);
  const plateInputRef = useRef<HTMLInputElement>(null);
  const sceneInputRef = useRef<HTMLInputElement>(null);

  const platePreview = useMemo(
    () => (plateFile ? URL.createObjectURL(plateFile) : undefined),
    [plateFile],
  );
  const scenePreview = useMemo(
    () => (sceneFile ? URL.createObjectURL(sceneFile) : undefined),
    [sceneFile],
  );
  const [vehicleTypes, setVehicleTypes] = useState<{ label: string; value: string }[]>([]);
  const [looking, setLooking] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentSuccessResolved, setPaymentSuccessResolved] = useState(false);

  // Reset the form each time the modal opens.
  useEffect(() => {
    if (open) {
      setCurrentStep(1);
      setDirection('forward');
      setPlate('');
      setCustomerName('');
      setCustomerPhone('');
      setOwnerName('');
      setPlateColor('');
      setVehicleColor('');
      setPlateType('');
      setPlateFile(null);
      setSceneFile(null);
      setVehicleType('');
      setChargeCategoryId('');
      setChassisNo('');
      setMulkiyaId('');
      setDriverPhone('');
      setIsProcessingPayment(false);
      setPaymentSuccessResolved(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let active = true;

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

    // Load charges
    masterService.charges
      .getAll({ limit: 1000 })
      .then((res) => {
        if (!active) return;
        setAllCharges(res.data.filter((c) => c.status === 'Active'));
        const types = Array.from(new Set(res.data.map((c) => c.vehicle_type).filter(Boolean)));
        setVehicleTypes(types.map((type) => ({ label: type, value: type })));
      })
      .catch((err) => toast.error(getApiErrorMessage(err, 'Failed to load vehicle types')));

    return () => {
      active = false;
    };
  }, [open]);

  const selectedCharge = useMemo(() => {
    return allCharges.find(
      (c) => c.vehicle_type === vehicleType && c.charge_category_id === chargeCategoryId
    );
  }, [allCharges, vehicleType, chargeCategoryId]);

  const categoryLabel = useMemo(() => {
    return chargeCategories.find((cc) => cc.value === chargeCategoryId)?.label ?? '—';
  }, [chargeCategories, chargeCategoryId]);

  const getInvoiceDate = () => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const d = new Date();
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  };

  const formatOMR = (val?: number | string) => {
    if (val == null) return '0.000 OMR';
    const num = typeof val === 'number' ? val : parseFloat(val);
    return isNaN(num) ? '0.000 OMR' : `${num.toFixed(3)} OMR`;
  };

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

  // Step 1: Vehicle Details
  const validateStep1 = (): boolean => {
    const plateTrimmed = plate.trim();
    if (!plateTrimmed) {
      toast.error('Plate number is required.');
      return false;
    }
    const plateColorTrimmed = plateColor.trim();
    if (!plateColorTrimmed) {
      toast.error('Plate colour is required.');
      return false;
    }
    if (!vehicleType) {
      toast.error('Vehicle type is required.');
      return false;
    }
    if (!chargeCategoryId) {
      toast.error('Vehicle category is required.');
      return false;
    }
    return true;
  };

  // Step 2: Customer Details
  const validateStep2 = (): boolean => {
    const customerNameTrimmed = customerName.trim();
    if (!customerNameTrimmed) {
      toast.error('Customer name is required.');
      return false;
    }
    const nameRegex = /^[A-Za-z\s.'-]+$/;
    if (!nameRegex.test(customerNameTrimmed)) {
      toast.error('Customer name must contain letters only.');
      return false;
    }

    const customerPhoneTrimmed = customerPhone.trim();
    if (!customerPhoneTrimmed) {
      toast.error('Phone number is required.');
      return false;
    }
    const phoneRegex = /^\d{8}$/;
    if (!phoneRegex.test(customerPhoneTrimmed)) {
      toast.error('Phone number must be exactly 8 digits (e.g. 91234567).');
      return false;
    }

    const ownerNameTrimmed = ownerName.trim();
    if (!ownerNameTrimmed) {
      toast.error('Owner name is required.');
      return false;
    }
    if (!nameRegex.test(ownerNameTrimmed)) {
      toast.error('Owner name must contain letters only.');
      return false;
    }

    const driverPhoneTrimmed = driverPhone.trim();
    if (driverPhoneTrimmed) {
      const driverPhoneRegex = /^\d{8}$/;
      if (!driverPhoneRegex.test(driverPhoneTrimmed)) {
        toast.error('Driver phone number must be exactly 8 digits (e.g. 91234567).');
        return false;
      }
    }

    const mulkiyaIdTrimmed = mulkiyaId.trim();
    if (!mulkiyaIdTrimmed) {
      toast.error('Mulkiya ID is required.');
      return false;
    }
    const mulkiyaRegex = /^\d{10}[A-Za-z]$/;
    if (!mulkiyaRegex.test(mulkiyaIdTrimmed)) {
      toast.error('Mulkiya ID must have 10 digits and 1 letter (e.g. 1234567890A).');
      return false;
    }

    return true;
  };

  const validateStep3 = (): boolean => {
    return true;
  };

  const getCircleClasses = (stepNumber: number) => {
    const isCompleted = currentStep > stepNumber;
    const isActive = currentStep === stepNumber;

    if (isCompleted) {
      return 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-600';
    }
    if (isActive) {
      return 'bg-slate-900 text-white shadow-sm ring-2 ring-slate-900';
    }
    return 'bg-slate-200 text-slate-500 ring-2 ring-slate-200';
  };

  const getLabelClasses = (stepNumber: number) => {
    const isCompleted = currentStep > stepNumber;
    const isActive = currentStep === stepNumber;

    if (isCompleted) {
      return 'text-emerald-700 font-bold';
    }
    if (isActive) {
      return 'text-slate-800 font-bold';
    }
    return 'text-slate-400 font-semibold';
  };

  const handleSubmit = async () => {
    if (!validateStep1() || !validateStep2() || !validateStep3()) {
      return;
    }

    const payload: CreateAppointmentPayload = {
      plate_number: plate.trim(),
      customer_name: customerName.trim(),
      customer_phone: customerPhone.trim(),
      owner_name: ownerName.trim(),
      plate_color: plateColor.trim(),
      vehicle_type: vehicleType,
      charge_category_id: chargeCategoryId,
      chassis_no: chassisNo.trim(),
      mulkiya_id: mulkiyaId.trim(),
      driver_phone: driverPhone.trim() || undefined,
      booking_type: 'Walk-in',
      amount: selectedCharge?.grand_total,
      appointment_at: omanInputToISO(nowOmanInput()),
    };

    const ok = await onCreate(payload);
    if (ok) {
      toast.success('Walk-in appointment created successfully.');
      setDirection('forward');
      setCurrentStep(4);
      setIsProcessingPayment(true);
      setPaymentSuccessResolved(false);

      // Transition to success screen after progress line finishes (3.5s)
      setTimeout(() => {
        setIsProcessingPayment(false);
        setPaymentSuccessResolved(true);
      }, 3500);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/45 flex items-center justify-center z-50 backdrop-blur-[2px]">
      <div className="bg-white rounded-xl w-[54rem] shadow-[4px_4px_0px_0px_#D6D6D6] border border-neutral-200 max-h-[92vh] overflow-hidden flex flex-col text-left animate-fadeInFast">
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
              disabled={isProcessingPayment}
              className="text-slate-400 hover:text-slate-700 cursor-pointer p-1.5 rounded-lg hover:bg-slate-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Stepper Progress Indicator */}
          <div className="relative select-none bg-slate-50/70 p-4 pb-3 rounded-xl border border-slate-100/80">
            {/* Progress Lines Background */}
            <div className="absolute top-[32px] left-[8%] right-[8%] h-[3px] bg-slate-200 rounded-full overflow-hidden flex">
              {/* Line 1 (Step 1 -> Step 2) */}
              <div className="w-1/3 h-full relative">
                <motion.div
                  className="absolute h-full left-0 bg-emerald-600 rounded-full"
                  initial={false}
                  animate={{ width: currentStep > 1 ? '100%' : '0%' }}
                  transition={{ duration: 0.3, ease: 'easeInOut' }}
                />
              </div>
              {/* Line 2 (Step 2 -> Step 3) */}
              <div className="w-1/3 h-full relative">
                <motion.div
                  className="absolute h-full left-0 bg-emerald-600 rounded-full"
                  initial={false}
                  animate={{ width: currentStep > 2 ? '100%' : '0%' }}
                  transition={{ duration: 0.3, ease: 'easeInOut' }}
                />
              </div>
              {/* Line 3 (Step 3 -> Step 4) */}
              <div className="w-1/3 h-full relative">
                <motion.div
                  className="absolute h-full left-0 bg-emerald-600 rounded-full"
                  initial={false}
                  animate={{ width: currentStep > 3 ? '100%' : '0%' }}
                  transition={{ duration: currentStep > 3 ? 3.5 : 0.3, ease: 'linear' }}
                />
              </div>
            </div>

            {/* Steps Containers */}
            <div className="relative flex justify-between">
              {/* Step 1 */}
              <div className="flex flex-col items-center w-[20%] text-center">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 relative z-10 border-2 border-white ${getCircleClasses(1)}`}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {currentStep > 1 ? (
                      <motion.div
                        key="check1"
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0, opacity: 0 }}
                        transition={{ duration: 0.15 }}
                      >
                        <Check className="w-3.5 h-3.5 text-white stroke-[3.5]" />
                      </motion.div>
                    ) : (
                      <motion.span
                        key="num1"
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0, opacity: 0 }}
                        transition={{ duration: 0.15 }}
                      >
                        1
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                <span className={`text-[12px] mt-2 transition-colors duration-300 ${getLabelClasses(1)}`}>
                  Vehicle
                </span>
              </div>

              {/* Step 2 */}
              <div className="flex flex-col items-center w-[20%] text-center">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 relative z-10 border-2 border-white ${getCircleClasses(2)}`}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {currentStep > 2 ? (
                      <motion.div
                        key="check2"
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0, opacity: 0 }}
                        transition={{ duration: 0.15 }}
                      >
                        <Check className="w-3.5 h-3.5 text-white stroke-[3.5]" />
                      </motion.div>
                    ) : (
                      <motion.span
                        key="num2"
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0, opacity: 0 }}
                        transition={{ duration: 0.15 }}
                      >
                        2
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                <span className={`text-[12px] mt-2 transition-colors duration-300 ${getLabelClasses(2)}`}>
                  Customer
                </span>
              </div>

              {/* Step 3 */}
              <div className="flex flex-col items-center w-[20%] text-center">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 relative z-10 border-2 border-white ${getCircleClasses(3)}`}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {currentStep > 3 ? (
                      <motion.div
                        key="check3"
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0, opacity: 0 }}
                        transition={{ duration: 0.15 }}
                      >
                        <Check className="w-3.5 h-3.5 text-white stroke-[3.5]" />
                      </motion.div>
                    ) : (
                      <motion.span
                        key="num3"
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0, opacity: 0 }}
                        transition={{ duration: 0.15 }}
                      >
                        3
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                <span className={`text-[12px] mt-2 transition-colors duration-300 ${getLabelClasses(3)}`}>
                  Payment
                </span>
              </div>

              {/* Step 4 */}
              <div className="flex flex-col items-center w-[20%] text-center">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 relative z-10 border-2 border-white ${
                    paymentSuccessResolved ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-600' : getCircleClasses(4)
                  }`}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {paymentSuccessResolved ? (
                      <motion.div
                        key="check4"
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0, opacity: 0 }}
                        transition={{ duration: 0.15 }}
                      >
                        <Check className="w-3.5 h-3.5 text-white stroke-[3.5]" />
                      </motion.div>
                    ) : (
                      <motion.span
                        key="num4"
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0, opacity: 0 }}
                        transition={{ duration: 0.15 }}
                      >
                        4
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                <span className={`text-[12px] mt-2 transition-colors duration-300 ${paymentSuccessResolved ? 'text-emerald-700 font-bold' : getLabelClasses(4)}`}>
                  Booked
                </span>
              </div>
            </div>
          </div>

          {/* Form Body */}
          <div className="min-h-[16rem] relative overflow-hidden px-0.5">
            <AnimatePresence mode="wait" initial={false}>
              {/* Step 1: Vehicle Details */}
              {currentStep === 1 && (
                <motion.div
                  key="step1"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.22, ease: 'easeInOut' }}
                  className="space-y-4"
                >
                  <h4 className="text-[12px] font-bold text-slate-400 uppercase tracking-wider mb-3">Vehicle Details</h4>
                  <div className="grid grid-cols-3 gap-x-4 gap-y-3.5">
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
                        placeholder="e.g. White"
                        className={textInput}
                        required
                      />
                    </div>

                    <div>
                      <label className={fieldLabel}>Vehicle Color</label>
                      <input
                        type="text"
                        value={vehicleColor}
                        onChange={(e) => setVehicleColor(e.target.value.replace(/[^A-Za-z\s]/g, ''))}
                        placeholder="e.g. Black"
                        className={textInput}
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
                      <label className={fieldLabel}>Plate Type</label>
                      <input
                        type="text"
                        value={plateType}
                        onChange={(e) => setPlateType(e.target.value.replace(/[^A-Za-z0-9\s]/g, ''))}
                        placeholder="e.g. Private"
                        className={textInput}
                      />
                    </div>

                    {/* Plate Image + Scene Image */}
                    <div className="col-span-3 grid grid-cols-2 gap-3 pt-1">
                      {/* Plate Image */}
                      <div className="text-left">
                        <label className={fieldLabel}>Plate Image</label>
                        {platePreview ? (
                          <div className="relative group">
                            <img src={platePreview} alt="Plate" className="h-28 w-full rounded-[10px] border border-neutral-300 object-cover" />
                            <button type="button" onClick={() => setPlateFile(null)} className="absolute right-1.5 top-1.5 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-black/80">Remove</button>
                          </div>
                        ) : (
                          <button type="button" onClick={() => plateInputRef.current?.click()} className="flex h-28 w-full flex-col items-center justify-center gap-1 rounded-[10px] border border-dashed border-neutral-300 bg-neutral-50 text-neutral-400 hover:border-slate-400 hover:text-slate-500 transition-colors">
                            <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5l4.5-4.5a2 2 0 012.8 0L15 16.5m-2-2l1.5-1.5a2 2 0 012.8 0L21 16M5 21h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
                            <span className="text-[12px] font-medium">Upload image</span>
                          </button>
                        )}
                        <input ref={plateInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) setPlateFile(f); e.target.value = ''; }} />
                      </div>

                      {/* Scene Image */}
                      <div className="text-left">
                        <label className={fieldLabel}>Scene Image</label>
                        {scenePreview ? (
                          <div className="relative group">
                            <img src={scenePreview} alt="Scene" className="h-28 w-full rounded-[10px] border border-neutral-300 object-cover" />
                            <button type="button" onClick={() => setSceneFile(null)} className="absolute right-1.5 top-1.5 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-black/80">Remove</button>
                          </div>
                        ) : (
                          <button type="button" onClick={() => sceneInputRef.current?.click()} className="flex h-28 w-full flex-col items-center justify-center gap-1 rounded-[10px] border border-dashed border-neutral-300 bg-neutral-50 text-neutral-400 hover:border-slate-400 hover:text-slate-500 transition-colors">
                            <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5l4.5-4.5a2 2 0 012.8 0L15 16.5m-2-2l1.5-1.5a2 2 0 012.8 0L21 16M5 21h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
                            <span className="text-[12px] font-medium">Upload image</span>
                          </button>
                        )}
                        <input ref={sceneInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) setSceneFile(f); e.target.value = ''; }} />
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Step 2: Customer Details */}
              {currentStep === 2 && (
                <motion.div
                  key="step2"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.22, ease: 'easeInOut' }}
                  className="space-y-4"
                >
                  {/* Prefilled Vehicle Context Block */}
                  <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 space-y-3">
                    <h5 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Vehicle Context (Prefetched)</h5>
                    <div className="grid grid-cols-3 gap-x-4 gap-y-3.5">
                      <div>
                        <label className={fieldLabel}>Plate Number</label>
                        <input
                          type="text"
                          value={plate.toUpperCase()}
                          disabled
                          className="w-full bg-white border border-slate-200 text-slate-500 text-sm rounded-xl px-3.5 py-2.5 cursor-not-allowed shadow-sm select-none font-semibold"
                        />
                      </div>

                      <div>
                        <label className={fieldLabel}>Vehicle Type</label>
                        <input
                          type="text"
                          value={vehicleType}
                          disabled
                          className="w-full bg-white border border-slate-200 text-slate-500 text-sm rounded-xl px-3.5 py-2.5 cursor-not-allowed shadow-sm select-none font-semibold"
                        />
                      </div>

                      <div>
                        <label className={fieldLabel}>Chassis / VIN No (ROP)</label>
                        <input
                          type="text"
                          value={chassisNo}
                          disabled
                          placeholder="Chassis / VIN (from ROP)"
                          className="w-full bg-white border border-slate-200 text-slate-500 text-sm rounded-xl px-3.5 py-2.5 cursor-not-allowed shadow-sm select-none font-semibold"
                        />
                      </div>
                    </div>
                  </div>

                  <h4 className="text-[12px] font-bold text-slate-400 uppercase tracking-wider mb-3">Customer Details</h4>

                  <div className="grid grid-cols-3 gap-x-4 gap-y-3.5">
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
                          if (val.length <= 8) setCustomerPhone(val);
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
                          if (val.length <= 8) setDriverPhone(val);
                        }}
                        placeholder="Enter driver phone"
                        className={textInput}
                      />
                    </div>
                    <div>
                      <label className={fieldLabel}>Mulkiya ID <span className="text-red-500">*</span></label>
                      <input
                        type="text"
                        value={mulkiyaId}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^A-Za-z0-9]/g, '');
                          if (val.length <= 11) setMulkiyaId(val.toUpperCase());
                        }}
                        placeholder="Enter Mulkiya ID"
                        className={textInput}
                        required
                      />
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Step 3: Payment details */}
              {currentStep === 3 && (
                <motion.div
                  key="step3"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.22, ease: 'easeInOut' }}
                  className="space-y-5"
                >
                  <div className="grid grid-cols-2 gap-5">
                    {/* Left Column: Invoice Details & Customer Info */}
                    <div className="space-y-4">
                      {/* Invoice Details */}
                      <div className="border border-neutral-100 rounded-xl bg-white p-4 shadow-sm">
                        <h4 className="text-[12px] font-semibold text-slate-800 uppercase tracking-wider mb-3 pb-1.5 border-b border-slate-100">Invoice Details</h4>
                        <div className="space-y-2">
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">Invoice ID</span>
                            <span className="text-slate-700 font-semibold">WK-INV-DRAFT</span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">Invoice Date</span>
                            <span className="text-slate-700 font-medium">{getInvoiceDate()}</span>
                          </div>
                        </div>
                      </div>

                      {/* Customer Info */}
                      <div className="border border-neutral-100 rounded-xl bg-white p-4 shadow-sm">
                        <h4 className="text-[12px] font-semibold text-slate-800 uppercase tracking-wider mb-3 pb-1.5 border-b border-slate-100">Customer Info</h4>
                        <div className="space-y-2">
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">Name</span>
                            <span className="text-slate-700 font-medium">{customerName || '—'}</span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">Phone</span>
                            <span className="text-slate-700 font-medium">{customerPhone || '—'}</span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">ID Number</span>
                            <span className="text-slate-700 font-medium">{mulkiyaId || '—'}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right Column: Vehicle Info */}
                    <div className="border border-neutral-100 rounded-xl bg-white p-4 shadow-sm">
                      <h4 className="text-[12px] font-semibold text-slate-800 uppercase tracking-wider mb-3 pb-1.5 border-b border-slate-100">Vehicle Info</h4>
                      <div className="space-y-2.5">
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-slate-500 font-medium">Plate Number</span>
                          <span className="text-slate-700 font-semibold">{plate || '—'}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-slate-500 font-medium">VIN</span>
                          <span className="text-slate-700 font-medium truncate max-w-[180px]">{chassisNo || '—'}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-slate-500 font-medium">Mulkiya Id</span>
                          <span className="text-slate-700 font-medium">{mulkiyaId || '—'}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-slate-500 font-medium">Brand / Model</span>
                          <span className="text-slate-700 font-medium">—</span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-slate-500 font-medium">Vehicle Type</span>
                          <span className="bg-slate-50 text-slate-700 text-[11.5px] font-semibold px-2.5 py-0.5 rounded-lg border border-slate-200">{vehicleType || '—'}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-slate-500 font-medium">Vehicle Category</span>
                          <span className="text-slate-700 font-medium text-right text-[12.5px]">{categoryLabel}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Charges Breakdown */}
                  <div className="border border-neutral-100 rounded-xl bg-white p-4 shadow-sm">
                    <h4 className="text-[12px] font-semibold text-slate-800 uppercase tracking-wider mb-3 pb-1.5 border-b border-slate-100">Charges Breakdown</h4>
                    <div className="grid grid-cols-4 gap-3">
                      <div className="bg-slate-50/50 border border-slate-100/70 rounded-xl p-3">
                        <p className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">Center Charges</p>
                        <p className="text-[14px] font-semibold text-slate-750 mt-1">{formatOMR(selectedCharge?.center_charges)}</p>
                      </div>
                      <div className="bg-slate-50/50 border border-slate-100/70 rounded-xl p-3">
                        <p className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">ROP Charges</p>
                        <p className="text-[14px] font-semibold text-slate-750 mt-1">{formatOMR(selectedCharge?.rop_charges)}</p>
                      </div>
                      <div className="bg-slate-50/50 border border-slate-100/70 rounded-xl p-3">
                        <p className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">VAT%</p>
                        <p className="text-[14px] font-semibold text-slate-750 mt-1">{selectedCharge?.vat_percent ?? 5}%</p>
                      </div>
                      <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-3">
                        <p className="text-[10.5px] font-bold text-emerald-600 uppercase tracking-wider">Grand Total INC VAT(A)</p>
                        <p className="text-[15px] font-bold text-emerald-700 mt-1">{formatOMR(selectedCharge?.grand_total)}</p>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Step 4: Payment Processing State */}
              {currentStep === 4 && isProcessingPayment && (
                <motion.div
                  key="payment-processing"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-col items-center justify-center py-10 space-y-4 text-center"
                >
                  <div className="relative w-14 h-14">
                    <div className="absolute inset-0 rounded-full border-4 border-slate-100" />
                    <div className="absolute inset-0 rounded-full border-4 border-emerald-600 border-t-transparent animate-spin" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-[16px] font-bold text-slate-800 animate-pulse">Processing Payment...</h3>
                    <p className="text-[13px] text-slate-400 font-medium">
                      Please do not close this window or click refresh.
                    </p>
                  </div>
                </motion.div>
              )}

              {/* Step 4: Appointment Booked Success Screen */}
              {currentStep === 4 && paymentSuccessResolved && (
                <motion.div
                  key="step4"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.25, ease: 'easeInOut' }}
                  className="flex flex-col items-center justify-center py-6 space-y-5 text-center"
                >
                  {/* Bouncy elastic scale and rotate pop-in for the checkmark */}
                  <motion.div
                    initial={{ scale: 0, rotate: -45 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', damping: 10, stiffness: 100, delay: 0.1 }}
                    className="w-14 h-14 rounded-full bg-emerald-600 flex items-center justify-center text-white shadow-[0_4px_14px_rgba(5,150,105,0.25)]"
                  >
                    <Check className="w-7 h-7 stroke-[3.5]" />
                  </motion.div>

                  {/* Smooth slide-up fade-in for headers */}
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, ease: 'easeOut', delay: 0.22 }}
                    className="space-y-1"
                  >
                    <h3 className="text-xl font-bold text-slate-800">Appointment Booked!</h3>
                    <p className="text-[13.5px] text-slate-500 font-medium">
                      Your walk-in appointment has been registered successfully.
                    </p>
                  </motion.div>

                  {/* Staggered slide-up fade-in for receipt voucher card */}
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, ease: 'easeOut', delay: 0.38 }}
                    className="w-full max-w-md bg-slate-50/50 border border-slate-100/70 rounded-2xl p-6 space-y-4 shadow-sm text-left"
                  >
                    <div className="flex justify-between items-center text-xs pb-3 border-b border-slate-200/40">
                      <span className="text-slate-400 font-bold uppercase tracking-wider">Booking Reference</span>
                      <span className="text-slate-800 font-extrabold tracking-wider">WK-APT-{plate.toUpperCase().replace(/\s+/g, '')}</span>
                    </div>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-slate-500 font-medium">Customer</span>
                        <span className="text-slate-700 font-semibold truncate max-w-[200px]">{customerName || '—'}</span>
                      </div>
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-slate-500 font-medium">Vehicle Type</span>
                        <span className="text-slate-700 font-semibold">{vehicleType || '—'}</span>
                      </div>
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-slate-500 font-medium">Plate Number</span>
                        <span className="text-slate-700 font-semibold">{plate.toUpperCase() || '—'}</span>
                      </div>
                      <div className="flex justify-between items-center text-sm pt-3.5 border-t border-dashed border-slate-200/80">
                        <span className="text-slate-600 font-bold">Amount Paid</span>
                        <span className="text-emerald-600 font-bold text-base">{formatOMR(selectedCharge?.grand_total)}</span>
                      </div>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Footer */}
          <div className="pt-4 border-t border-neutral-100 flex items-center justify-end gap-3 bg-white">
            {currentStep === 4 ? (
              <button
                type="button"
                onClick={onClose}
                disabled={isProcessingPayment}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 font-semibold text-[13.5px] text-slate-650 rounded-xl transition-all cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isProcessingPayment ? 'Please wait…' : 'Close'}
              </button>
            ) : currentStep === 1 ? (
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-5 py-2.5 border border-slate-300 hover:bg-slate-50 font-semibold text-[13.5px] text-slate-700 rounded-xl transition-all cursor-pointer disabled:opacity-60"
              >
                Cancel
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDirection('backward');
                  setCurrentStep((prev) => (prev - 1) as 1 | 2 | 3 | 4);
                }}
                disabled={isSubmitting}
                className="px-5 py-2.5 border border-slate-300 hover:bg-slate-50 font-semibold text-[13.5px] text-slate-700 rounded-xl transition-all cursor-pointer disabled:opacity-60"
              >
                Back
              </button>
            )}

            {currentStep < 3 ? (
              <button
                type="button"
                onClick={() => {
                  if (currentStep === 1 && validateStep1()) {
                    setDirection('forward');
                    setCurrentStep(2);
                  } else if (currentStep === 2 && validateStep2()) {
                    setDirection('forward');
                    setCurrentStep(3);
                  }
                }}
                disabled={isSubmitting}
                className="px-5 py-2.5 bg-[#1c1c1e] hover:bg-black font-semibold text-[13.5px] text-white rounded-xl transition-all cursor-pointer disabled:opacity-60 shadow-sm"
              >
                Next
              </button>
            ) : currentStep === 3 ? (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="px-5 py-2.5 bg-[#1c1c1e] hover:bg-black font-semibold text-[13.5px] text-white rounded-xl transition-all cursor-pointer disabled:opacity-60 shadow-sm"
              >
                {isSubmitting ? 'Processing…' : 'Proceed to Payment'}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
