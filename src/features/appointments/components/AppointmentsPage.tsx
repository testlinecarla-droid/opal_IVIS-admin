import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { buildAnprCapturePayload, emptyAnprCaptureForm } from '@/features/anpr/buildAnprCapturePayload';
import { useAppointments } from '../hooks/useAppointments';
import { useIntake } from '@/features/intake/IntakeContext';
import { MASTER_LOOKUP_PRESETS, useMasterLookups } from '@/hooks/useMasterLookups';
import { anprCaptureService } from '@/features/anpr/api/anpr.api';
import type { AppointmentCalendarItem, AppointmentListRow } from '../types';
import { MONTH_NAMES } from '@/constants/appointments';
import { getDaysInMonth } from '@/utils/calendarGrid';
import { AppointmentsToolbar } from '@/features/appointments/components/AppointmentsToolbar';
import { AppointmentsCalendarView } from '@/features/appointments/components/AppointmentsCalendarView';
import { AppointmentsListView } from '@/features/appointments/components/AppointmentsListView';
import { WalkInEntryDrawer } from '@/features/appointments/components/WalkInEntryDrawer';
import { AppointmentDetailModal } from '@/features/appointments/components/AppointmentDetailModal';
import type { WalkInFormState } from '@/types/appointment.interface';
import { toastAppointmentValidationErrors } from '@/utils/apiErrorToast';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';

const emptyWalkInForm = (): WalkInFormState => ({
  plate: '',
  customerName: '',
  phoneNumber: '',
  ownerName: '',
  plateColour: '',
  type: '',
  vehicleCategory: 'N/A',
  chassisNo: '',
  mulkiyaId: '',
  day: String(new Date().getDate()),
});

const AppointmentsPage: React.FC = () => {
  const intake = useIntake();
  const { centres, lines, cameras } = useMasterLookups({
    include: MASTER_LOOKUP_PRESETS.appointments,
  });
  const appointmentsApi = useAppointments();

  const [centreId, setCentreId] = useState('');
  const [lineId, setLineId] = useState('');

  useEffect(() => {
    if (centres.length && !centreId) setCentreId(centres[0].id);
    if (lines.length && !lineId) setLineId(lines[0].id);
  }, [centres, lines, centreId, lineId]);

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
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedAppointment, setSelectedAppointment] =
    useState<AppointmentCalendarItem | null>(null);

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
      customerName: appt.customer_name ?? '',
      phoneNumber: appt.customer_phone ?? '',
      ownerName: appt.customer_name ?? '',
      plate: appt.plate_number ?? '',
      plateColour: appt.anprCapture?.plate_color || 'Green',
      type: appt.vehicleRecord?.vehicle_type || 'Sedan',
      vehicleCategory: 'N/A',
      chassisNo: appt.chassis_no ?? '',
      mulkiyaId: appt.mulkiya_id ?? '',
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
      !walkInForm.phoneNumber.trim() ||
      !walkInForm.ownerName.trim() ||
      !walkInForm.plateColour.trim() ||
      !walkInForm.type.trim() ||
      !walkInForm.vehicleCategory.trim()
    ) {
      toast.error('Please fill in all required fields');
      return;
    }

    const appointmentAt = new Date(
      parseInt(currentYear, 10),
      MONTH_NAMES.indexOf(currentMonth as (typeof MONTH_NAMES)[number]),
      parseInt(walkInForm.day, 10) || new Date().getDate(),
      10,
      0
    ).toISOString();

    if (walkInForm.id) {
      // Edit mode
      const updated = await appointmentsApi.updateAppointment(walkInForm.id, {
        plate_number: walkInForm.plate.trim(),
        customer_name: walkInForm.customerName.trim(),
        customer_phone: walkInForm.phoneNumber.trim(),
        mulkiya_id: walkInForm.mulkiyaId.trim() || undefined,
        chassis_no: walkInForm.chassisNo.trim() || undefined,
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
          plateColor: walkInForm.plateColour,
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
        mulkiya_id: walkInForm.mulkiyaId.trim() || undefined,
        chassis_no: walkInForm.chassisNo.trim() || undefined,
        appointment_at: appointmentAt,
        status: 'Scheduled',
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
          onAppointmentClick={(appt) => {
            setSelectedAppointment(appt);
            setShowDetailModal(true);
          }}
        />
      ) : (
        <AppointmentsListView
          rows={appointmentsApi.listRows}
          searchQuery={appointmentsApi.searchQuery}
          isLoading={appointmentsApi.isLoading}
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
        onSubmit={handleSaveWalkIn}
        onConvertToJob={() => {
          void handleSaveWalkIn({ preventDefault: () => undefined } as React.FormEvent);
        }}
        onFormChange={updateWalkInForm}
      />

      {showDetailModal && selectedAppointment && (
        <AppointmentDetailModal
          appointment={selectedAppointment}
          currentMonth={currentMonth}
          currentYear={currentYear}
          onClose={() => setShowDetailModal(false)}
        />
      )}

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
