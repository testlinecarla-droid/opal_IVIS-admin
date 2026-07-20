'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { X, Check, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

import { CustomSelect } from '@/components/ui/CustomSelect';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { CameraCaptureModal } from '@/components/ui/CameraCaptureModal';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { masterService } from '@/features/masters/api/masters.api';
import { nowOmanInput, omanInputToISO } from '@/utils/format';
import { isValidMulkiyaId } from '@/utils/validators';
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
  const [ownerName, setOwnerName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [mulkiyaId, setMulkiyaId] = useState('');
  const [mulkiyaError, setMulkiyaError] = useState('');
  const [ownerPhoneError, setOwnerPhoneError] = useState('');
  const [driverPhoneError, setDriverPhoneError] = useState('');
  const [plateColor, setPlateColor] = useState('');
  const [vehicleColor, setVehicleColor] = useState('');
  const [vehicleType, setVehicleType] = useState('');
  const [chargeCategoryId, setChargeCategoryId] = useState('');
  const [chassisNo, setChassisNo] = useState('');

  const [allCharges, setAllCharges] = useState<ApiCharge[]>([]);
  const [chargeCategories, setChargeCategories] = useState<{ label: string; value: string }[]>([]);
  const [plateFile, setPlateFile] = useState<File | null>(null);
  const [sceneFile, setSceneFile] = useState<File | null>(null);
  const [isPlateCameraOpen, setIsPlateCameraOpen] = useState(false);
  const [isSceneCameraOpen, setIsSceneCameraOpen] = useState(false);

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
  const [ropLookupAttempted, setRopLookupAttempted] = useState(false);
  const [ropDataNotFound, setRopDataNotFound] = useState(false);
  const lastLookedUpPlateRef = useRef('');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentSuccessResolved, setPaymentSuccessResolved] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  // Reset the form each time the modal opens.
  useEffect(() => {
    if (open) {
      setCurrentStep(1);
      setDirection('forward');
      setPlate('');
      setOwnerName('');
      setOwnerPhone('');
      setDriverName('');
      setDriverPhone('');
      setMulkiyaId('');
      setMulkiyaError('');
      setOwnerPhoneError('');
      setDriverPhoneError('');
      setPlateColor('');
      setVehicleColor('');
      setPlateFile(null);
      setSceneFile(null);
      setVehicleType('');
      setChargeCategoryId('');
      setChassisNo('');
      setIsProcessingPayment(false);
      setPaymentSuccessResolved(false);
      setShowDiscardConfirm(false);
      setRopLookupAttempted(false);
      setRopDataNotFound(false);
      lastLookedUpPlateRef.current = '';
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

  // Vehicle Type has no dedicated master — it's derived from Charges Master's
  // free-text vehicle_type field. Search hits the real Charges API (server-
  // side `search`) instead of filtering the once-loaded `allCharges` list, so
  // it reflects the full master, not just whatever page/limit was preloaded.
  const searchVehicleTypes = async (query: string) => {
    const res = await masterService.charges.getAll({
      search: query || undefined,
      limit: 50,
    });
    const types = Array.from(
      new Set(res.data.filter((c) => c.status === 'Active').map((c) => c.vehicle_type).filter(Boolean)),
    );
    return types.map((type) => ({ label: type, value: type }));
  };

  const selectedCharge = useMemo(() => {
    return allCharges.find(
      (c) => c.vehicle_type === vehicleType && c.charge_category_id === chargeCategoryId
    );
  }, [allCharges, vehicleType, chargeCategoryId]);

  // Categories are scoped to whichever vehicle type is selected — a category
  // only shows up here if Charges Master actually has a charge configured
  // for that (vehicle_type, category) pair.
  const chargeCategoriesForType = useMemo(() => {
    if (!vehicleType) return [];
    const categoryIds = new Set(
      allCharges.filter((c) => c.vehicle_type === vehicleType).map((c) => c.charge_category_id),
    );
    return chargeCategories.filter((cc) => categoryIds.has(cc.value));
  }, [allCharges, chargeCategories, vehicleType]);

  const vehicleTypeHasNoCategories = Boolean(vehicleType) && chargeCategoriesForType.length === 0;

  const isStep2Complete = Boolean(
    plateColor.trim() && vehicleType && !vehicleTypeHasNoCategories && chargeCategoryId && selectedCharge,
  );

  const isStep1Complete = useMemo(() => {
    const nameRegex = /^[A-Za-z\s.'-]+$/;
    const phoneRegex = /^\d{8}$/;
    const plateTrimmed = plate.trim();
    const ownerNameTrimmed = ownerName.trim();
    const ownerPhoneTrimmed = ownerPhone.trim();
    const driverNameTrimmed = driverName.trim();
    const driverPhoneTrimmed = driverPhone.trim();
    const mulkiyaIdTrimmed = mulkiyaId.trim();

    return Boolean(
      plateTrimmed &&
      ownerNameTrimmed && nameRegex.test(ownerNameTrimmed) &&
      ownerPhoneTrimmed && phoneRegex.test(ownerPhoneTrimmed) &&
      (!driverNameTrimmed || nameRegex.test(driverNameTrimmed)) &&
      (!driverPhoneTrimmed || phoneRegex.test(driverPhoneTrimmed)) &&
      mulkiyaIdTrimmed && isValidMulkiyaId(mulkiyaIdTrimmed),
    );
  }, [plate, ownerName, ownerPhone, driverName, driverPhone, mulkiyaId]);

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

  // Whether the user has entered anything worth confirming before discarding.
  const hasEnteredData = () =>
    [plate, ownerName, ownerPhone, driverName, driverPhone, mulkiyaId, plateColor, vehicleColor, vehicleType, chargeCategoryId]
      .some((v) => v.trim().length > 0) || !!plateFile || !!sceneFile;

  const requestClose = () => {
    if (currentStep < 4 && hasEnteredData()) {
      setShowDiscardConfirm(true);
      return;
    }
    onClose();
  };

  if (!open) return null;

  const runPlateLookup = async (p: string) => {
    setLooking(true);
    setRopDataNotFound(false);
    try {
      const result = await plateLookup(p);
      lastLookedUpPlateRef.current = p;
      setRopLookupAttempted(true);
      if (result) {
        if (result.customer_name && !ownerName) setOwnerName(result.customer_name);
        if (result.owner_name && !ownerName) setOwnerName(result.owner_name);
        if (result.owner_phone && !ownerPhone) setOwnerPhone(result.owner_phone);
        if (result.customer_phone && !ownerPhone) setOwnerPhone(result.customer_phone);
        if (result.driver_name && !driverName) setDriverName(result.driver_name);
        if (result.driver_phone && !driverPhone) setDriverPhone(result.driver_phone);
        // mulkiya_id is intentionally not auto-filled — ROP's format doesn't
        // match the required 10-digit+1-letter Mulkiya ID, so it's left for
        // the operator to enter from the physical card.
        if (result.plate_color && !plateColor) setPlateColor(result.plate_color);
        if (result.vehicle_color && !vehicleColor) setVehicleColor(result.vehicle_color);
        // Only prefill Vehicle Type when it exactly matches a real type
        // configured in Charges Master — ROP's label otherwise won't resolve
        // to a valid Vehicle Category and would leave the dropdown stuck.
        if (
          result.vehicle_type &&
          !vehicleType &&
          vehicleTypes.some((t) => t.value === result.vehicle_type)
        ) {
          setVehicleType(result.vehicle_type);
        }
        if (result.charge_category_id && !chargeCategoryId) setChargeCategoryId(result.charge_category_id);
        if (result.chassis_no && !chassisNo) setChassisNo(result.chassis_no);
      } else {
        setRopDataNotFound(true);
      }
    } catch {
      // Lookup is best-effort; ignore failures (unknown plate is valid).
      lastLookedUpPlateRef.current = p;
      setRopLookupAttempted(true);
      setRopDataNotFound(true);
    } finally {
      setLooking(false);
    }
  };

  const handlePlateBlur = async () => {
    const p = plate.trim();
    if (!p) return;
    // Only auto-fetch once per distinct plate value — a genuinely new plate
    // gets one automatic lookup; re-blurring the same plate after a failed
    // fetch does nothing (use the Refresh button instead).
    if (ropLookupAttempted && lastLookedUpPlateRef.current === p) return;
    await runPlateLookup(p);
  };

  const handlePlateRefresh = async () => {
    const p = plate.trim();
    if (!p || looking) return;
    await runPlateLookup(p);
  };

  const handleMulkiyaBlur = () => {
    const trimmed = mulkiyaId.trim();
    if (!trimmed) {
      setMulkiyaError('');
      return;
    }
    setMulkiyaError(isValidMulkiyaId(trimmed) ? '' : 'Mulkiya ID must have 10 digits and 1 letter (e.g. 1234567890A).');
  };

  const handleOwnerPhoneBlur = () => {
    const trimmed = ownerPhone.trim();
    if (!trimmed) {
      setOwnerPhoneError('');
      return;
    }
    setOwnerPhoneError(/^\d{8}$/.test(trimmed) ? '' : 'Owner phone must be exactly 8 digits (e.g. 91234567).');
  };

  const handleDriverPhoneBlur = () => {
    const trimmed = driverPhone.trim();
    if (!trimmed) {
      setDriverPhoneError('');
      return;
    }
    setDriverPhoneError(/^\d{8}$/.test(trimmed) ? '' : 'Driver phone must be exactly 8 digits (e.g. 91234567).');
  };

  // Step 1: Customer Details (+ plate number, which drives the ROP lookup)
  const validateStep1 = (): boolean => {
    const plateTrimmed = plate.trim();
    if (!plateTrimmed) {
      toast.error('Plate number is required.');
      return false;
    }

    const ownerNameTrimmed = ownerName.trim();
    if (!ownerNameTrimmed) {
      toast.error('Owner name is required.');
      return false;
    }
    const nameRegex = /^[A-Za-z\s.'-]+$/;
    if (!nameRegex.test(ownerNameTrimmed)) {
      toast.error('Owner name must contain letters only.');
      return false;
    }

    const ownerPhoneTrimmed = ownerPhone.trim();
    if (!ownerPhoneTrimmed) {
      toast.error('Owner phone number is required.');
      return false;
    }
    const phoneRegex = /^\d{8}$/;
    if (!phoneRegex.test(ownerPhoneTrimmed)) {
      toast.error('Owner phone number must be exactly 8 digits (e.g. 91234567).');
      return false;
    }

    const driverNameTrimmed = driverName.trim();
    if (driverNameTrimmed && !nameRegex.test(driverNameTrimmed)) {
      toast.error('Driver name must contain letters only.');
      return false;
    }

    const driverPhoneTrimmed = driverPhone.trim();
    if (driverPhoneTrimmed && !phoneRegex.test(driverPhoneTrimmed)) {
      toast.error('Driver phone number must be exactly 8 digits (e.g. 91234567).');
      return false;
    }

    const mulkiyaIdTrimmed = mulkiyaId.trim();
    if (!mulkiyaIdTrimmed) {
      toast.error('Mulkiya ID is required.');
      return false;
    }
    if (!isValidMulkiyaId(mulkiyaIdTrimmed)) {
      setMulkiyaError('Mulkiya ID must have 10 digits and 1 letter (e.g. 1234567890A).');
      toast.error('Mulkiya ID must have 10 digits and 1 letter (e.g. 1234567890A).');
      return false;
    }

    return true;
  };

  // Step 2: Vehicle Details
  const validateStep2 = (): boolean => {
    const plateColorTrimmed = plateColor.trim();
    if (!plateColorTrimmed) {
      toast.error('Plate colour is required.');
      return false;
    }
    if (!vehicleType) {
      toast.error('Vehicle type is required.');
      return false;
    }
    if (vehicleTypeHasNoCategories) {
      toast.error('This vehicle type is not configured in Charges Master — set up its category/pricing first, then try again.');
      return false;
    }
    if (!chargeCategoryId) {
      toast.error('Vehicle category is required.');
      return false;
    }
    if (!selectedCharge) {
      toast.error('No charge is configured for this vehicle type and category — add it in Charges Master first, then try again.');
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

  const handlePrintReceipt = () => {
    window.print();
  };

  const handleSubmit = async () => {
    if (!validateStep1() || !validateStep2() || !validateStep3()) {
      return;
    }

    const payload: CreateAppointmentPayload = {
      plate_number: plate.trim(),
      customer_name: ownerName.trim(),
      customer_phone: ownerPhone.trim(),
      owner_name: ownerName.trim(),
      owner_phone: ownerPhone.trim(),
      driver_name: driverName.trim() || undefined,
      driver_phone: driverPhone.trim() || undefined,
      plate_color: plateColor.trim(),
      vehicle_color: vehicleColor.trim() || undefined,
      vehicle_type: vehicleType,
      charge_category_id: chargeCategoryId,
      chassis_no: chassisNo.trim(),
      mulkiya_id: mulkiyaId.trim(),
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
      <div className="bg-white rounded-xl w-216 shadow-[4px_4px_0px_0px_#D6D6D6] border border-neutral-200 max-h-[92vh] overflow-hidden flex flex-col text-left animate-fadeInFast">
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between pb-3 border-b border-neutral-100">
            <div>
              <h3 className="text-[17px] font-bold text-slate-900">Create Appointment</h3>
              <p className="text-[12.5px] text-slate-500 mt-0.5 font-medium">
                Enter the vehicle and customer details to create a new inspection appointment.
              </p>
            </div>
            <button
              type="button"
              onClick={requestClose}
              disabled={isProcessingPayment}
              className="text-slate-400 hover:text-slate-700 cursor-pointer p-1.5 rounded-lg hover:bg-slate-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Stepper Progress Indicator */}
          <div className="relative select-none bg-slate-50/70 p-4 pb-3 rounded-xl border border-slate-100/80">
            {/* Progress Lines Background */}
            <div className="absolute top-8 left-[8%] right-[8%] h-0.75 bg-slate-200 rounded-full overflow-hidden flex">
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
                  Customer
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
                  Vehicle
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
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 relative z-10 border-2 border-white ${paymentSuccessResolved ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-600' : getCircleClasses(4)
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
          <div className="min-h-64 relative overflow-hidden px-0.5">
            <AnimatePresence mode="wait" initial={false}>
              {/* Step 1: Customer Details */}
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
                  <h4 className="text-[12px] font-bold text-slate-400 uppercase tracking-wider mb-3">Customer Details</h4>
                  <div className="grid grid-cols-3 gap-x-4 gap-y-3.5">
                    <div>
                      <label className={fieldLabel}>Plate Number <span className="text-red-500">*</span></label>
                      <input
                        type="text"
                        value={plate}
                        onChange={(e) => {
                          setPlate(e.target.value);
                          if (e.target.value.trim() !== lastLookedUpPlateRef.current) {
                            setRopLookupAttempted(false);
                            setRopDataNotFound(false);
                          }
                        }}
                        onBlur={handlePlateBlur}
                        placeholder="e.g. 5876 FR"
                        className={textInput}
                        required
                      />
                      <div className="flex items-center gap-2 mt-1">
                        {looking && (
                          <p className="text-[11.5px] text-slate-400 animate-pulse">Looking up vehicle details...</p>
                        )}
                        {!looking && ropDataNotFound && (
                          <p className="text-[11.5px] text-amber-600">ROP data not found for this plate.</p>
                        )}
                        {!looking && plate.trim() && (
                          <button
                            type="button"
                            onClick={handlePlateRefresh}
                            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-blue-600 hover:text-blue-700"
                          >
                            <RefreshCw className="w-3 h-3" />
                            Refresh
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center gap-1 mb-1">
                        <label className="block text-[13px] font-semibold text-slate-700">Chassis / VIN No (ROP)</label>
                        <span
                          title="Auto-filled from ROP once you enter a plate number and move to the next field. Leave blank if ROP has no record for this plate."
                          className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full border border-slate-300 text-[9px] font-bold text-slate-400 cursor-help select-none"
                        >
                          i
                        </span>
                      </div>
                      <input
                        type="text"
                        value={chassisNo}
                        disabled
                        placeholder="Auto-fetched from ROP"
                        className="w-full bg-slate-50 border border-slate-200 text-slate-500 text-sm rounded-xl px-3.5 py-2.5 cursor-not-allowed shadow-sm select-none font-semibold"
                      />
                    </div>

                    <div />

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
                      <label className={fieldLabel}>Owner Number <span className="text-red-500">*</span></label>
                      <input
                        type="text"
                        value={ownerPhone}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, '');
                          if (val.length <= 8) setOwnerPhone(val);
                          if (ownerPhoneError) setOwnerPhoneError('');
                        }}
                        onBlur={handleOwnerPhoneBlur}
                        placeholder="Enter owner phone"
                        className={`${textInput} ${ownerPhoneError ? 'border-red-400 focus:border-red-400 focus:ring-red-500/20' : ''}`}
                        required
                      />
                      {ownerPhoneError && <p className="text-[11.5px] text-red-500 mt-1">{ownerPhoneError}</p>}
                    </div>
                    <div>
                      <label className={fieldLabel}>Driver Name</label>
                      <input
                        type="text"
                        value={driverName}
                        onChange={(e) => setDriverName(e.target.value.replace(/[^A-Za-z\s.'-]/g, ''))}
                        placeholder="Enter driver name"
                        className={textInput}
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
                          if (driverPhoneError) setDriverPhoneError('');
                        }}
                        onBlur={handleDriverPhoneBlur}
                        placeholder="Enter driver phone"
                        className={`${textInput} ${driverPhoneError ? 'border-red-400 focus:border-red-400 focus:ring-red-500/20' : ''}`}
                      />
                      {driverPhoneError && <p className="text-[11.5px] text-red-500 mt-1">{driverPhoneError}</p>}
                    </div>
                    <div>
                      <label className={fieldLabel}>Mulkiya ID <span className="text-red-500">*</span></label>
                      <input
                        type="text"
                        value={mulkiyaId}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^A-Za-z0-9]/g, '');
                          if (val.length <= 11) setMulkiyaId(val.toUpperCase());
                          if (mulkiyaError) setMulkiyaError('');
                        }}
                        onBlur={handleMulkiyaBlur}
                        placeholder="Enter Mulkiya ID"
                        className={`${textInput} ${mulkiyaError ? 'border-red-400 focus:border-red-400 focus:ring-red-500/20' : ''}`}
                        required
                      />
                      {mulkiyaError && <p className="text-[11.5px] text-red-500 mt-1">{mulkiyaError}</p>}
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Step 2: Vehicle Details */}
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
                  {/* Prefetched Customer Context Block */}
                  <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 space-y-3">
                    <h5 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Customer Context (Prefetched)</h5>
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
                        <label className={fieldLabel}>Owner Name</label>
                        <input
                          type="text"
                          value={ownerName}
                          disabled
                          className="w-full bg-white border border-slate-200 text-slate-500 text-sm rounded-xl px-3.5 py-2.5 cursor-not-allowed shadow-sm select-none font-semibold"
                        />
                      </div>
                      <div>
                        <label className={fieldLabel}>Chassis / VIN No</label>
                        <input
                          type="text"
                          value={chassisNo}
                          disabled
                          placeholder="—"
                          className="w-full bg-white border border-slate-200 text-slate-500 text-sm rounded-xl px-3.5 py-2.5 cursor-not-allowed shadow-sm select-none font-semibold"
                        />
                      </div>
                    </div>
                  </div>

                  <h4 className="text-[12px] font-bold text-slate-400 uppercase tracking-wider mb-3">Vehicle Details</h4>
                  <div className="grid grid-cols-3 gap-x-4 gap-y-3.5">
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
                      <SearchableSelect
                        label="Select vehicle type"
                        searchPlaceholder="Search or type a new vehicle type..."
                        value={vehicleType}
                        onChange={(v) => {
                          setVehicleType(v);
                          setChargeCategoryId('');
                        }}
                        options={vehicleTypes}
                        onSearch={searchVehicleTypes}
                        allowCreate
                      />
                      {vehicleTypeHasNoCategories && (
                        <p className="text-[11.5px] text-red-500 mt-1">
                          This vehicle type is not configured in Charges Master — set it up first, then continue.
                        </p>
                      )}
                    </div>

                    <div>
                      <label className={fieldLabel}>Vehicle Category <span className="text-red-500">*</span></label>
                      <CustomSelect
                        label={vehicleType ? 'Select category' : 'Select vehicle type first'}
                        value={chargeCategoryId}
                        onChange={setChargeCategoryId}
                        options={chargeCategoriesForType}
                        disabled={!vehicleType || vehicleTypeHasNoCategories}
                      />
                      {vehicleType && chargeCategoryId && !selectedCharge && (
                        <p className="text-[11.5px] text-red-500 mt-1">
                          No charge configured for this vehicle type/category — add it in Charges Master.
                        </p>
                      )}
                    </div>

                    {/* Plate Image + Scene Image */}
                    <div className="col-span-3 grid grid-cols-2 gap-4 pt-1">
                      {/* Plate Image */}
                      <div className="text-left">
                        <label className={fieldLabel}>Plate Image</label>
                        {platePreview ? (
                          <div className="relative group">
                            <img src={platePreview} alt="Plate" className="h-28 w-full rounded-[10px] border border-neutral-300 object-cover" />
                            <button type="button" onClick={() => setPlateFile(null)} className="absolute right-1.5 top-1.5 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-black/80">Remove</button>
                          </div>
                        ) : (
                          <button type="button" onClick={() => setIsPlateCameraOpen(true)} className="flex h-28 w-full flex-col items-center justify-center gap-1 rounded-[10px] border border-dashed border-neutral-300 bg-neutral-50 text-neutral-400 hover:border-slate-400 hover:text-slate-500 transition-colors">
                            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><circle cx="12" cy="13" r="3" /></svg>
                            <span className="text-[11.5px] font-medium">Capture</span>
                          </button>
                        )}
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
                          <button type="button" onClick={() => setIsSceneCameraOpen(true)} className="flex h-28 w-full flex-col items-center justify-center gap-1 rounded-[10px] border border-dashed border-neutral-300 bg-neutral-50 text-neutral-400 hover:border-slate-400 hover:text-slate-500 transition-colors">
                            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><circle cx="12" cy="13" r="3" /></svg>
                            <span className="text-[11.5px] font-medium">Capture</span>
                          </button>
                        )}
                      </div>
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
                            <span className="text-slate-500 font-medium">Owner Name</span>
                            <span className="text-slate-700 font-medium">{ownerName || '—'}</span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">Owner Phone</span>
                            <span className="text-slate-700 font-medium">{ownerPhone || '—'}</span>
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
                          <span className="text-slate-700 font-medium truncate max-w-45">{chassisNo || '—'}</span>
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
                    <div className="flex items-center justify-between mb-3 pb-1.5 border-b border-slate-100">
                      <h4 className="text-[12px] font-semibold text-slate-800 uppercase tracking-wider">Charges Breakdown</h4>
                      <button
                        type="button"
                        onClick={handlePrintReceipt}
                        className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer shadow-sm"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6.72 13.829c-.24.03-.48.062-.72.096m.72-.096a42.415 42.415 0 0110.56 0m-10.56 0L6.34 18m10.94-4.171c.24.03.48.062.72.096m-.72-.096L17.66 18m0 0l.229 2.523a1.125 1.125 0 01-1.12 1.227H7.231c-.662 0-1.18-.568-1.12-1.227L6.34 18m11.318 0h1.091A2.25 2.25 0 0021 15.75V9.456c0-1.081-.768-2.015-1.837-2.175a48.055 48.055 0 00-1.913-.247M6.34 18H5.25A2.25 2.25 0 013 15.75V9.456c0-1.081.768-2.015 1.837-2.175a48.041 48.041 0 011.913-.247m10.5 0a48.536 48.536 0 00-10.5 0m10.5 0V3.375c0-.621-.504-1.125-1.125-1.125h-8.25c-.621 0-1.125.504-1.125 1.125v3.659M18 10.5h.008v.008H18V10.5zm-3 0h.008v.008H15V10.5z" />
                        </svg>
                        Print Receipt
                      </button>
                    </div>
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
                      Your walk-in appointment has been registered successfully and queued for processing.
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
                        <span className="text-slate-700 font-semibold truncate max-w-50">{ownerName || '—'}</span>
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

                  <button
                    type="button"
                    onClick={handlePrintReceipt}
                    className="flex items-center gap-1.5 px-4 py-2 border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer shadow-sm"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6.72 13.829c-.24.03-.48.062-.72.096m.72-.096a42.415 42.415 0 0110.56 0m-10.56 0L6.34 18m10.94-4.171c.24.03.48.062.72.096m-.72-.096L17.66 18m0 0l.229 2.523a1.125 1.125 0 01-1.12 1.227H7.231c-.662 0-1.18-.568-1.12-1.227L6.34 18m11.318 0h1.091A2.25 2.25 0 0021 15.75V9.456c0-1.081-.768-2.015-1.837-2.175a48.055 48.055 0 00-1.913-.247M6.34 18H5.25A2.25 2.25 0 013 15.75V9.456c0-1.081.768-2.015 1.837-2.175a48.041 48.041 0 011.913-.247m10.5 0a48.536 48.536 0 00-10.5 0m10.5 0V3.375c0-.621-.504-1.125-1.125-1.125h-8.25c-.621 0-1.125.504-1.125 1.125v3.659M18 10.5h.008v.008H18V10.5zm-3 0h.008v.008H15V10.5z" />
                    </svg>
                    Print Receipt
                  </button>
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
                onClick={requestClose}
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
                disabled={
                  isSubmitting ||
                  (currentStep === 1 && !isStep1Complete) ||
                  (currentStep === 2 && !isStep2Complete)
                }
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

      {isPlateCameraOpen && (
        <CameraCaptureModal
          title="Capture Plate Image"
          description="Use the device camera to take a photo of the plate"
          onCapture={(file) => { setPlateFile(file); setIsPlateCameraOpen(false); }}
          onClose={() => setIsPlateCameraOpen(false)}
        />
      )}
      {isSceneCameraOpen && (
        <CameraCaptureModal
          title="Capture Scene Image"
          description="Use the device camera to take a photo of the vehicle scene"
          onCapture={(file) => { setSceneFile(file); setIsSceneCameraOpen(false); }}
          onClose={() => setIsSceneCameraOpen(false)}
        />
      )}

      <ConfirmationModal
        variant="warning"
        isOpen={showDiscardConfirm}
        onClose={() => setShowDiscardConfirm(false)}
        onConfirm={() => {
          setShowDiscardConfirm(false);
          onClose();
        }}
        title="Discard this appointment?"
        message="You have entered details for this walk-in appointment. Closing now will discard everything you've entered so far."
        confirmText="Yes, Discard"
      />
    </div>
  );
};
