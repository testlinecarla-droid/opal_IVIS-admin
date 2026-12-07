import { toast } from 'sonner';
import { Pencil, Trash2, DownloadCloud, Loader2 } from 'lucide-react';
import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';

import { cn } from '@/utils/cn';
import { resolveAssetUrl } from '@/lib/assetUrl';
import { formatDateTime, formatVehicleType, nowOmanInput, isoToOmanInput } from '@/utils/format';
import { getConfidenceColorClass } from '@/lib/confidence';
import { shouldShowApiErrorToast, getApiErrorMessage } from '@/lib/apiResponse';
import { isValidVin } from '@/utils/validators';

import { useAnprCaptures } from '../hooks/useAnprCaptures';
import { MASTER_LOOKUP_PRESETS, useMasterLookups } from '@/hooks/useMasterLookups';

import type { ColumnDef } from '@/types/ui.interfaces';
import type { ApiAnprCapture } from '@/types/anpr-capture.interface';

import { useIntake } from '@/features/intake/IntakeContext';
import { useRopVerifications } from '@/features/rop/hooks/useRopVerifications';
import { ropVerificationService } from '@/features/rop/api/rop.api';
import type { ApiRopVerification, UpdateRopVerificationPayload } from '@/types/rop-verification.interface';
import { buildAnprCapturePayload, emptyAnprCaptureForm, type AnprCaptureFormState } from '@/features/anpr/buildAnprCapturePayload';

import { DataTable } from '@/components/ui/DataTable';
import { PlateBadge } from '@/components/ui/PlateBadge';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SideDrawer, RequiredStar } from '@/components/ui/SideDrawer';
import { CreateButton } from '@/components/ui/CreateButton';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { CopyButton } from '@/components/ui/CopyButton';
import {
  AuditLogToolbarButton,
  EntityAuditLogView,
  useEntityAuditLogToggle,
} from '@/features/audit-logs/hooks/useEntityAuditLogToggle';

const fieldClass =
  'w-full rounded-[10px] border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-800 outline-none focus:border-neutral-400';
const labelClass = 'mb-1.5 block text-[13px] font-semibold text-neutral-600';

/**
 * True when the camera's brand reading and ROP's registered make clearly name
 * different manufacturers (camera "Mahindra", ROP "TOYOTA"). Either side being
 * blank is not a mismatch — there is nothing to compare. Matching is on words
 * so "GWM Haval" vs "HAVAL" or "Mercedes" vs "Mercedes-Benz" still agree.
 * A warning only: camera brand recognition is far less reliable than ROP.
 */
