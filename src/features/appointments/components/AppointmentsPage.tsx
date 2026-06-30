import React, { useState } from 'react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { ROUTES } from '@/constants/routes';
import { jobService } from '@/features/jobs/api/jobs.api';
import { getApiErrorMessage } from '@/lib/apiResponse';
import { buildAnprCapturePayload, emptyAnprCaptureForm } from '@/features/anpr/buildAnprCapturePayload';
import { useAppointments } from '../hooks/useAppointments';
import { useIntake } from '@/features/intake/IntakeContext';
import { useAuth } from '@/features/auth/components/AuthProvider';
import { MASTER_LOOKUP_PRESETS, useMasterLookups } from '@/hooks/useMasterLookups';
import { anprCaptureService } from '@/features/anpr/api/anpr.api';
import type { AppointmentListRow } from '../types';
import { MONTH_NAMES } from '@/constants/appointments';
import { getDaysInMonth } from '@/utils/calendarGrid';
import { omanDateToISO } from '@/utils/format';
import { AppointmentsToolbar } from '@/features/appointments/components/AppointmentsToolbar';
import { AppointmentsCalendarView } from '@/features/appointments/components/AppointmentsCalendarView';
import { AppointmentsListView } from '@/features/appointments/components/AppointmentsListView';
import { WalkInEntryDrawer } from '@/features/appointments/components/WalkInEntryDrawer';
import { AppointmentViewDrawer } from '@/features/appointments/components/AppointmentViewDrawer';
import type { ApiAppointment, WalkInFormState } from '@/types/appointment.interface';
import { toastAppointmentValidationErrors } from '@/utils/apiErrorToast';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';

const emptyWalkInForm = (): WalkInFormState => ({
  plate: '',
  customerName: '',
  phoneNumber: '',
  ownerName: '',
  plateColour: '',
  type: '',
  vehicleCategory: '',
  chassisNo: '',
  mulkiyaId: '',
  day: String(new Date().getDate()),
});

type BookingTypeFilter = 'All' | 'Walk-in' | 'Online';

interface AppointmentsPageProps {
  /** When set, the page is locked to one booking kind and the toggle is hidden. */
  lockedBookingType?: 'Walk-in' | 'Online';
}

