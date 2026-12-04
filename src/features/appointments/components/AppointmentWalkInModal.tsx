'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { X, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

import { CustomSelect } from '@/components/ui/CustomSelect';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { CameraCaptureModal } from '@/components/ui/CameraCaptureModal';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { Stepper } from '@/components/ui/Stepper';
import { masterService } from '@/features/masters/api/masters.api';
import { formatVehicleType, nowOmanInput, omanInputToISO } from '@/utils/format';
import { isValidMulkiyaId, maskMulkiyaId } from '@/utils/validators';
import { getApiErrorMessage } from '@/lib/apiResponse';
import { resolveAssetUrl } from '@/lib/assetUrl';
import { useQuery } from '@tanstack/react-query';
import { useMasterLookups } from '@/hooks/useMasterLookups';
import { MasterLookupKey } from '@/enum/common.enum';
import { queryKeys } from '@/lib/queryKeys';
import { useAuth } from '@/features/auth/components/AuthProvider';
import { appointmentService } from '@/features/appointments/api/appointments.api';
import type { ApiJob } from '@/types/job.interface';
import type {
  CreateAppointmentPayload,
  PlateEligibility,
} from '@/types/appointment.interface';
import type { ApiCharge } from '@/types/charge.interface';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';

interface AppointmentWalkInModalProps {
  open: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  /** Resolves to the created appointment, so it can be converted straight away. */
  onCreate: (
    payload: CreateAppointmentPayload,
    options?: { refresh?: boolean }
  ) => Promise<{ id: string } | null | boolean>;
  /**
   * ANPR + ROP gate. A vehicle must have been captured at a lane and verified
   * against ROP before reception may register it — the inspection result is
   * filed to ROP under those details.
   */
  checkPlateEligibility: (plate: string) => Promise<PlateEligibility | null>;
  /**
   * Fired when the registration went straight through to a job.
   *
   * A lane-first arrival reaches this screen with the camera, ROP and the
   * payment all settled, so the appointment has nothing left to wait for —
   * parking it in the queue for someone to press Convert is a step that exists
   * only because the software used to need it.
   */
  onConverted: (job: ApiJob) => void;
}

const LINE_LOOKUP = [MasterLookupKey.Lines] as const;

const fieldLabel = 'block text-[13px] font-semibold text-slate-700 mb-1';
const textInput =
  'w-full bg-white border border-[#D0D5DD] text-[#101828] text-sm rounded-xl px-3.5 py-2.5 placeholder-slate-400 focus:outline-none focus:border-slate-500 focus:ring-1 focus:ring-slate-500/20 transition-all shadow-sm';