function isBrandMismatch(cameraBrand?: string | null, ropMake?: string | null): boolean {
  const words = (v?: string | null) =>
    (v ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const cam = words(cameraBrand);
  const rop = words(ropMake);
  if (cam.length === 0 || rop.length === 0) return false;
  return !rop.some((w) => cam.includes(w));
}

// Date/time helpers are Oman-time (Asia/Muscat) via @/utils/format.
const nowLocalDateTime = nowOmanInput;
const toLocalDateTimeInput = isoToOmanInput;

function CustomSelect({ label, options, value, onChange }: {
  label: string;
  options: { label: string, value: string }[];
  value: string;
  onChange: (val: string) => void;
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

  const selectedOption = options.find(opt => opt.value === value);

  return (
    <div className="relative w-full text-left" ref={ref}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between w-full bg-white border border-[#d0d5dd] text-[#101828] text-sm font-normal rounded-lg px-3.5 py-2.5 hover:bg-neutral-50 transition-all shadow-sm cursor-pointer"
      >
        <span className={cn('truncate', !selectedOption && 'font-normal text-slate-400')}>{selectedOption ? selectedOption.label : label}</span>
        <svg className="w-4 h-4 ml-2 text-gray-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>
 
      {isOpen && (
        <div className="absolute left-0 mt-1.5 w-full bg-white border border-neutral-200 rounded-lg shadow-lg py-1.5 z-50 animate-fadeInMenu text-left max-h-60 overflow-y-auto">
          {options.map(opt => {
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
                  "flex items-center justify-between w-full px-4 py-2.5 text-sm font-semibold cursor-pointer transition-colors text-left first:rounded-t-lg last:rounded-b-lg",
                  isSelected ? "bg-neutral-100 text-[#101828]" : "text-[#344054] hover:bg-neutral-50"
                )}
              >
                <span>{opt.label}</span>
                {isSelected && (
                  <svg className="w-4 h-4 text-neutral-800" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ImageUploadField({ label, preview, onSelect, onClear, required }: {
  label: string;
  preview?: string;
  onSelect: (file: File) => void;
  onClear: () => void;
  required?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="text-left">
      <label className={labelClass}>
        {label} {required && <RequiredStar />}
      </label>
      {preview ? (
        <div className="relative group">
          <img src={preview} alt={label} className="h-28 w-full rounded-[10px] border border-neutral-300 object-cover" />
          <button
            type="button"
            onClick={onClear}
            className="absolute right-1.5 top-1.5 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-black/80"
          >
            Remove
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex h-28 w-full flex-col items-center justify-center gap-1 rounded-[10px] border border-dashed border-neutral-300 bg-neutral-50 text-neutral-400 hover:border-neutral-400 hover:text-neutral-500"
        >
          <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5l4.5-4.5a2 2 0 012.8 0L15 16.5m-2-2l1.5-1.5a2 2 0 012.8 0L21 16M5 21h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
          <span className="text-[12px] font-medium">Upload image</span>
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onSelect(file);
          e.target.value = '';
        }}
      />
    </div>
  );
}

/**
 * A read-only detail card.
 *
 * Each row is [label, rendered value, copyText?]. The third element exists for
 * rows whose value is a component rather than text — the plate badge is the
 * one operators most want on the clipboard, and there is no string to lift out
 * of it. A plain-string value copies itself; an em dash copies nothing.
 */
type DetailRow = [string, React.ReactNode, string?];

function DetailSection({ title, rows }: { title: string; rows: DetailRow[] }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4">
      <h4 className="mb-3 text-[13px] font-extrabold uppercase tracking-wide text-neutral-800">{title}</h4>
      <div className="flex flex-col gap-2.5">
        {rows.map(([label, value, copyText]) => {
          const copyable =
            copyText ?? (typeof value === 'string' ? value : undefined);
          return (
            <div key={label} className="flex items-start justify-between gap-4">
              <span className="text-[12.5px] font-normal text-neutral-500">{label}</span>
              <span className="flex items-center gap-1.5 text-right text-[13.5px] font-medium text-neutral-800">
                {value}
                <CopyButton
                  value={copyable === '—' ? undefined : copyable}
                  label={label}
                />
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const VehicleRecordsPage: React.FC = () => {
  const { showLogs, openLogs, closeLogs } = useEntityAuditLogToggle();
  const [activeTab, setActiveTab] = useState<'ANPR capture' | 'ROP verification'>('ANPR capture');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewItem, setViewItem] = useState<ApiAnprCapture | null>(null);
  const [anprForm, setAnprForm] = useState<AnprCaptureFormState>(emptyAnprCaptureForm);

  // Pending image files selected in the drawer (uploaded after create/validate).
  const [plateFile, setPlateFile] = useState<File | null>(null);
  const [sceneFile, setSceneFile] = useState<File | null>(null);
  // Existing image URLs when editing, so we can show current images.
  const [existingImages, setExistingImages] = useState<{ plate?: string; scene?: string }>({});
  // Original images when edit drawer opened — used to detect explicit removals on save.
  const [originalImages, setOriginalImages] = useState<{ plate?: string; scene?: string }>({});
  const [clearPlateImage, setClearPlateImage] = useState(false);
  const [clearSceneImage, setClearSceneImage] = useState(false);

  const updateAnprForm = <K extends keyof AnprCaptureFormState>(key: K, value: AnprCaptureFormState[K]) => setAnprForm((prev) => ({ ...prev, [key]: value }));

  const resetImageInputs = () => {
    setPlateFile(null);
    setSceneFile(null);
    setExistingImages({});
    setOriginalImages({});
    setClearPlateImage(false);
    setClearSceneImage(false);
  };

  const platePreview = useMemo(
    () => (plateFile ? URL.createObjectURL(plateFile) : resolveAssetUrl(existingImages.plate)),
    [plateFile, existingImages.plate],
  );
  const scenePreview = useMemo(
    () => (sceneFile ? URL.createObjectURL(sceneFile) : resolveAssetUrl(existingImages.scene)),
    [sceneFile, existingImages.scene],
  );
  useEffect(() => {
    return () => {
      if (plateFile && platePreview) URL.revokeObjectURL(platePreview);
      if (sceneFile && scenePreview) URL.revokeObjectURL(scenePreview);
    };
  }, [plateFile, sceneFile, platePreview, scenePreview]);

  const intake = useIntake();
  const { cameras, lines } = useMasterLookups({ include: MASTER_LOOKUP_PRESETS.anpr });
  const anpr = useAnprCaptures({ enabled: activeTab === 'ANPR capture' });
  const rop = useRopVerifications({ enabled: activeTab === 'ROP verification' });

  // ROP verification view / edit state.
  const [viewRop, setViewRop] = useState<ApiRopVerification | null>(null);
  const [editingRop, setEditingRop] = useState<ApiRopVerification | null>(null);
  const [ropForm, setRopForm] = useState<UpdateRopVerificationPayload>({});
  const [ropSubmitting, setRopSubmitting] = useState(false);

  // Row delete confirmations. Both tabs share one in-flight flag because only
  // one of the two modals can ever be open at a time.
  const [ropDeleteTarget, setRopDeleteTarget] = useState<ApiRopVerification | null>(null);
  const [captureDeleteTarget, setCaptureDeleteTarget] = useState<{
    id: string;
    plate: string;
  } | null>(null);
  const [rowDeleting, setRowDeleting] = useState(false);

  const updateRopForm = <K extends keyof UpdateRopVerificationPayload>(
    key: K,
    value: UpdateRopVerificationPayload[K],
  ) => setRopForm((prev) => ({ ...prev, [key]: value }));

  // A VIN the operator types must meet the 17-character standard. The one ROP
  // supplied is ROP's record, not operator input: older vehicles can carry a
  // non-standard chassis number, and blocking Save on it would lock every other
  // field on the row. So an unchanged ROP value only warns.
  const ropChassisNo = (ropForm.chassis_no ?? '').trim();
  const ropVinNonStandard = ropChassisNo.length > 0 && !isValidVin(ropChassisNo);
  const ropVinUnchanged = ropChassisNo === (editingRop?.chassis_no ?? '').trim();
  const ropVinInvalid = ropVinNonStandard && !ropVinUnchanged;
  const ropVinWarning = ropVinNonStandard && ropVinUnchanged;

  const openRopEdit = (row: ApiRopVerification) => {
    setEditingRop(row);
    setRopForm({
      owner_name: row.owner_name ?? '',
      // The drawer renders inputs for these two, but they were never seeded —
      // a row that already carried a Mulkiya opened showing an empty box, which
      // reads as "ROP did not give us one".
      owner_phone: row.owner_phone ?? '',
      mulkiya_id: row.mulkiya_id ?? '',
      vehicle_make: row.vehicle_make ?? '',
      vehicle_model: row.vehicle_model ?? '',
      reg_no: row.reg_no ?? '',
      chassis_no: row.chassis_no ?? '',
      insurance: row.insurance ?? '',
      reg_expiry: row.reg_expiry ? String(row.reg_expiry).slice(0, 10) : '',
      fetch_status: row.fetch_status ?? '',
    });
  };

  /**
   * Fetch this plate from ROP now. The row updates itself.
   *
   * A verification sits at Pending when ROP had no record for the plate, and
   * nothing retries those — the sweep only re-attempts Failed. So a plate ROP
   * did not know at capture time stays blank forever unless somebody asks
   * again, which is what this does.
   *
   * The server writes what came back before it answers, so there is nothing to
   * confirm and no form to save — the row simply fills in. A miss leaves the
   * row untouched at Pending; the pencil is there if the details have to be
   * typed in by hand.
   */
  const [ropFetchingId, setRopFetchingId] = useState<string | null>(null);

  const handleRopFetch = async (row: ApiRopVerification) => {
    const plate = row.reg_no ?? row.anpr_capture?.plate_number ?? 'this plate';
    setRopFetchingId(row.id);
    try {
      const updated = await ropVerificationService.refetch(row.id);
      if (updated.fetch_status === 'Fetched') {
        toast.success(`ROP details saved for ${plate}.`);
      } else {
        toast.warning(`ROP still has no record for ${plate} — enter the details manually.`);
      }
      await rop.refetch();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'ROP fetch failed'));
    } finally {
      setRopFetchingId(null);
    }
  };

  const handleRopUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRop) return;
    if (ropVinInvalid) {
      toast.error('VIN No must be exactly 17 characters (letters and digits, excluding I, O, Q).');
      return;
    }
    setRopSubmitting(true);
    try {
      await ropVerificationService.update(editingRop.id, ropForm);
      toast.success('ROP verification updated');
      setEditingRop(null);
      await rop.refetch();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update ROP verification'));
    } finally {
      setRopSubmitting(false);
    }
  };

  const confirmRopDelete = async () => {
    if (!ropDeleteTarget) return;
    setRowDeleting(true);
    try {
      await ropVerificationService.delete(ropDeleteTarget.id);
      toast.success('ROP verification deleted');
      setRopDeleteTarget(null);
      await rop.refetch();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete ROP verification'));
    } finally {
      setRowDeleting(false);
    }
  };

  const confirmCaptureDelete = async () => {
    if (!captureDeleteTarget) return;
    setRowDeleting(true);
    try {
      const ok = await anpr.removeCapture(captureDeleteTarget.id);
      if (ok) toast.success('Deleted');
      else if (shouldShowApiErrorToast(anpr.error)) toast.error(anpr.error!);
      setCaptureDeleteTarget(null);
    } finally {
      setRowDeleting(false);
    }
  };

  // Line + Centre are both derived from the selected camera (camera → line
  // → centre), not picked independently — a camera is physically installed
  // on one line, which belongs to one centre. Empty until a camera is chosen.
  // The API returns this as `lines` (plural, via the CameraLineMapping
  // many-to-many join) even though a camera is only ever wired to one line
  // in practice — there is no singular `line` field on ApiCamera.
  const selectedCamera = useMemo(
    () => cameras.find((c) => c.id === anprForm.cameraId),
    [cameras, anprForm.cameraId],
  );
  const cameraLine = selectedCamera?.lines?.[0];
  // The camera list endpoint's nested `lines[].centre` only carries
  // {id, name, code} — it does NOT also include a flat `centre_id` on the
  // line object itself (confirmed against the live API response), so the
  // centre name must come from the nested object.
  const cameraCentreName = cameraLine?.centre?.centre_name;
  /**
   * The lines this camera is actually wired to — its own CameraLineMapping
   * rows, not every line in the centre.
   *
   * A centre runs several lines and a camera watches one of them; offering the
   * others invited a capture attributed to a lane the camera cannot see, whose
   * OUT file would then come back against the wrong inspection.
   *
   * A row being edited keeps its saved line even if the camera has since been
   * remapped away from it — the capture happened on that lane, and dropping
   * the option would silently rewrite history on the next save.
   */
  const lineOptions = useMemo(() => {
    const mapped = (selectedCamera?.lines ?? []).filter(
      (l) => l.status !== 'Inactive',
    );
    const options = mapped.map((l) => ({
      label: `${l.name} (${l.code})`,
      value: l.id,
    }));

    const saved = anprForm.lineId;
    if (saved && !options.some((o) => o.value === saved)) {
      const historic = lines.find((l) => l.id === saved);
      if (historic) {
        options.unshift({
          label: `${historic.name} (${historic.code})`,
          value: historic.id,
        });
      }
    }

    return options;
  }, [selectedCamera, lines, anprForm.lineId]);

  // Auto-select the camera's own line the moment a camera is chosen — the
  // mapping is already deterministic, no need to make the user pick it again.
  // Only fills an EMPTY lineId — never overwrites a value already on the
  // form (e.g. a row being edited may have been captured under a line the
  // camera has since been remapped away from; that history must stay intact).
  useEffect(() => {
    if (cameraLine?.id) {
      setAnprForm((prev) => (prev.lineId ? prev : { ...prev, lineId: cameraLine.id }));
    }
  }, [cameraLine?.id]);

  const openCreateDrawer = () => {
    setEditingId(null);
    resetImageInputs();
    setAnprForm({
      ...emptyAnprCaptureForm(),
      captureTime: nowLocalDateTime(),
    });
    setShowCreateModal(true);
  };

  // Memoised because anprColumns depends on it. Every value it touches is a
  // state setter, which React keeps stable, so it never needs to be rebuilt.
  const openEditDrawer = useCallback((row: ApiAnprCapture) => {
    setEditingId(row.id);
    setPlateFile(null);
    setSceneFile(null);
    setExistingImages({ plate: row.image_url, scene: row.scene_image_url });
    setOriginalImages({ plate: row.image_url, scene: row.scene_image_url });
    setClearPlateImage(false);
    setClearSceneImage(false);
    setAnprForm({
      plateNumber: row.plate_number ?? '',
      cameraId: row.camera_id ?? '',
      captureTime: toLocalDateTimeInput(row.capture_time),
      plateConfidence: row.plate_confidence != null ? String(row.plate_confidence) : '',
      lineId: row.line_id ?? '',
      direction: row.direction ?? '',
      plateColor: row.plate_color ?? '',
      vehicleType: row.vehicle_type ?? '',
      vehicleColor: row.vehicle_color ?? '',
      vehicleBrand: row.vehicle_brand ?? '',
      plateSize: row.plate_size ?? '',
      plateType: row.plate_type ?? '',
      category: row.category ?? '',
      status: row.status ?? 'Pending',
    });
    setShowCreateModal(true);
  }, []);

  const handleSubmitCapture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !anprForm.plateNumber.trim() ||
      !anprForm.cameraId ||
      !anprForm.captureTime ||
      !anprForm.plateConfidence ||
      !anprForm.lineId ||
      !anprForm.plateColor.trim() ||
      !anprForm.vehicleType.trim() ||
      !anprForm.vehicleColor.trim()
    ) {
      toast.error('All fields marked with * are required');
      return;
    }

    // Both images are evidence the plate reading is real, so a new capture
    // cannot be created without them. Not enforced on edit: records already in
    // the system predate the rule — an FTP capture that arrived with no scene
    // image would otherwise become uneditable, which blocks correcting the very
    // fields this drawer exists for.
    if (!editingId && (!platePreview || !scenePreview)) {
      toast.error('Plate image and scene image are both required.');
      return;
    }

    const confidence = parseFloat(anprForm.plateConfidence);
    if (isNaN(confidence) || confidence < 0 || confidence > 100) {
      toast.error('Plate confidence must be a number between 0 and 100');
      return;
    }
    const payload = buildAnprCapturePayload(anprForm);

    if (editingId) {
      const removeTargets = {
        plate: clearPlateImage && !plateFile && Boolean(originalImages.plate),
        scene: clearSceneImage && !sceneFile && Boolean(originalImages.scene),
      };
      const hasMedia =
        Boolean(plateFile) ||
        Boolean(sceneFile) ||
        removeTargets.plate ||
        removeTargets.scene;
      const validated = await anpr.validateCapture(
        editingId,
        payload,
        hasMedia
          ? {
              plate: plateFile ?? undefined,
              scene: sceneFile ?? undefined,
              removePlate: removeTargets.plate,
              removeScene: removeTargets.scene,
            }
          : undefined,
      );
      if (validated) {
        intake.setFromAnpr(validated);
        toast.success(
          anprForm.status === 'Validated'
            ? 'Capture validated — appointment queued'
            : `Capture updated — status set to ${anprForm.status}`,
        );
        setShowCreateModal(false);
      } else if (shouldShowApiErrorToast(anpr.error)) {
        toast.error(anpr.error!);
      }
      return;
    }

    const created = await anpr.createCapture(payload);
    if (created) {
      if (plateFile || sceneFile) {
        await anpr.uploadCaptureImages(created.id, { plate: plateFile, scene: sceneFile }, { skipAudit: true });
      }
      intake.setFromAnpr(created);
      toast.success('ANPR capture created — ROP processed automatically');
      setShowCreateModal(false);
    } else if (shouldShowApiErrorToast(anpr.error)) {
      toast.error(anpr.error!);
    }
  };

  const records = anpr.items;
  const ropItems = rop.items;

  // DataTable is generic over one row type, but this page switches between two
  // structurally unrelated row shapes (AnprCaptureListItem vs
  // RopVerificationListItem) at runtime via a single <DataTable> instance
  // (see the ANPR/ROP tab switch below) — an honest union type here cascades
  // into every column accessor needing type guards for a UI-only distinction.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const anprColumns = useMemo<ColumnDef<any>[]>(() => [
    {
      id: 'plate',
      header: 'Plate',
      accessorKey: 'plate',
      cell: ({ row }) => <PlateBadge plate={row.plate} plateColor={row.plateColor} />,
      enableSorting: true,
      enableHiding: false,
    },
    {
      id: 'vehicleType',
      header: 'Vehicle Type',
      accessorKey: 'vehicleType',
      cell: ({ value }) => (
        <span className="text-gray-600 font-medium">
          {formatVehicleType(value as string) || '—'}
        </span>
      ),
      enableSorting: true,
    },
    {
      id: 'vehicleColour',
      header: 'Vehicle Colour',
      accessorKey: 'vehicleColour',
      cell: ({ value }) => <span className="text-gray-600 font-medium">{value || '—'}</span>,
      enableSorting: true,
    },
    {
      id: 'plateColour',
      header: 'Plate Colour',
      accessorKey: 'plateColor',
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="text-gray-600 font-medium">{row.plateColor || '—'}</span>
          {row.plateSize ? <span className="text-[12px] text-gray-400">{row.plateSize}</span> : null}
        </div>
      ),
      enableSorting: true,
    },
    {
      id: 'confidence',
      header: 'Confidence',
      accessorKey: 'confidenceValue',
      cell: ({ row }) => (
        <span className={cn('font-bold', getConfidenceColorClass(row.confidenceValue))}>
          {row.confidence}
        </span>
      ),
      enableSorting: true,
    },
    {
      id: 'integration',
      header: 'Integration',
      accessorKey: 'integration',
      cell: ({ value }) => <span className="text-gray-600 font-medium">{value || '—'}</span>,
      enableSorting: true,
    },
    {
      id: 'image',
      header: 'Image',
      enableSorting: false,
      cell: ({ row }) => {
        const src = resolveAssetUrl(row.imageUrl);
        return src ? (
          <img src={src} alt={row.plate} className="h-9 w-16 rounded-md border border-neutral-200 object-cover" />
        ) : (
          <div className="flex h-9 w-16 items-center justify-center rounded-md border border-dashed border-neutral-200 bg-neutral-50 text-[10px] text-neutral-400">
            none
          </div>
        );
      },
    },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      cell: ({ value }) => <StatusBadge status={String(value)} coloredText />,
      enableSorting: true,
    },
    {
      id: 'capturedAt',
      header: 'Captured',
      accessorKey: 'capturedAt',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'action',
      header: 'Action',
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            title="Edit & validate"
            onClick={(e) => {
              e.stopPropagation();
              openEditDrawer(row.raw);
            }}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-neutral-100 transition-colors cursor-pointer"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Delete"
            onClick={(e) => {
              e.stopPropagation();
              setCaptureDeleteTarget({ id: row.id, plate: row.plate });
            }}
            className="p-1.5 rounded-lg text-rose-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ], [openEditDrawer]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ropColumns = useMemo<ColumnDef<any>[]>(() => [
    {
      id: 'regNo',
      header: 'Plate Number',
      accessorKey: 'regNo',
      cell: ({ value }) => <span className="font-semibold text-gray-900">{value}</span>,
      enableSorting: true,
      enableHiding: false,
    },
    {
      id: 'owner',
      header: 'Owner Name',
      accessorKey: 'owner',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'mulkiyaId',
      header: 'Mulkiya Id',
      accessorKey: 'mulkiyaId',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: false,
    },
    {
      id: 'chassisNo',
      header: 'Chassis No / VIN No',
      accessorKey: 'chassisNo',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: false,
    },
    {
      id: 'makeModel',
      header: 'Make / Model',
      accessorKey: 'makeModel',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'fetchedAt',
      header: 'Fetched Date',
      accessorKey: 'fetchedAt',
      cell: ({ value }) => <span className="text-gray-500 font-medium">{value}</span>,
      enableSorting: true,
    },
    {
      id: 'fetchStatus',
      header: 'Status',
      accessorKey: 'fetchStatus',
      cell: ({ value }) => <StatusBadge status={String(value)} coloredText />,
      enableSorting: true,
    },
    {
      id: 'action',
      header: 'Actions',
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {row.raw.fetch_status !== 'Fetched' && (
            <button
              type="button"
              title="Fetch from ROP now"
              disabled={ropFetchingId !== null}
              onClick={(e) => { e.stopPropagation(); void handleRopFetch(row.raw); }}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-neutral-100 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              {ropFetchingId === row.raw.id ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <DownloadCloud className="w-4 h-4" />
              )}
            </button>
          )}
          <button
            type="button"
            title="Edit"
            onClick={(e) => { e.stopPropagation(); openRopEdit(row.raw); }}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-neutral-100 transition-colors cursor-pointer"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Delete"
            onClick={(e) => { e.stopPropagation(); setRopDeleteTarget(row.raw); }}
            className="p-1.5 rounded-lg text-rose-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [ropFetchingId]);

  React.useEffect(() => {
    if (shouldShowApiErrorToast(anpr.error)) {
      toast.error(anpr.error!);
    }
  }, [anpr.error]);
  return (
    <div className="w-full flex flex-col relative">
      {showLogs ? (
        <EntityAuditLogView
          entityType={activeTab === 'ANPR capture' ? 'AnprCapture' : 'RopVerification'}
          onBack={closeLogs}
        />
      ) : (
        <DataTable
          loading={activeTab === 'ANPR capture' ? anpr.isLoading : rop.isLoading}
          data={activeTab === 'ANPR capture' ? records : ropItems}
          columns={activeTab === 'ANPR capture' ? anprColumns : ropColumns}
          onRowClick={
            activeTab === 'ANPR capture'
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              ? (row: any) => setViewItem(row.raw as ApiAnprCapture)
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              : (row: any) => setViewRop(row.raw as ApiRopVerification)
          }
          // Both lists are paged by the API (10 rows per request). Without
          // these props the table treated the single page it was handed as the
          // whole data set — "Page 1 of 1", only the latest 10 rows reachable.
          serverSidePagination
          totalRows={activeTab === 'ANPR capture' ? anpr.total : rop.total}
          totalPages={activeTab === 'ANPR capture' ? anpr.totalPages : rop.totalPages}
          currentPage={activeTab === 'ANPR capture' ? anpr.page : rop.page}
          onPageChange={activeTab === 'ANPR capture' ? anpr.setPage : rop.setPage}
          pageSize={activeTab === 'ANPR capture' ? anpr.pageSize : rop.pageSize}
          onPageSizeChange={activeTab === 'ANPR capture' ? anpr.setPageSize : rop.setPageSize}
          // Search goes to the API too, so it covers every record rather than
          // just the 10 rows on screen. The hooks reset to page 1 on change.
          searchValue={activeTab === 'ANPR capture' ? anpr.searchQuery : rop.searchQuery}
          onSearchChange={activeTab === 'ANPR capture' ? anpr.setSearchQuery : rop.setSearchQuery}
          // Sorting is server-side as well: sorting only the 10 rows on screen
          // would show a page that is not the true first/last of the order.
          sortValue={activeTab === 'ANPR capture' ? anpr.sort : rop.sort}
          onSortChange={activeTab === 'ANPR capture' ? anpr.setSort : rop.setSort}
          showColumnVisibility={false}
          searchPlaceholder="Search By"
          animatedSearchHints={['Plate', 'Camera', 'Status']}
          leftElement={
            <div
              className="shrink-0"
              style={{
                backgroundColor: '#f1f3f5',
                padding: '4px',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                height: '38px',
                boxSizing: 'border-box',
              }}
            >
              {(['ANPR capture', 'ROP verification'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className="transition-all cursor-pointer"
                  style={
                    activeTab === tab
                      ? {
                        backgroundColor: '#ffffff',
                        border: '1px solid #cbd5e1',
                        borderRadius: '6px',
                        boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
                        color: '#1e293b',
                        fontWeight: 'bold',
                        padding: '6px 16px',
                        fontSize: '13px',
                        whiteSpace: 'nowrap',
                      }
                      : {
                        backgroundColor: 'transparent',
                        border: '1px solid transparent',
                        color: '#64748b',
                        fontWeight: '600',
                        padding: '6px 16px',
                        fontSize: '13px',
                        whiteSpace: 'nowrap',
                      }
                  }
                >
                  {tab}
                </button>
              ))}
            </div>
          }
          rightElement={
            <div className="flex items-center gap-2">
              {activeTab === 'ANPR capture' ? (
                <span
                  title={anpr.isLive ? 'Receiving camera events in real time' : 'Live socket offline — refreshing every 5s'}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12px',
                    fontWeight: 600,
                    color: anpr.isLive ? '#15803d' : '#94a3b8',
                  }}
                >
                  <span
                    style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      backgroundColor: anpr.isLive ? '#22c55e' : '#cbd5e1',
                    }}
                  />
                  {anpr.isLive ? 'Live' : 'Offline'}
                </span>
              ) : null}
              <AuditLogToolbarButton onClick={openLogs} />
              {activeTab === 'ANPR capture' ? (
                <CreateButton label="New ANPR Capture" onClick={openCreateDrawer} />
              ) : null}
            </div>
          }
        />
      )}

      <SideDrawer
        open={showCreateModal}
        onOpenChange={setShowCreateModal}
        size="sm"
        title={editingId ? 'Edit & Validate Capture' : 'New ANPR Capture'}
        showCloseButton={false}
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              disabled={anpr.isSubmitting}
              className="px-6 py-2 border border-red-500 text-red-500 hover:bg-red-50 font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="new-anpr-capture-form"
              disabled={anpr.isSubmitting}
              className="px-6 py-2 bg-[#1f2937] hover:bg-[#111827] text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer disabled:opacity-60 shadow-sm"
            >
              {anpr.isSubmitting ? 'Saving…' : editingId ? 'Validate' : 'Create'}
            </button>
          </>
        }
      >
        <form id="new-anpr-capture-form" onSubmit={handleSubmitCapture} className="flex flex-col gap-4 pt-2.5">
          <div className="text-left">
            <label className={labelClass}>Plate Number <RequiredStar /></label>
            <input
              className={fieldClass}
              value={anprForm.plateNumber}
              onChange={(e) => updateAnprForm('plateNumber', e.target.value)}
              placeholder="e.g. 1234 A"
              required
            />
          </div>

          <div className="text-left">
            <label className={labelClass}>Camera <RequiredStar /></label>
            <CustomSelect
              label="Select Camera"
              value={anprForm.cameraId}
              onChange={(val) => setAnprForm((prev) => ({ ...prev, cameraId: val, lineId: '' }))}
              options={cameras.map((c) => ({
                label: `${c.camera_name} (${c.code})`,
                value: c.id,
              }))}
            />
          </div>

          {anprForm.cameraId && (
            <div className="text-left">
              <label className={labelClass}>Centre</label>
              <div className={`${fieldClass} bg-neutral-50 text-neutral-500 flex items-center`}>
                {cameraCentreName ?? '—'}
              </div>
            </div>
          )}

          <div className="text-left">
            <label className={labelClass}>Capture Time <RequiredStar /></label>
            <input
              type="datetime-local"
              className={fieldClass}
              value={anprForm.captureTime}
              onChange={(e) => updateAnprForm('captureTime', e.target.value)}
              required
            />
          </div>

          <div className="text-left">
            <label className={labelClass}>Plate Confidence (%) <RequiredStar /></label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              className={fieldClass}
              value={anprForm.plateConfidence}
              onChange={(e) => updateAnprForm('plateConfidence', e.target.value)}
              placeholder="e.g. 95.5"
              required
            />
          </div>

          <div className="text-left">
            <label className={labelClass}>Line <RequiredStar /></label>
            <CustomSelect
              label={anprForm.cameraId ? 'Select Line' : 'Select a camera first'}
              value={anprForm.lineId}
              onChange={(val) => updateAnprForm('lineId', val)}
              options={lineOptions}
            />
          </div>

          <div className="text-left">
            <label className={labelClass}>Direction</label>
            <input
              className={fieldClass}
              value={anprForm.direction}
              onChange={(e) => updateAnprForm('direction', e.target.value)}
              placeholder="e.g. forward"
            />
          </div>

          <div className="text-left">
            <label className={labelClass}>Plate Color <RequiredStar /></label>
            <input
              className={fieldClass}
              value={anprForm.plateColor}
              onChange={(e) => updateAnprForm('plateColor', e.target.value)}
              placeholder="e.g. White"
              required
            />
          </div>

          <div className="text-left">
            <label className={labelClass}>Vehicle Type <RequiredStar /></label>
            <input
              className={fieldClass}
              value={anprForm.vehicleType}
              onChange={(e) => updateAnprForm('vehicleType', e.target.value)}
              placeholder="e.g. Sedan"
              required
            />
          </div>

          <div className="text-left">
            <label className={labelClass}>Vehicle Color <RequiredStar /></label>
            <input
              className={fieldClass}
              value={anprForm.vehicleColor}
              onChange={(e) => updateAnprForm('vehicleColor', e.target.value)}
              placeholder="e.g. Black"
              required
            />
          </div>

          <div className="text-left">
            <label className={labelClass}>Vehicle Brand</label>
            <input
              className={fieldClass}
              value={anprForm.vehicleBrand}
              onChange={(e) => updateAnprForm('vehicleBrand', e.target.value)}
              placeholder="e.g. GWM Haval"
            />
          </div>

          <div className="text-left">
            <label className={labelClass}>Plate Size</label>
            <input
              className={fieldClass}
              value={anprForm.plateSize}
              onChange={(e) => updateAnprForm('plateSize', e.target.value)}
              placeholder="e.g. Long"
            />
          </div>

          <div className="text-left">
            <label className={labelClass}>Plate Type</label>
            <input
              className={fieldClass}
              value={anprForm.plateType}
              onChange={(e) => updateAnprForm('plateType', e.target.value)}
              placeholder="e.g. Private"
            />
          </div>

          <div className="text-left">
            <label className={labelClass}>Category</label>
            <input
              className={fieldClass}
              value={anprForm.category}
              onChange={(e) => updateAnprForm('category', e.target.value)}
              placeholder="e.g. R"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <ImageUploadField
              label="Plate Image"
              required={!editingId}
              preview={platePreview}
              onSelect={(file) => {
                setPlateFile(file);
                setClearPlateImage(false);
              }}
              onClear={() => {
                setPlateFile(null);
                setClearPlateImage(Boolean(originalImages.plate));
                setExistingImages((p) => ({ ...p, plate: undefined }));
              }}
            />
            <ImageUploadField
              label="Scene Image"
              required={!editingId}
              preview={scenePreview}
              onSelect={(file) => {
                setSceneFile(file);
                setClearSceneImage(false);
              }}
              onClear={() => {
                setSceneFile(null);
                setClearSceneImage(Boolean(originalImages.scene));
                setExistingImages((p) => ({ ...p, scene: undefined }));
              }}
            />
          </div>

          {editingId && (
            <div className="text-left">
              <label className={labelClass}>Status</label>
              <CustomSelect
                label="Select Status"
                value={anprForm.status}
                onChange={(val) => updateAnprForm('status', val)}
                options={[
                  { label: 'Pending', value: 'Pending' },
                  { label: 'Validated', value: 'Validated' },
                  { label: 'Rejected', value: 'Rejected' },
                ]}
              />
            </div>
          )}
        </form>
      </SideDrawer>

      <SideDrawer
        open={viewItem !== null}
        onOpenChange={(open: boolean) => { if (!open) setViewItem(null); }}
        size="sm"
        title="ANPR Capture Details"
        showCloseButton={false}
        footer={
          <button
            type="button"
            onClick={() => setViewItem(null)}
            className="px-6 py-2 bg-[#1f2937] hover:bg-[#111827] text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer"
          >
            Close
          </button>
        }
      >
        {viewItem && (() => {
          const line = lines.find((l) => l.id === viewItem.line_id);
          const lineLabel = line ? `${line.name} (${line.code})` : (viewItem.line_id ?? '—');
          const centre = line?.centre;
          const dash = (v?: string | null) => (v && String(v).trim() ? v : '—');
          const fmt = (v?: string) => (v ? formatDateTime(v) : '—');
          return (
            <div className="flex flex-col gap-4 pt-2.5 text-left">
              <DetailSection
                title="Recognition"
                rows={[
                  ['Plate Number', <PlateBadge key="p" plate={viewItem.plate_number} plateColor={viewItem.plate_color} />, viewItem.plate_number],
                  ['Capture Time', fmt(viewItem.capture_time)],
                  ['Confidence', (
                    <span className={getConfidenceColorClass(viewItem.plate_confidence)}>
                      {viewItem.plate_confidence != null ? `${viewItem.plate_confidence}%` : '—'}
                    </span>
                  )],
                  ['Integration', dash(viewItem.camera?.integration_method?.toUpperCase())],
                  ['Line', lineLabel],
                  ['Status', <StatusBadge key="s" status={viewItem.status ?? 'Pending'} coloredText />],
                ]}
              />

              <DetailSection
                title="Vehicle & Plate"
                rows={[
                  ['Vehicle Type', dash(formatVehicleType(viewItem.vehicle_type))],
                  ['Vehicle Colour', dash(viewItem.vehicle_color)],
                  ['Vehicle Brand', dash(viewItem.vehicle_brand)],
                  ['Plate Colour', dash(viewItem.plate_color)],
                  ['Plate Size', dash(viewItem.plate_size)],
                  ['Plate Type', dash(viewItem.plate_type)],
                  ['Direction', dash(viewItem.direction)],
                  ['Category', dash(viewItem.category)],
                ]}
              />

              <DetailSection
                title="Camera & Timestamps"
                rows={[
                  ['Camera Code', dash(viewItem.camera?.code ?? viewItem.camera?.name)],
                  ['Centre', dash(centre?.code ?? centre?.centre_name)],
                  ['Camera IP', dash(viewItem.camera?.ip_address)],
                  ['Received / Created', fmt(viewItem.created_at)],
                  ['Last Updated', fmt(viewItem.updated_at)],
                  ['ROP Fetch', dash(viewItem.rop_verifications?.[0]?.fetch_status)],
                ]}
              />

              <div className="grid grid-cols-2 gap-3">
                {([
                  ['Plate Image', viewItem.image_url],
                  ['Scene Image', viewItem.scene_image_url],
                ] as [string, string | undefined][]).map(([label, url]) => (
                  <div key={label} className="text-left">
                    <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-neutral-400">{label}</span>
                    {resolveAssetUrl(url) ? (
                      <img
                        src={resolveAssetUrl(url)}
                        alt={label}
                        className="h-28 w-full rounded-[10px] border border-neutral-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-28 w-full items-center justify-center rounded-[10px] border border-dashed border-neutral-200 bg-neutral-50 text-[12px] text-neutral-400">
                        No image
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </SideDrawer>

      {/* ROP verification — view drawer */}
      <SideDrawer
        open={viewRop !== null}
        onOpenChange={(open: boolean) => { if (!open) setViewRop(null); }}
        size="sm"
        title="ROP Verification Details"
        showCloseButton={false}
        footer={
          <button
            type="button"
            onClick={() => setViewRop(null)}
            className="px-6 py-2 bg-[#1f2937] hover:bg-[#111827] text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer"
          >
            Close
          </button>
        }
      >
        {viewRop && (() => {
          const dash = (v?: string | null) => (v && String(v).trim() ? v : '—');
          const cameraBrand = viewRop.anpr_capture?.vehicle_brand;
          const brandMismatch = isBrandMismatch(cameraBrand, viewRop.vehicle_make);
          const vin = (viewRop.chassis_no ?? '').trim();
          const vinNonStandard = vin.length > 0 && !isValidVin(vin);
          return (
            <div className="flex flex-col gap-4 pt-2.5 text-left">
              {/* No driver here on purpose — ROP registers a vehicle and its
                  owner, not whoever is driving it today. */}
              <DetailSection
                title="Owner"
                rows={[
                  ['Owner Name', dash(viewRop.owner_name)],
                  ['Owner Phone', dash(viewRop.owner_phone)],
                  ['Mulkiya Id', dash(viewRop.mulkiya_id)],
                ]}
              />
              <DetailSection
                title="Vehicle"
                rows={[
                  ['Make', dash(viewRop.vehicle_make)],
                  ['Model', dash(viewRop.vehicle_model)],
                  ['Camera Brand', dash(cameraBrand)],
                  ['Reg No', dash(viewRop.reg_no ?? viewRop.anpr_capture?.plate_number)],
                  ['VIN No', dash(viewRop.chassis_no)],
                ]}
              />
              {brandMismatch && (
                <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[12.5px] text-amber-800">
                  The camera read this vehicle as <b>{cameraBrand}</b>, but ROP has it registered as{' '}
                  <b>{viewRop.vehicle_make}</b>. Check the plate was read correctly and matches the car at the lane.
                </p>
              )}
              {vinNonStandard && (
                <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[12.5px] text-amber-800">
                  This VIN is not a standard 17-character VIN (letters and digits, excluding I, O, Q). Verify it against
                  the Mulkiya.
                </p>
              )}
              <DetailSection
                title="Registration"
                rows={[
                  ['Insurance', dash(viewRop.insurance)],
                  ['Reg Expiry', viewRop.reg_expiry ? String(viewRop.reg_expiry).slice(0, 10) : '—'],
                  ['Fetched Date', viewRop.fetched_at ? formatDateTime(viewRop.fetched_at) : '—'],
                  ['Status', <StatusBadge key="s" status={viewRop.fetch_status ?? '—'} coloredText />],
                ]}
              />
            </div>
          );
        })()}
      </SideDrawer>

      {/* ROP verification — edit drawer */}
      <SideDrawer
        open={editingRop !== null}
        onOpenChange={(open: boolean) => { if (!open) setEditingRop(null); }}
        size="sm"
        title="Edit ROP Verification"
        showCloseButton={false}
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditingRop(null)}
              disabled={ropSubmitting}
              className="px-6 py-2 border border-red-500 text-red-500 hover:bg-red-50 font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-rop-form"
              disabled={ropSubmitting || ropVinInvalid}
              className="px-6 py-2 bg-[#1f2937] hover:bg-[#111827] text-white font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer disabled:opacity-60 shadow-sm"
            >
              {ropSubmitting ? 'Saving…' : 'Save'}
            </button>
          </>
        }
      >
        <form id="edit-rop-form" onSubmit={handleRopUpdate} className="flex flex-col gap-4 pt-2.5">
          {([
            ['Owner Name', 'owner_name', 'e.g. Ahmed Al Said'],
            ['Owner Phone', 'owner_phone', 'e.g. 92641753'],
            ['Mulkiya Id', 'mulkiya_id', 'e.g. 5274918360W'],
            ['Make', 'vehicle_make', 'e.g. Toyota'],
            ['Model', 'vehicle_model', 'e.g. Camry'],
            ['Reg No', 'reg_no', 'e.g. 1234 A'],
            ['VIN No', 'chassis_no', 'Chassis / VIN'],
            ['Insurance', 'insurance', 'Insurance provider'],
          ] as [string, keyof UpdateRopVerificationPayload, string][]).map(([label, key, placeholder]) => {
            const value = (ropForm[key] as string) ?? '';
            const vinInvalid = key === 'chassis_no' && ropVinInvalid;
            return (
              <div key={key} className="text-left">
                <label className={labelClass}>{label}</label>
                <input
                  className={vinInvalid ? `${fieldClass} border-red-400 focus:border-red-500` : fieldClass}
                  value={value}
                  onChange={(e) => updateRopForm(key, e.target.value)}
                  placeholder={placeholder}
                  maxLength={key === 'chassis_no' ? 17 : undefined}
                />
                {vinInvalid && (
                  <p className="mt-1 text-[11.5px] text-red-500">
                    VIN must be exactly 17 characters (letters and digits, excluding I, O, Q).
                  </p>
                )}
                {key === 'chassis_no' && ropVinWarning && (
                  <p className="mt-1 text-[11.5px] text-amber-600">
                    The VIN from ROP is not a standard 17-character VIN. Verify it against the Mulkiya — you can still
                    save the other fields.
                  </p>
                )}
                {key === 'vehicle_make' &&
                  isBrandMismatch(editingRop?.anpr_capture?.vehicle_brand, value) && (
                    <p className="mt-1 text-[11.5px] text-amber-600">
                      Camera read the brand as {editingRop?.anpr_capture?.vehicle_brand}.
                    </p>
                  )}
              </div>
            );
          })}
          <div className="text-left">
            <label className={labelClass}>Reg Expiry</label>
            <input
              type="date"
              className={fieldClass}
              value={(ropForm.reg_expiry as string) ?? ''}
              onChange={(e) => updateRopForm('reg_expiry', e.target.value)}
            />
          </div>
          <div className="text-left">
            <label className={labelClass}>Fetch Status</label>
            <CustomSelect
              label="Select Status"
              value={(ropForm.fetch_status as string) ?? ''}
              onChange={(val) => updateRopForm('fetch_status', val)}
              options={[
                { label: 'Pending', value: 'Pending' },
                { label: 'Fetched', value: 'Fetched' },
                { label: 'Failed', value: 'Failed' },
              ]}
            />
          </div>
        </form>
      </SideDrawer>

      <ConfirmationModal
        variant="danger"
        isOpen={!!ropDeleteTarget}
        onClose={() => setRopDeleteTarget(null)}
        onConfirm={() => void confirmRopDelete()}
        title="Delete ROP Verification"
        message={`This will permanently delete the ROP verification for **${ropDeleteTarget?.owner_name ?? ropDeleteTarget?.reg_no ?? 'this record'}**. **This action cannot be undone.**`}
        confirmText="Yes, Delete"
        isSubmitting={rowDeleting}
      />

      <ConfirmationModal
        variant="danger"
        isOpen={!!captureDeleteTarget}
        onClose={() => setCaptureDeleteTarget(null)}
        onConfirm={() => void confirmCaptureDelete()}
        title="Delete ANPR Capture"
        message={`This will permanently delete the capture for plate **${captureDeleteTarget?.plate ?? ''}**. **This action cannot be undone.**`}
        confirmText="Yes, Delete"
        isSubmitting={rowDeleting}
      />
    </div>
  );
};

export default VehicleRecordsPage;