const AppointmentsPage: React.FC<AppointmentsPageProps> = ({ lockedBookingType }) => {
  const router = useRouter();
  const intake = useIntake();
  const { user } = useAuth();
  const { centres, lines, cameras } = useMasterLookups({
    include: MASTER_LOOKUP_PRESETS.appointments,
  });

  // Design B: All/Walk-in/Online toggle. When lockedBookingType is set (Design A
  // separate-menu page), the toggle is hidden and the filter is forced.
  const [bookingTypeFilter, setBookingTypeFilter] = useState<BookingTypeFilter>('All');
  const effectiveBookingType =
    lockedBookingType ?? (bookingTypeFilter === 'All' ? undefined : bookingTypeFilter);
  const appointmentsApi = useAppointments(effectiveBookingType);

  // Centre/Line come from the logged-in operator; fall back to the first master record.
  const centreId = user?.center_id || centres[0]?.id || '';
  const lineId = user?.line_ids?.[0] || lines[0]?.id || '';
  const centreName =
    user?.center || centres.find((c) => c.id === centreId)?.name || '—';
  const lineName =
    user?.line || lines.find((l) => l.id === lineId)?.name || '—';

  const [currentYear, setCurrentYear] = useState(String(new Date().getFullYear()));
  const [currentMonth, setCurrentMonth] = useState(MONTH_NAMES[new Date().getMonth()]);
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');

  const handlePrevMonth = () => {
    const idx = MONTH_NAMES.indexOf(currentMonth as (typeof MONTH_NAMES)[number]);
    if (idx === 0) {
      setCurrentMonth(MONTH_NAMES[11]);
      setCurrentYear((prev) => String(parseInt(prev, 10) - 1));
    } else {
      setCurrentMonth(MONTH_NAMES[idx - 1]);
    }
  };

  const handleNextMonth = () => {
    const idx = MONTH_NAMES.indexOf(currentMonth as (typeof MONTH_NAMES)[number]);
    if (idx === 11) {
      setCurrentMonth(MONTH_NAMES[0]);
      setCurrentYear((prev) => String(parseInt(prev, 10) + 1));
    } else {
      setCurrentMonth(MONTH_NAMES[idx + 1]);
    }
  };

  const [showNewModal, setShowNewModal] = useState(false);
  const [showViewDrawer, setShowViewDrawer] = useState(false);
  const [viewTarget, setViewTarget] = useState<ApiAppointment | null>(null);

  const openView = (appt: ApiAppointment) => {
    setViewTarget(appt);
    setShowViewDrawer(true);
  };

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AppointmentListRow | null>(null);

  const [walkInForm, setWalkInForm] = useState<WalkInFormState>(emptyWalkInForm());

  const resetWalkInState = () => {
    setWalkInForm(emptyWalkInForm());
  };

  const updateWalkInForm = <K extends keyof WalkInFormState>(
    key: K,
    value: WalkInFormState[K]
  ) => {
    setWalkInForm((prev) => ({ ...prev, [key]: value }));
  };

  const openEdit = (row: AppointmentListRow) => {
    const appt = row.raw;
    const d = new Date(appt.appointment_at);
    setWalkInForm({
      id: appt.id,
      customerName: appt.customer?.customer_name ?? '',
      phoneNumber: appt.customer?.phone ?? '',
      ownerName: appt.customer?.owner_name ?? '',
      plateColour: appt.anprCapture?.plate_color ?? '',
      plate: appt.vehicleRecord?.plate_number ?? appt.anprCapture?.plate_number ?? '',
      type: appt.vehicleRecord?.vehicle_type ?? appt.anprCapture?.vehicle_type ?? '',
      vehicleCategory: appt.vehicleRecord?.vehicleMaster?.charge_category_id ?? '',
      chassisNo: appt.vehicleRecord?.chassis_no ?? appt.customer?.chassis_no ?? '',
      mulkiyaId: appt.customer?.mulkiya_id ?? appt.customer?.id_number ?? '',
      day: String(d.getDate()),
    });
    setShowNewModal(true);
  };

  const openDelete = (row: AppointmentListRow) => {
    setDeleteTarget(row);
    setShowDeleteModal(true);
  };

  const handleSaveWalkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !walkInForm.plate.trim() ||
      !walkInForm.customerName.trim() ||
      !walkInForm.phoneNumber.trim()
    ) {
      toast.error('Customer name, phone number and plate number are required');
      return;
    }

    const appointmentAt = omanDateToISO(
      parseInt(currentYear, 10),
      MONTH_NAMES.indexOf(currentMonth as (typeof MONTH_NAMES)[number]),
      parseInt(walkInForm.day, 10) || new Date().getDate(),
      10,
      0,
    );

    if (walkInForm.id) {
      // Edit mode
      const updated = await appointmentsApi.updateAppointment(walkInForm.id, {
        plate_number: walkInForm.plate.trim(),
        customer_name: walkInForm.customerName.trim(),
        customer_phone: walkInForm.phoneNumber.trim(),
        owner_name: walkInForm.ownerName.trim() || undefined,
        plate_color: walkInForm.plateColour.trim() || undefined,
        mulkiya_id: walkInForm.mulkiyaId.trim() || undefined,
        chassis_no: walkInForm.chassisNo.trim() || undefined,
        vehicle_type: walkInForm.type || undefined,
        charge_category_id: walkInForm.vehicleCategory || undefined,
        appointment_at: appointmentAt,
      });

      if (updated) {
        toast.success('Appointment updated successfully');
        resetWalkInState();
        setShowNewModal(false);
      } else {
        toast.error(appointmentsApi.error || 'Failed to update appointment');
      }
    } else {
      // Create mode
      let anprId = intake.anprCaptureId;
      if (!anprId && cameras[0]) {
        const capturePayload = buildAnprCapturePayload({
          ...emptyAnprCaptureForm(),
          plateNumber: walkInForm.plate.trim(),
          cameraId: cameras[0].id,
          vehicleType: walkInForm.type,
        });
        const capture = await anprCaptureService.create(capturePayload);
        anprId = capture.id;
        intake.setFromAnpr(capture);
      }

      const { data: created, error: createError } = await appointmentsApi.createAppointment({
        anpr_capture_id: anprId,
        centre_id: centreId || undefined,
        line_id: lineId || undefined,
        plate_number: walkInForm.plate.trim(),
        customer_name: walkInForm.customerName.trim(),
        customer_phone: walkInForm.phoneNumber.trim(),
        owner_name: walkInForm.ownerName.trim() || undefined,
        plate_color: walkInForm.plateColour.trim() || undefined,
        mulkiya_id: walkInForm.mulkiyaId.trim() || undefined,
        chassis_no: walkInForm.chassisNo.trim() || undefined,
        vehicle_type: walkInForm.type || undefined,
        charge_category_id: walkInForm.vehicleCategory || undefined,
        appointment_at: appointmentAt,
        status: 'Scheduled',
        booking_type: 'Walk-in',
        sync_customer: true,
      });

      if (created) {
        intake.setFromAppointment(created);
        toast.success('Appointment created');
        resetWalkInState();
        setShowNewModal(false);
      } else if (createError) {
        toastAppointmentValidationErrors(createError);
      }
    }
  };

  // Convert the walk-in to a job: ensure the appointment exists (create if new),
  // then call the convert endpoint and open the job detail wizard.
  const handleConvertToJob = async () => {
    if (
      !walkInForm.plate.trim() ||
      !walkInForm.customerName.trim() ||
      !walkInForm.phoneNumber.trim()
    ) {
      toast.error('Customer name, phone number and plate number are required');
      return;
    }

    let appointmentId = walkInForm.id;

    if (!appointmentId) {
      const appointmentAt = omanDateToISO(
        parseInt(currentYear, 10),
        MONTH_NAMES.indexOf(currentMonth as (typeof MONTH_NAMES)[number]),
        parseInt(walkInForm.day, 10) || new Date().getDate(),
        10,
        0,
      );
      let anprId = intake.anprCaptureId;
      if (!anprId && cameras[0]) {
        const capture = await anprCaptureService.create(
          buildAnprCapturePayload({
            ...emptyAnprCaptureForm(),
            plateNumber: walkInForm.plate.trim(),
            cameraId: cameras[0].id,
            vehicleType: walkInForm.type,
          }),
        );
        anprId = capture.id;
        intake.setFromAnpr(capture);
      }

      const { data: created, error: createError } = await appointmentsApi.createAppointment({
        anpr_capture_id: anprId,
        centre_id: centreId || undefined,
        line_id: lineId || undefined,
        plate_number: walkInForm.plate.trim(),
        customer_name: walkInForm.customerName.trim(),
        customer_phone: walkInForm.phoneNumber.trim(),
        owner_name: walkInForm.ownerName.trim() || undefined,
        plate_color: walkInForm.plateColour.trim() || undefined,
        mulkiya_id: walkInForm.mulkiyaId.trim() || undefined,
        chassis_no: walkInForm.chassisNo.trim() || undefined,
        vehicle_type: walkInForm.type || undefined,
        charge_category_id: walkInForm.vehicleCategory || undefined,
        appointment_at: appointmentAt,
        status: 'Scheduled',
        booking_type: 'Walk-in',
        sync_customer: true,
      });
      if (!created) {
        if (createError) toastAppointmentValidationErrors(createError);
        return;
      }
      appointmentId = created.id;
    }

    try {
      const job = await jobService.createFromAppointment(appointmentId);
      toast.success('Job created from appointment');
      resetWalkInState();
      setShowNewModal(false);
      router.push(ROUTES.JOB_DETAIL.replace(':id', job.id));
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to convert appointment to job'));
    }
  };

  const daysInMonth = getDaysInMonth(currentYear, currentMonth);

  return (
    <div
      className="flex flex-col gap-4"
      style={{
        marginLeft: '20px',
        marginRight: '20px',
        paddingBottom: '40px',
        marginTop: '6px',
      }}
    >
      <AppointmentsToolbar
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        currentMonth={currentMonth}
        currentYear={currentYear}
        onPrevMonth={handlePrevMonth}
        onNextMonth={handleNextMonth}
        onYearChange={setCurrentYear}
        searchQuery={appointmentsApi.searchQuery}
        onSearchChange={appointmentsApi.setSearchQuery}
        showBookingTypeFilter={!lockedBookingType}
        bookingTypeFilter={bookingTypeFilter}
        onBookingTypeFilterChange={setBookingTypeFilter}
        canCreateWalkIn={lockedBookingType === 'Walk-in'}
        onNewWalkIn={() => {
          resetWalkInState();
          setShowNewModal(true);
        }}
      />

      {viewMode === 'calendar' ? (
        <AppointmentsCalendarView
          currentMonth={currentMonth}
          currentYear={currentYear}
          appointments={appointmentsApi.calendarItems}
          onAppointmentClick={(appt) => openView(appt.raw)}
        />
      ) : (
        <AppointmentsListView
          rows={appointmentsApi.listRows}
          searchQuery={appointmentsApi.searchQuery}
          isLoading={appointmentsApi.isLoading}
          onView={(row) => openView(row.raw)}
          onEdit={openEdit}
          onDelete={openDelete}
        />
      )}

      <WalkInEntryDrawer
        open={showNewModal}
        onOpenChange={(open) => {
          setShowNewModal(open);
          if (!open) resetWalkInState();
        }}
        currentMonth={currentMonth}
        currentYear={currentYear}
        daysInMonth={daysInMonth}
        form={walkInForm}
        centreName={centreName}
        lineName={lineName}
        onSubmit={handleSaveWalkIn}
        onConvertToJob={() => {
          void handleConvertToJob();
        }}
        onFormChange={updateWalkInForm}
      />

      <AppointmentViewDrawer
        open={showViewDrawer}
        appointment={viewTarget}
        onOpenChange={(open) => {
          setShowViewDrawer(open);
          if (!open) setViewTarget(null);
        }}
      />

      <ConfirmationModal
        variant="danger"
        isOpen={showDeleteModal}
        onClose={() => {
          setShowDeleteModal(false);
          setDeleteTarget(null);
        }}
        onConfirm={async () => {
          if (deleteTarget) {
            const success = await appointmentsApi.deleteAppointment(deleteTarget.id);
            if (success) {
              toast.success('Appointment deleted successfully.');
            } else {
              toast.error(appointmentsApi.error || 'Failed to delete appointment.');
            }
            setShowDeleteModal(false);
            setDeleteTarget(null);
          }
        }}
        title="Delete Appointment"
        message="Are you sure you want to delete this Appointment? This action cannot be undone."
        isSubmitting={appointmentsApi.isSubmitting}
      />
    </div>
  );
};

export default AppointmentsPage;