/** Live guidance under Mulkiya ID while it is still incomplete. */
const mulkiyaHintFor = (value: string): string => {
  const len = value.length;
  if (len === 0 || len >= 11) return '';
  if (len < 10) {
    const left = 10 - len;
    return `${left} more digit${left === 1 ? '' : 's'}, then 1 letter.`;
  }
  return 'Add 1 letter to finish (e.g. 1234567890A).';
};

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
  checkPlateEligibility,
  onConverted,
}) => {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const [plate, setPlate] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  // The driver defaults to the owner: each driver field follows its owner
  // field until the operator types into it.
  const [driverNameEdited, setDriverNameEdited] = useState(false);
  const [driverPhoneEdited, setDriverPhoneEdited] = useState(false);
  useEffect(() => {
    if (!driverNameEdited) setDriverName(ownerName);
  }, [ownerName, driverNameEdited]);
  useEffect(() => {
    if (!driverPhoneEdited) setDriverPhone(ownerPhone);
  }, [ownerPhone, driverPhoneEdited]);
  const [mulkiyaId, setMulkiyaId] = useState('');
  const [mulkiyaError, setMulkiyaError] = useState('');
  const [ownerPhoneError, setOwnerPhoneError] = useState('');
  const [driverPhoneError, setDriverPhoneError] = useState('');
  const [plateColor, setPlateColor] = useState('');
  const [vehicleColor, setVehicleColor] = useState('');
  const [vehicleType, setVehicleType] = useState('');
  const [chargeCategoryId, setChargeCategoryId] = useState('');
  const [chassisNo, setChassisNo] = useState('');
  const [eligibility, setEligibility] = useState<PlateEligibility | null>(null);
  const [checkingPlate, setCheckingPlate] = useState(false);
  const checkedPlateRef = useRef('');
  const [vehicleMake, setVehicleMake] = useState('');
  const [lineId, setLineId] = useState('');
  const [assignedUserId, setAssignedUserId] = useState('');
  // ROP on/off for the job created here. Starts off when the capturing camera
  // has ROP turned off (verification recorded as Skipped).
  const [ropRequired, setRopRequired] = useState(true);
  useEffect(() => {
    setRopRequired(eligibility?.rop_status !== 'Skipped');
  }, [eligibility]);
  const [converting, setConverting] = useState(false);
  /** Set once the registration went straight through to a job. */
  const [createdJob, setCreatedJob] = useState<ApiJob | null>(null);

  const { user: signedInUser } = useAuth();

  /**
   * Choosing the lane is an administrator's job — the same rule the convert
   * screen applies. An inspector works the lane they are mapped to; sending a
   * car onto a colleague's lane would put the IN file on the wrong Admin PC.
   */
  const isLineAdmin =
    signedInUser?.access_scope === 'global' || signedInUser?.is_center_admin === true;

  const { lines: allLines } = useMasterLookups({ include: LINE_LOOKUP });
  const lines = useMemo(() => {
    const centreId = signedInUser?.center_id;
    const atCentre = centreId
      ? allLines.filter((l) => l.centre_id === centreId)
      : allLines;
    if (isLineAdmin) return atCentre;
    const own = signedInUser?.line_ids ?? [];
    return own.length > 0 ? atCentre.filter((l) => own.includes(l.id)) : atCentre;
  }, [allLines, isLineAdmin, signedInUser?.center_id, signedInUser?.line_ids]);

  const lineIsAChoice = isLineAdmin || lines.length > 1;

  const { data: lineUsers = [] } = useQuery({
    queryKey: queryKeys.appointments.lineUsers(lineId),
    queryFn: () => appointmentService.getLineUsers(lineId),
    enabled: Boolean(lineId),
    staleTime: 60_000,
  });

  /** The signed-in user, when they are one of this line's inspectors. */
  const selfOnLine = useMemo(
    () => lineUsers.find((u) => u.id === signedInUser?.id) ?? null,
    [lineUsers, signedInUser?.id]
  );

  /** Only worth asking when the answer is not already determined. */
  const assigneeIsAChoice = !selfOnLine && lineUsers.length > 1;

  /**
   * Settle the lane without asking, wherever the answer is already known.
   *
   * The camera outranks everything: the vehicle is physically on the lane it
   * was read at, which is a fact rather than a mapping. Failing that, an
   * inspector mapped to exactly one lane is not asked which lane.
   *
   * Runs even for an admin — a centre admin still gets the picker, it simply
   * opens on the lane the car actually arrived at instead of empty.
   */
  const capturedLineId = eligibility?.known?.line_id ?? null;
  useEffect(() => {
    if (lineId) return;
    if (capturedLineId && lines.some((l) => l.id === capturedLineId)) {
      setLineId(capturedLineId);
      return;
    }
    if (!lineIsAChoice && lines.length === 1) setLineId(lines[0].id);
  }, [lineId, capturedLineId, lineIsAChoice, lines]);

  // Settle the assignment whenever the line's inspectors resolve to one answer.
  useEffect(() => {
    if (assigneeIsAChoice) return;
    const only = selfOnLine ?? (lineUsers.length === 1 ? lineUsers[0] : null);
    if (only && assignedUserId !== only.id) setAssignedUserId(only.id);
  }, [assigneeIsAChoice, selfOnLine, lineUsers, assignedUserId]);

  const [paymentType, setPaymentType] = useState<'Paid' | 'FOC'>('Paid');
  const [paymentTypeId, setPaymentTypeId] = useState('');
  const [paymentModes, setPaymentModes] = useState<{ label: string; value: string }[]>(
    []
  );

  const [allCharges, setAllCharges] = useState<ApiCharge[]>([]);
  const [chargeCategories, setChargeCategories] = useState<
    { label: string; value: string }[]
  >([]);
  const [plateFile, setPlateFile] = useState<File | null>(null);
  const [sceneFile, setSceneFile] = useState<File | null>(null);
  const [isPlateCameraOpen, setIsPlateCameraOpen] = useState(false);
  const [isSceneCameraOpen, setIsSceneCameraOpen] = useState(false);

  /**
   * The lane camera already photographed this car, so show that rather than
   * asking the operator to photograph it again. A picture they take themselves
   * still wins — they are standing next to the vehicle and the camera is not.
   */
  const anprPlateImage = eligibility?.known?.plate_image_url ?? null;
  const anprSceneImage = eligibility?.known?.scene_image_url ?? null;

  const platePreview = useMemo(
    () =>
      plateFile
        ? URL.createObjectURL(plateFile)
        : (resolveAssetUrl(anprPlateImage) ?? undefined),
    [plateFile, anprPlateImage]
  );
  const scenePreview = useMemo(
    () =>
      sceneFile
        ? URL.createObjectURL(sceneFile)
        : (resolveAssetUrl(anprSceneImage) ?? undefined),
    [sceneFile, anprSceneImage]
  );
  const [vehicleTypes, setVehicleTypes] = useState<{ label: string; value: string }[]>(
    []
  );
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentSuccessResolved, setPaymentSuccessResolved] = useState(false);
  /**
   * Let the success screen be read, then go to the job.
   *
   * Long enough to register what happened and print the receipt if they are
   * quick; short enough that nobody is waiting on a screen with one outcome.
   * The button does the same thing immediately.
   */
  useEffect(() => {
    if (!createdJob || !paymentSuccessResolved) return;
    const timer = setTimeout(() => onConverted(createdJob), 2600);
    return () => clearTimeout(timer);
  }, [createdJob, paymentSuccessResolved, onConverted]);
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
      setDriverNameEdited(false);
      setDriverPhoneEdited(false);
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
      setEligibility(null);
      setCheckingPlate(false);
      checkedPlateRef.current = '';
      setVehicleMake('');
      setPaymentType('Paid');
      setPaymentTypeId('');
      setLineId('');
      setAssignedUserId('');
      setConverting(false);
      setCreatedJob(null);
      setIsProcessingPayment(false);
      setPaymentSuccessResolved(false);
      setShowDiscardConfirm(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let active = true;

    // Payment modes for the reception collection — the money taken here is a
    // real Payments row, so the mode has to be a master id, not free text.
    masterService.paymentTypes
      .getAll({ limit: 100 })
      .then((res) => {
        if (!active) return;
        const modes = res.data
          .filter((pt) => pt.status === 'Active')
          .map((pt) => ({ label: pt.name, value: pt.id }));
        setPaymentModes(modes);
        setPaymentTypeId((current) => current || (modes[0]?.value ?? ''));
      })
      .catch(() => {
        // Non-fatal: FOC needs no mode, and validateStep3 blocks a Paid
        // collection without one rather than guessing.
      });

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
            }))
        );
      })
      .catch((err) =>
        toast.error(getApiErrorMessage(err, 'Failed to load charge categories'))
      );

    // Load charges
    masterService.charges
      .getAll({ limit: 1000 })
      .then((res) => {
        if (!active) return;
        setAllCharges(res.data.filter((c) => c.status === 'Active'));
        const types = Array.from(
          new Set(res.data.map((c) => c.vehicle_type).filter(Boolean))
        );
        setVehicleTypes(
          types.map((type) => ({ label: formatVehicleType(type), value: type }))
        );
      })
      .catch((err) =>
        toast.error(getApiErrorMessage(err, 'Failed to load vehicle types'))
      );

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
      new Set(
        res.data
          .filter((c) => c.status === 'Active')
          .map((c) => c.vehicle_type)
          .filter(Boolean)
      )
    );
    return types.map((type) => ({ label: formatVehicleType(type), value: type }));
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
      allCharges
        .filter((c) => c.vehicle_type === vehicleType)
        .map((c) => c.charge_category_id)
    );
    return chargeCategories.filter((cc) => categoryIds.has(cc.value));
  }, [allCharges, chargeCategories, vehicleType]);

  const vehicleTypeHasNoCategories =
    Boolean(vehicleType) && chargeCategoriesForType.length === 0;

  const isStep2Complete = Boolean(
    plateColor.trim() &&
    vehicleType &&
    !vehicleTypeHasNoCategories &&
    chargeCategoryId &&
    selectedCharge
  );

  const isStep1Complete = useMemo(() => {
    const phoneRegex = /^\d{8}$/;
    const plateTrimmed = plate.trim();
    const ownerNameTrimmed = ownerName.trim();
    const ownerPhoneTrimmed = ownerPhone.trim();
    const driverPhoneTrimmed = driverPhone.trim();
    const mulkiyaIdTrimmed = mulkiyaId.trim();

    // Names only need to be present — their content is free text, so a name
    // must never be what holds the Next button shut.
    return Boolean(
      plateTrimmed &&
      ownerNameTrimmed &&
      ownerPhoneTrimmed &&
      phoneRegex.test(ownerPhoneTrimmed) &&
      (!driverPhoneTrimmed || phoneRegex.test(driverPhoneTrimmed)) &&
      mulkiyaIdTrimmed &&
      isValidMulkiyaId(mulkiyaIdTrimmed)
    );
    // driverName is deliberately absent: the driver's name no longer gates this
    // step, so depending on it would recompute the gate on every keystroke.
  }, [plate, ownerName, ownerPhone, driverPhone, mulkiyaId]);

  const categoryLabel = useMemo(() => {
    return chargeCategories.find((cc) => cc.value === chargeCategoryId)?.label ?? '—';
  }, [chargeCategories, chargeCategoryId]);

  const getInvoiceDate = () => {
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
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
    [
      plate,
      ownerName,
      ownerPhone,
      driverName,
      driverPhone,
      mulkiyaId,
      chassisNo,
      vehicleMake,
      plateColor,
      vehicleColor,
      vehicleType,
      chargeCategoryId,
    ].some((v) => v.trim().length > 0) ||
    !!plateFile ||
    !!sceneFile;

  const requestClose = () => {
    if (currentStep < 5 && hasEnteredData()) {
      setShowDiscardConfirm(true);
      return;
    }
    onClose();
  };

  if (!open) return null;

  /**
   * Reads whether this plate is already known to ANPR and ROP.
   *
   * Informational only — a vehicle that has not been captured yet can still be
   * registered, and the appointment waits for the arrival. This just tells the
   * operator which of the two they are waiting on. Once per distinct plate;
   * a failed request leaves it null and shows nothing rather than guessing.
   */
  /**
   * Fill what the lane already established.
   *
   * Reception-first and lane-first are the same visit in a different order. When
   * the car went first, the camera and ROP have already answered most of this
   * form — retyping it invites a transcription error against a record ROP has
   * stated. Driver name and phone are the exception: ROP registers an owner, and
   * whoever is driving today is not on that record.
   *
   * Only ever fills a box the operator has left empty, so nothing typed is
   * overwritten by a later plate check.
   */
  const applyKnownDetails = (result: PlateEligibility | null) => {
    const known = result?.known;
    if (!known) return;

    const fill = (value: string | null, current: string, set: (v: string) => void) => {
      if (!value || current.trim()) return;
      set(value);
    };

    fill(known.owner_name, ownerName, setOwnerName);
    fill(known.owner_phone, ownerPhone, setOwnerPhone);
    fill(known.mulkiya_id, mulkiyaId, setMulkiyaId);
    fill(known.chassis_no, chassisNo, setChassisNo);
    fill(known.plate_color, plateColor, setPlateColor);
    fill(known.vehicle_color, vehicleColor, setVehicleColor);
    fill(known.vehicle_type, vehicleType, setVehicleType);
    fill(
      [known.vehicle_make, known.vehicle_model].filter(Boolean).join(' ') || null,
      vehicleMake,
      setVehicleMake
    );
  };

  const runPlateCheck = async (p: string): Promise<PlateEligibility | null> => {
    setCheckingPlate(true);
    try {
      const result = await checkPlateEligibility(p);
      checkedPlateRef.current = p;
      setEligibility(result);
      applyKnownDetails(result);
      return result;
    } catch {
      checkedPlateRef.current = '';
      setEligibility(null);
      return null;
    } finally {
      setCheckingPlate(false);
    }
  };

  const handlePlateBlur = async () => {
    const p = plate.trim();
    if (!p || checkedPlateRef.current === p) return;
    await runPlateCheck(p);
  };

  const handleMulkiyaBlur = () => {
    const trimmed = mulkiyaId.trim();
    if (!trimmed) {
      setMulkiyaError('');
      return;
    }
    setMulkiyaError(
      isValidMulkiyaId(trimmed)
        ? ''
        : 'Mulkiya ID must have 10 digits and 1 letter (e.g. 1234567890A).'
    );
  };

  const handleOwnerPhoneBlur = () => {
    const trimmed = ownerPhone.trim();
    if (!trimmed) {
      setOwnerPhoneError('');
      return;
    }
    setOwnerPhoneError(
      /^\d{8}$/.test(trimmed)
        ? ''
        : 'Owner phone must be exactly 8 digits (e.g. 91234567).'
    );
  };

  const handleDriverPhoneBlur = () => {
    const trimmed = driverPhone.trim();
    if (!trimmed) {
      setDriverPhoneError('');
      return;
    }
    setDriverPhoneError(
      /^\d{8}$/.test(trimmed)
        ? ''
        : 'Driver phone must be exactly 8 digits (e.g. 91234567).'
    );
  };

  // Step 1: Customer Details. ANPR and ROP are deliberately not checked here —
  // a customer can reach the counter before the camera reads the plate, and the
  // appointment waits for the arrival rather than being refused.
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
    // Names are free text — required, but otherwise stored as typed.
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

    const driverPhoneTrimmed = driverPhone.trim();
    if (driverPhoneTrimmed && !phoneRegex.test(driverPhoneTrimmed)) {
      toast.error('Driver phone number must be exactly 8 digits (e.g. 91234567).');
      return false;
    }

    const chassisNoTrimmed = chassisNo.trim();
    if (!chassisNoTrimmed) {
      toast.error('Chassis / VIN number is required.');
      return false;
    }

    if (!plateColor.trim()) {
      toast.error('Plate colour is required.');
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
    if (!vehicleType) {
      toast.error('Vehicle type is required.');
      return false;
    }
    if (vehicleTypeHasNoCategories) {
      toast.error(
        'This vehicle type is not configured in Charges Master — set up its category/pricing first, then try again.'
      );
      return false;
    }
    if (!chargeCategoryId) {
      toast.error('Vehicle category is required.');
      return false;
    }
    if (!selectedCharge) {
      toast.error(
        'No charge is configured for this vehicle type and category — add it in Charges Master first, then try again.'
      );
      return false;
    }
    return true;
  };

  const validateStep4 = (): boolean => {
    if (paymentType === 'Paid' && !paymentTypeId) {
      toast.error('Select how the payment was collected.');
      return false;
    }
    return true;
  };

  /**
   * Step 3: the lane and who runs it.
   *
   * Its own screen rather than a corner of the vehicle step, because it is a
   * different decision — the vehicle details describe the car, this one commits
   * an inspector and a bay. It is also what lets a verified arrival convert
   * straight to a job, so it is worth its own moment.
   */
  const validateStep3 = (): boolean => {
    if (!lineId) {
      toast.error('Select the line this inspection runs on.');
      return false;
    }
    if (!assignedUserId) {
      toast.error('Select the inspector for this line.');
      return false;
    }
    return true;
  };

  const isStep3Complete = Boolean(lineId && assignedUserId);

  const handlePrintReceipt = () => {
    window.print();
  };

  const handleSubmit = async () => {
    if (!validateStep1() || !validateStep2() || !validateStep3() || !validateStep4()) {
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
      vehicle_make: vehicleMake.trim() || undefined,
      vehicle_type: vehicleType,
      charge_category_id: chargeCategoryId,
      chassis_no: chassisNo.trim(),
      mulkiya_id: mulkiyaId.trim(),
      booking_type: 'Walk-in',
      // The money actually taken at the counter. FOC is 0 — a value, not a
      // missing one, which is what makes a free inspection read as settled.
      amount: paymentType === 'FOC' ? 0 : Number(selectedCharge?.grand_total ?? 0),
      payment_type_id: paymentType === 'FOC' ? undefined : paymentTypeId,
      appointment_at: omanInputToISO(nowOmanInput()),
      line_id: lineId || undefined,
    };

    /**
     * Whether this registration has nothing left to wait for.
     *
     * A lane-first arrival reaches this point with the camera read, the ROP
     * verification, the customer, the chassis and the payment all settled, and
     * a lane and inspector chosen on the previous step. Every gate the convert
     * step checks is already satisfied, so queueing the row would only ask an
     * operator to confirm what this form just established.
     *
     * Known BEFORE the appointment is written, which is what lets the list
     * refresh be held back: refreshing between the create and the convert
     * showed the row as "Ready to Convert" for a moment behind this modal,
     * a state it was only ever in because of how we were doing the work.
     */
    const willConvert =
      Boolean(eligibility?.anpr_found) &&
      (Boolean(eligibility?.eligible) || !ropRequired) &&
      Boolean(lineId) &&
      Boolean(assignedUserId);

    // Move to the progress screen first — the work happens behind it, so the
    // operator sees one continuous "creating" rather than a frozen button.
    setDirection('forward');
    setCurrentStep(5);
    setIsProcessingPayment(true);
    setPaymentSuccessResolved(false);
    setConverting(willConvert);

    const created = await onCreate(payload, { refresh: !willConvert });
    if (!created) {
      // The create failed and already reported why; go back to the payment
      // step so the operator can correct and retry.
      setIsProcessingPayment(false);
      setConverting(false);
      setDirection('backward');
      setCurrentStep(4);
      return;
    }

    if (willConvert && typeof created === 'object') {
      try {
        const job = await appointmentService.convertToJob(created.id, {
          line_id: lineId,
          assigned_user_id: assignedUserId,
          rop_required: ropRequired,
        });
        setCreatedJob(job);
      } catch (err) {
        // The appointment and the payment are saved either way, and the queue
        // row still offers Convert — so this degrades to a plain booking.
        toast.error(
          getApiErrorMessage(err, 'Appointment saved, but the job could not be created.')
        );
      }
    }

    setConverting(false);
    setIsProcessingPayment(false);
    setPaymentSuccessResolved(true);
  };

  return (
    <div className="fixed inset-0 bg-black/45 flex items-center justify-center z-50 backdrop-blur-[2px]">
      <div className="bg-white rounded-xl w-[min(62rem,94vw)] shadow-[4px_4px_0px_0px_#D6D6D6] border border-neutral-200 max-h-[92vh] overflow-hidden flex flex-col text-left animate-fadeInFast">
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between pb-3 border-b border-neutral-100">
            <div>
              <h3 className="text-[17px] font-bold text-slate-900">Create Appointment</h3>
              <p className="text-[12.5px] text-slate-500 mt-0.5 font-medium">
                Enter the vehicle and customer details to create a new inspection
                appointment.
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

          <Stepper
            steps={['Customer', 'Vehicle', 'Line', 'Payment', 'Booked']}
            currentStep={currentStep}
          />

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
                  <h4 className="text-[12px] font-bold text-slate-400 uppercase tracking-wider mb-3">
                    Customer Details
                  </h4>
                  <div className="grid grid-cols-3 gap-x-4 gap-y-3.5">
                    <div>
                      <label className={fieldLabel}>
                        Plate Number <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={plate}
                        onChange={(e) => {
                          setPlate(e.target.value);
                          if (e.target.value.trim() !== checkedPlateRef.current) {
                            setEligibility(null);
                          }
                        }}
                        onBlur={() => void handlePlateBlur()}
                        placeholder="e.g. 5876 FR"
                        className={textInput}
                        required
                      />
                      {checkingPlate && (
                        <p className="text-[11.5px] text-slate-400 mt-1 animate-pulse">
                          Checking ANPR and ROP...
                        </p>
                      )}
                      {!checkingPlate && eligibility && !eligibility.eligible && (
                        <p className="text-[11.5px] text-amber-600 mt-1">
                          {eligibility.reason}
                        </p>
                      )}
                      {!checkingPlate && eligibility?.eligible && (
                        <p className="text-[11.5px] text-emerald-600 mt-1">
                          {eligibility.rop_status === 'Skipped'
                            ? 'Captured - ROP is off for this camera. Ready to convert.'
                            : eligibility.anpr_today
                            ? 'Captured today - ROP verified. Ready to convert.'
                            : 'ROP verified - matched on an earlier ANPR record.'}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className={fieldLabel}>
                        Plate Colour <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={plateColor}
                        onChange={(e) =>
                          setPlateColor(e.target.value.replace(/[^A-Za-z\s]/g, ''))
                        }
                        placeholder="e.g. White"
                        className={textInput}
                        required
                      />
                    </div>

                    <div />

                    <div>
                      <label className={fieldLabel}>
                        Mulkiya ID <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={mulkiyaId}
                        onChange={(e) => {
                          setMulkiyaId(maskMulkiyaId(e.target.value));
                          if (mulkiyaError) setMulkiyaError('');
                        }}
                        onBlur={handleMulkiyaBlur}
                        placeholder="e.g. 1234567890A"
                        className={`${textInput} ${mulkiyaError ? 'border-red-400 focus:border-red-400 focus:ring-red-500/20' : ''}`}
                        required
                      />
                      {mulkiyaError ? (
                        <p className="text-[11.5px] text-red-500 mt-1">{mulkiyaError}</p>
                      ) : (
                        mulkiyaHintFor(mulkiyaId) && (
                          <p className="text-[11.5px] text-slate-400 mt-1">
                            {mulkiyaHintFor(mulkiyaId)}
                          </p>
                        )
                      )}
                    </div>
                    <div>
                      <label className={fieldLabel}>
                        Chassis / VIN No <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={chassisNo}
                        onChange={(e) => setChassisNo(e.target.value.toUpperCase())}
                        maxLength={17}
                        placeholder="Enter chassis / VIN no"
                        className={textInput}
                        required
                      />
                    </div>

                    <div>
                      <label className={fieldLabel}>
                        Owner Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={ownerName}
                        onChange={(e) =>
                          setOwnerName(e.target.value.replace(/[^A-Za-z\s.'-]/g, ''))
                        }
                        placeholder="Enter owner name"
                        className={textInput}
                        required
                      />
                    </div>
                    <div>
                      <label className={fieldLabel}>
                        Owner Number <span className="text-red-500">*</span>
                      </label>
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
                      {ownerPhoneError && (
                        <p className="text-[11.5px] text-red-500 mt-1">
                          {ownerPhoneError}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className={fieldLabel}>Driver Name</label>
                      <input
                        type="text"
                        value={driverName}
                        onChange={(e) => {
                          setDriverNameEdited(true);
                          setDriverName(e.target.value.replace(/[^A-Za-z\s.'-]/g, ''));
                        }}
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
                          if (val.length <= 8) {
                            setDriverPhoneEdited(true);
                            setDriverPhone(val);
                          }
                          if (driverPhoneError) setDriverPhoneError('');
                        }}
                        onBlur={handleDriverPhoneBlur}
                        placeholder="Enter driver phone"
                        className={`${textInput} ${driverPhoneError ? 'border-red-400 focus:border-red-400 focus:ring-red-500/20' : ''}`}
                      />
                      {driverPhoneError && (
                        <p className="text-[11.5px] text-red-500 mt-1">
                          {driverPhoneError}
                        </p>
                      )}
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
                    <h5 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      Customer Context (Prefetched)
                    </h5>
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

                  <h4 className="text-[12px] font-bold text-slate-400 uppercase tracking-wider mb-3">
                    Vehicle Details
                  </h4>
                  <div className="grid grid-cols-3 gap-x-4 gap-y-3.5">
                    <div>
                      <label className={fieldLabel}>Brand / Model</label>
                      <input
                        type="text"
                        value={vehicleMake}
                        onChange={(e) =>
                          setVehicleMake(e.target.value.replace(/[^A-Za-z0-9\s.-]/g, ''))
                        }
                        maxLength={64}
                        placeholder="e.g. Toyota Land Cruiser"
                        className={textInput}
                      />
                    </div>
                    <div>
                      <label className={fieldLabel}>Vehicle Color</label>
                      <input
                        type="text"
                        value={vehicleColor}
                        onChange={(e) =>
                          setVehicleColor(e.target.value.replace(/[^A-Za-z\s]/g, ''))
                        }
                        placeholder="e.g. Black"
                        className={textInput}
                      />
                    </div>

                    <div>
                      <label className={fieldLabel}>
                        Vehicle Type <span className="text-red-500">*</span>
                      </label>
                      <SearchableSelect
                        label="Select vehicle type"
                        searchPlaceholder="Search or type a new vehicle type..."
                        value={vehicleType}
                        onChange={(v) => {
                          setVehicleType(v.trim().toLowerCase());
                          setChargeCategoryId('');
                        }}
                        options={vehicleTypes}
                        onSearch={searchVehicleTypes}
                        allowCreate
                      />
                      {vehicleTypeHasNoCategories && (
                        <p className="text-[11.5px] text-red-500 mt-1">
                          This vehicle type is not configured in Charges Master — set it
                          up first, then continue.
                        </p>
                      )}
                    </div>

                    <div>
                      <label className={fieldLabel}>
                        Vehicle Category <span className="text-red-500">*</span>
                      </label>
                      <CustomSelect
                        label={
                          vehicleType ? 'Select category' : 'Select vehicle type first'
                        }
                        value={chargeCategoryId}
                        onChange={setChargeCategoryId}
                        options={chargeCategoriesForType}
                        disabled={!vehicleType || vehicleTypeHasNoCategories}
                      />
                      {vehicleType && chargeCategoryId && !selectedCharge && (
                        <p className="text-[11.5px] text-red-500 mt-1">
                          No charge configured for this vehicle type/category — add it in
                          Charges Master.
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
                            <img
                              src={platePreview}
                              alt="Plate"
                              className="h-28 w-full rounded-[10px] border border-neutral-300 object-cover"
                            />
                            {plateFile ? (
                              <button
                                type="button"
                                onClick={() => setPlateFile(null)}
                                className="absolute right-1.5 top-1.5 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-black/80"
                              >
                                Remove
                              </button>
                            ) : (
                              <span className="absolute right-1.5 top-1.5 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white">
                                From ANPR
                              </span>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setIsPlateCameraOpen(true)}
                            className="flex h-28 w-full flex-col items-center justify-center gap-1 rounded-[10px] border border-dashed border-neutral-300 bg-neutral-50 text-neutral-400 hover:border-slate-400 hover:text-slate-500 transition-colors"
                          >
                            <svg
                              className="h-5 w-5"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                              />
                              <circle cx="12" cy="13" r="3" />
                            </svg>
                            <span className="text-[11.5px] font-medium">Capture</span>
                          </button>
                        )}
                      </div>

                      {/* Scene Image */}
                      <div className="text-left">
                        <label className={fieldLabel}>Scene Image</label>
                        {scenePreview ? (
                          <div className="relative group">
                            <img
                              src={scenePreview}
                              alt="Scene"
                              className="h-28 w-full rounded-[10px] border border-neutral-300 object-cover"
                            />
                            {sceneFile ? (
                              <button
                                type="button"
                                onClick={() => setSceneFile(null)}
                                className="absolute right-1.5 top-1.5 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-black/80"
                              >
                                Remove
                              </button>
                            ) : (
                              <span className="absolute right-1.5 top-1.5 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white">
                                From ANPR
                              </span>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setIsSceneCameraOpen(true)}
                            className="flex h-28 w-full flex-col items-center justify-center gap-1 rounded-[10px] border border-dashed border-neutral-300 bg-neutral-50 text-neutral-400 hover:border-slate-400 hover:text-slate-500 transition-colors"
                          >
                            <svg
                              className="h-5 w-5"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                              />
                              <circle cx="12" cy="13" r="3" />
                            </svg>
                            <span className="text-[11.5px] font-medium">Capture</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Step 3: Line & Inspector */}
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
                  <p className="text-[12.5px] font-bold tracking-wide text-slate-400 uppercase">
                    Line &amp; Inspector
                  </p>
                    {/* Lane and inspector — settled here so a verified arrival
                      can go straight to a job instead of waiting in the queue. */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-left">
                      <label className={fieldLabel}>
                        Line {lineIsAChoice && <span className="text-red-500">*</span>}
                      </label>
                      {lineIsAChoice ? (
                        <CustomSelect
                          label="Select a line"
                          value={lineId}
                          onChange={(val) => {
                            setLineId(val);
                            setAssignedUserId('');
                          }}
                          options={lines.map((l) => ({
                            label: `${l.code} — ${l.name}`,
                            value: l.id,
                          }))}
                        />
                      ) : (
                        <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5">
                          <p className="text-sm font-semibold text-slate-700">
                            {lines.find((l) => l.id === lineId)
                              ? `${lines.find((l) => l.id === lineId)!.code} — ${lines.find((l) => l.id === lineId)!.name}`
                              : 'No line mapped to you'}
                          </p>
                          <p className="text-[11.5px] text-slate-500 mt-0.5">
                            Your assigned lane
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="text-left">
                      <label className={fieldLabel}>
                        Inspector{' '}
                        {assigneeIsAChoice && <span className="text-red-500">*</span>}
                      </label>
                      {!lineId ? (
                        <div className="rounded-xl border border-dashed border-neutral-300 bg-neutral-50 px-3.5 py-2.5 text-[12.5px] text-slate-400">
                          Select a line first.
                        </div>
                      ) : assigneeIsAChoice ? (
                        <CustomSelect
                          label="Select an inspector"
                          value={assignedUserId}
                          onChange={setAssignedUserId}
                          options={lineUsers.map((u) => ({
                            label: u.user_name,
                            value: u.id,
                          }))}
                        />
                      ) : (
                        <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5">
                          <p className="text-sm font-semibold text-slate-700">
                            {lineUsers.find((u) => u.id === assignedUserId)?.user_name ??
                              'No inspector mapped to this line'}
                          </p>
                          <p className="text-[11.5px] text-slate-500 mt-0.5">
                            {selfOnLine
                              ? 'You are the inspector on this line'
                              : 'The only inspector on this line'}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* ROP on/off for this job. */}
                  <div className="mt-4 flex items-center justify-between gap-4 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-left">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">ROP Verification</p>
                      <p className="text-[11.5px] text-slate-500 mt-0.5">
                        {ropRequired
                          ? 'Verified with ROP and the result is submitted to ROP.'
                          : 'Off — no ROP check and no ROP submission for this job.'}
                      </p>
                    </div>
                    <ToggleSwitch
                      hideLabel
                      label="ROP Verification"
                      checked={ropRequired}
                      onChange={setRopRequired}
                    />
                  </div>
                </motion.div>
              )}

              {/* Step 4: Payment details */}
              {currentStep === 4 && (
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
                    {/* Left Column: Invoice Details, Customer Info & Collection. Collection sits
                        here rather than full-width below so the step fits without
                        scrolling — see the modal shell width. */}
                    <div className="space-y-4">
                      {/* Invoice Details */}
                      <div className="border border-neutral-100 rounded-xl bg-white p-4 shadow-sm">
                        <h4 className="text-[12px] font-semibold text-slate-800 uppercase tracking-wider mb-3 pb-1.5 border-b border-slate-100">
                          Invoice Details
                        </h4>
                        <div className="space-y-2">
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">Invoice ID</span>
                            <span className="text-slate-700 font-semibold">
                              WK-INV-DRAFT
                            </span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">
                              Invoice Date
                            </span>
                            <span className="text-slate-700 font-medium">
                              {getInvoiceDate()}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Customer Info */}
                      <div className="border border-neutral-100 rounded-xl bg-white p-4 shadow-sm">
                        <h4 className="text-[12px] font-semibold text-slate-800 uppercase tracking-wider mb-3 pb-1.5 border-b border-slate-100">
                          Customer Info
                        </h4>
                        <div className="space-y-2">
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">Owner Name</span>
                            <span className="text-slate-700 font-medium">
                              {ownerName || '—'}
                            </span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">
                              Owner Phone
                            </span>
                            <span className="text-slate-700 font-medium">
                              {ownerPhone || '—'}
                            </span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">ID Number</span>
                            <span className="text-slate-700 font-medium">
                              {mulkiyaId || '—'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* How the money was taken. Recorded as a Payments row against
                          the appointment, and job creation refuses to proceed
                          without it. */}
                      <div className="border border-neutral-100 rounded-xl bg-white p-4 shadow-sm">
                        <h4 className="text-[12px] font-semibold text-slate-800 uppercase tracking-wider mb-3 pb-1.5 border-b border-slate-100">
                          Collection
                        </h4>
                        <div className="grid grid-cols-2 gap-x-4">
                          <div>
                            <label className={fieldLabel}>
                              Payment Type <span className="text-red-500">*</span>
                            </label>
                            <CustomSelect
                              label={paymentType}
                              options={[
                                { label: 'Paid', value: 'Paid' },
                                { label: 'FOC', value: 'FOC' },
                              ]}
                              value={paymentType}
                              onChange={(v) =>
                                setPaymentType(v === 'FOC' ? 'FOC' : 'Paid')
                              }
                              buttonClassName="rounded-xl px-3.5 py-2.5"
                            />
                          </div>
                          <div>
                            <label className={fieldLabel}>
                              Payment Mode{' '}
                              {paymentType === 'Paid' && (
                                <span className="text-red-500">*</span>
                              )}
                            </label>
                            <CustomSelect
                              label={
                                paymentType === 'FOC'
                                  ? 'Not applicable'
                                  : (paymentModes.find((m) => m.value === paymentTypeId)
                                      ?.label ?? 'Select payment mode')
                              }
                              options={paymentModes}
                              value={paymentTypeId}
                              disabled={paymentType === 'FOC'}
                              onChange={setPaymentTypeId}
                              buttonClassName="rounded-xl px-3.5 py-2.5"
                            />
                          </div>
                        </div>
                        {paymentType === 'FOC' && (
                          <p className="text-[11.5px] text-slate-500 mt-2">
                            Free of charge — 0.000 OMR is recorded against this
                            appointment.
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Right Column: Vehicle Info + Charges. Charges sits here rather
                        than in a full-width row below, so step 3 has no third
                        stacked block and fits without scrolling. */}
                    <div className="space-y-4">
                      <div className="border border-neutral-100 rounded-xl bg-white p-4 shadow-sm">
                        <h4 className="text-[12px] font-semibold text-slate-800 uppercase tracking-wider mb-3 pb-1.5 border-b border-slate-100">
                          Vehicle Info
                        </h4>
                        <div className="space-y-2.5">
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">
                              Plate Number
                            </span>
                            <span className="text-slate-700 font-semibold">
                              {plate || '—'}
                            </span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">VIN</span>
                            <span className="text-slate-700 font-medium truncate max-w-45">
                              {chassisNo || '—'}
                            </span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">Mulkiya Id</span>
                            <span className="text-slate-700 font-medium">
                              {mulkiyaId || '—'}
                            </span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">
                              Brand / Model
                            </span>
                            <span className="text-slate-700 font-medium text-right truncate max-w-45">
                              {vehicleMake.trim() || '—'}
                            </span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">
                              Vehicle Type
                            </span>
                            <span className="bg-slate-50 text-slate-700 text-[11.5px] font-semibold px-2.5 py-0.5 rounded-lg border border-slate-200">
                              {formatVehicleType(vehicleType) || '—'}
                            </span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">
                              Vehicle Category
                            </span>
                            <span className="text-slate-700 font-medium text-right text-[12.5px]">
                              {categoryLabel}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Charges Breakdown */}
                      <div className="border border-neutral-100 rounded-xl bg-white p-4 shadow-sm">
                        <div className="flex items-center justify-between mb-3 pb-1.5 border-b border-slate-100">
                          <h4 className="text-[12px] font-semibold text-slate-800 uppercase tracking-wider">
                            Charges Breakdown
                          </h4>
                          <button
                            type="button"
                            onClick={handlePrintReceipt}
                            className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer shadow-sm"
                          >
                            <svg
                              className="w-3.5 h-3.5"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M6.72 13.829c-.24.03-.48.062-.72.096m.72-.096a42.415 42.415 0 0110.56 0m-10.56 0L6.34 18m10.94-4.171c.24.03.48.062.72.096m-.72-.096L17.66 18m0 0l.229 2.523a1.125 1.125 0 01-1.12 1.227H7.231c-.662 0-1.18-.568-1.12-1.227L6.34 18m11.318 0h1.091A2.25 2.25 0 0021 15.75V9.456c0-1.081-.768-2.015-1.837-2.175a48.055 48.055 0 00-1.913-.247M6.34 18H5.25A2.25 2.25 0 013 15.75V9.456c0-1.081.768-2.015 1.837-2.175a48.041 48.041 0 011.913-.247m10.5 0a48.536 48.536 0 00-10.5 0m10.5 0V3.375c0-.621-.504-1.125-1.125-1.125h-8.25c-.621 0-1.125.504-1.125 1.125v3.659M18 10.5h.008v.008H18V10.5zm-3 0h.008v.008H15V10.5z"
                              />
                            </svg>
                            Print Receipt
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="bg-slate-50/50 border border-slate-100/70 rounded-xl p-3">
                            <p className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
                              Center Charges
                            </p>
                            <p className="text-[14px] font-semibold text-slate-750 mt-1">
                              {formatOMR(selectedCharge?.center_charges)}
                            </p>
                          </div>
                          <div className="bg-slate-50/50 border border-slate-100/70 rounded-xl p-3">
                            <p className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
                              ROP Charges
                            </p>
                            <p className="text-[14px] font-semibold text-slate-750 mt-1">
                              {formatOMR(selectedCharge?.rop_charges)}
                            </p>
                          </div>
                          <div className="bg-slate-50/50 border border-slate-100/70 rounded-xl p-3">
                            <p className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
                              VAT%
                            </p>
                            <p className="text-[14px] font-semibold text-slate-750 mt-1">
                              {selectedCharge?.vat_percent ?? 5}%
                            </p>
                          </div>
                          <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-3">
                            <p className="text-[10.5px] font-bold text-emerald-600 uppercase tracking-wider">
                              Grand Total INC VAT(A)
                            </p>
                            <p className="text-[15px] font-bold text-emerald-700 mt-1">
                              {formatOMR(selectedCharge?.grand_total)}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Step 5: Payment Processing State */}
              {currentStep === 5 && isProcessingPayment && (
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
                    <h3 className="text-[16px] font-bold text-slate-800 animate-pulse">
                      {converting ? 'Creating Job...' : 'Processing Payment...'}
                    </h3>
                    <p className="text-[13px] text-slate-400 font-medium">
                      {converting
                        ? 'Vehicle verified and payment recorded — raising the job card.'
                        : 'Please do not close this window or click refresh.'}
                    </p>
                  </div>
                </motion.div>
              )}

              {/* Step 5: Appointment Booked Success Screen */}
              {currentStep === 5 && paymentSuccessResolved && (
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
                    transition={{
                      type: 'spring',
                      damping: 10,
                      stiffness: 100,
                      delay: 0.1,
                    }}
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
                    <h3 className="text-xl font-bold text-slate-800">
                      {createdJob ? 'Job Created!' : 'Appointment Booked!'}
                    </h3>
                    <p className="text-[13.5px] text-slate-500 font-medium">
                      {createdJob
                        ? 'Registered, paid and verified — the job card is ready. Taking you there now.'
                        : 'Your walk-in appointment has been registered successfully and queued for processing.'}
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
                      <span className="text-slate-400 font-bold uppercase tracking-wider">
                        {createdJob ? 'Job Card' : 'Booking Reference'}
                      </span>
                      <span className="text-slate-800 font-extrabold tracking-wider">
                        {createdJob
                          ? `#${createdJob.job_id ?? createdJob.id}`
                          : `WK-APT-${plate.toUpperCase().replace(/\s+/g, '')}`}
                      </span>
                    </div>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-slate-500 font-medium">Customer</span>
                        <span className="text-slate-700 font-semibold truncate max-w-50">
                          {ownerName || '—'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-slate-500 font-medium">Vehicle Type</span>
                        <span className="text-slate-700 font-semibold">
                          {vehicleType || '—'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-slate-500 font-medium">Plate Number</span>
                        <span className="text-slate-700 font-semibold">
                          {plate.toUpperCase() || '—'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-sm pt-3.5 border-t border-dashed border-slate-200/80">
                        <span className="text-slate-600 font-bold">Amount Paid</span>
                        <span className="text-emerald-600 font-bold text-base">
                          {formatOMR(selectedCharge?.grand_total)}
                        </span>
                      </div>
                    </div>
                  </motion.div>

                  <button
                    type="button"
                    onClick={handlePrintReceipt}
                    className="flex items-center gap-1.5 px-4 py-2 border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer shadow-sm"
                  >
                    <svg
                      className="w-3.5 h-3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M6.72 13.829c-.24.03-.48.062-.72.096m.72-.096a42.415 42.415 0 0110.56 0m-10.56 0L6.34 18m10.94-4.171c.24.03.48.062.72.096m-.72-.096L17.66 18m0 0l.229 2.523a1.125 1.125 0 01-1.12 1.227H7.231c-.662 0-1.18-.568-1.12-1.227L6.34 18m11.318 0h1.091A2.25 2.25 0 0021 15.75V9.456c0-1.081-.768-2.015-1.837-2.175a48.055 48.055 0 00-1.913-.247M6.34 18H5.25A2.25 2.25 0 013 15.75V9.456c0-1.081.768-2.015 1.837-2.175a48.041 48.041 0 011.913-.247m10.5 0a48.536 48.536 0 00-10.5 0m10.5 0V3.375c0-.621-.504-1.125-1.125-1.125h-8.25c-.621 0-1.125.504-1.125 1.125v3.659M18 10.5h.008v.008H18V10.5zm-3 0h.008v.008H15V10.5z"
                      />
                    </svg>
                    Print Receipt
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Footer */}
          <div className="pt-4 border-t border-neutral-100 flex items-center justify-end gap-3 bg-white">
            {currentStep === 5 ? (
              <button
                type="button"
                onClick={() => (createdJob ? onConverted(createdJob) : onClose())}
                disabled={isProcessingPayment}
                className={
                  createdJob
                    ? 'px-5 py-2.5 bg-[#1c1c1e] hover:bg-black font-semibold text-[13.5px] text-white rounded-xl transition-all cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed'
                    : 'px-5 py-2.5 bg-slate-100 hover:bg-slate-200 font-semibold text-[13.5px] text-slate-650 rounded-xl transition-all cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed'
                }
              >
                {isProcessingPayment
                  ? 'Please wait…'
                  : createdJob
                    ? 'Go to Job'
                    : 'Close'}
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

            {currentStep < 4 ? (
              <button
                type="button"
                onClick={() => {
                  if (currentStep === 1 && validateStep1()) {
                    setDirection('forward');
                    setCurrentStep(2);
                  } else if (currentStep === 2 && validateStep2()) {
                    setDirection('forward');
                    setCurrentStep(3);
                  } else if (currentStep === 3 && validateStep3()) {
                    setDirection('forward');
                    setCurrentStep(4);
                  }
                }}
                disabled={
                  isSubmitting ||
                  (currentStep === 1 && !isStep1Complete) ||
                  (currentStep === 2 && !isStep2Complete) ||
                  (currentStep === 3 && !isStep3Complete)
                }
                className="px-5 py-2.5 bg-[#1c1c1e] hover:bg-black font-semibold text-[13.5px] text-white rounded-xl transition-all cursor-pointer disabled:opacity-60 shadow-sm"
              >
                Next
              </button>
            ) : currentStep === 4 ? (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting || converting}
                className="px-5 py-2.5 bg-[#1c1c1e] hover:bg-black font-semibold text-[13.5px] text-white rounded-xl transition-all cursor-pointer disabled:opacity-60 shadow-sm"
              >
                {converting
                  ? 'Creating job…'
                  : isSubmitting
                    ? 'Processing…'
                    : 'Proceed to Payment'}
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {isPlateCameraOpen && (
        <CameraCaptureModal
          title="Capture Plate Image"
          description="Use the device camera to take a photo of the plate"
          onCapture={(file) => {
            setPlateFile(file);
            setIsPlateCameraOpen(false);
          }}
          onClose={() => setIsPlateCameraOpen(false)}
        />
      )}
      {isSceneCameraOpen && (
        <CameraCaptureModal
          title="Capture Scene Image"
          description="Use the device camera to take a photo of the vehicle scene"
          onCapture={(file) => {
            setSceneFile(file);
            setIsSceneCameraOpen(false);
          }}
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
