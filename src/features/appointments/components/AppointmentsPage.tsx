import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { buildAnprCapturePayload } from '@/features/anpr/buildAnprCapturePayload';
import { useAppointments } from '../hooks/useAppointments';
import { useIntake } from '@/features/intake/IntakeContext';
import { MASTER_LOOKUP_PRESETS, useMasterLookups } from '@/hooks/useMasterLookups';
import { anprCaptureService } from '@/features/anpr/api/anpr.api';
import type { AppointmentCalendarItem } from '../types';
import { MONTH_NAMES } from '@/constants/appointments';
import { getDaysInMonth } from '@/utils/calendarGrid';
import { AppointmentsToolbar } from '@/features/appointments/components/AppointmentsToolbar';
import { AppointmentsCalendarView } from '@/features/appointments/components/AppointmentsCalendarView';
import { AppointmentsListView } from '@/features/appointments/components/AppointmentsListView';
import { WalkInEntryDrawer } from '@/features/appointments/components/WalkInEntryDrawer';
import { AppointmentDetailModal } from '@/features/appointments/components/AppointmentDetailModal';
import type { WalkInFormState, WalkInPaymentState } from '@/types/appointment.interface';
import { toastAppointmentValidationErrors } from '@/utils/apiErrorToast';

const emptyWalkInForm = (): WalkInFormState => ({
  plate: '',
  customerName: '',
  phoneNumber: '',
  type: '',
  vehicleNo: '',
  chassisNo: '',
  mulkiyaId: '',
  day: String(new Date().getDate()),
});

const emptyWalkInPayment = (): WalkInPaymentState => ({
  phone: '',
  amount: '',
  type: 'Paid',
  mode: 'Cash',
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

  const [walkInForm, setWalkInForm] = useState<WalkInFormState>(emptyWalkInForm());
  const [walkInPayment, setWalkInPayment] =
    useState<WalkInPaymentState>(emptyWalkInPayment);

  const resetWalkInState = () => {
    setWalkInForm(emptyWalkInForm());
    setWalkInPayment(emptyWalkInPayment());
  };

  const updateWalkInForm = <K extends keyof WalkInFormState>(
    key: K,
    value: WalkInFormState[K]
  ) => {
    setWalkInForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateWalkInPayment = <K extends keyof WalkInPaymentState>(
    key: K,
    value: WalkInPaymentState[K]
  ) => {
    setWalkInPayment((prev) => ({ ...prev, [key]: value }));
  };

  const handleCreateWalkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !walkInForm.plate.trim() ||
      !walkInForm.customerName.trim() ||
      !walkInForm.phoneNumber.trim()
    ) {
      toast.error('Plate, customer name, and phone are required');
      return;
    }

    let anprId = intake.anprCaptureId;
    if (!anprId && cameras[0]) {
      const capture = await anprCaptureService.create(
        buildAnprCapturePayload(walkInForm.plate.trim(), cameras[0].id)
      );
      anprId = capture.id;
      intake.setFromAnpr(capture);
    }

    const appointmentAt = new Date(
      parseInt(currentYear, 10),
      MONTH_NAMES.indexOf(currentMonth as (typeof MONTH_NAMES)[number]),
      parseInt(walkInForm.day, 10) || new Date().getDate(),
      10,
      0
    ).toISOString();

    const paymentType = walkInPayment.type === 'FOC' ? 'Unpaid' : 'Paid';
    const parsedAmount = parseFloat(walkInPayment.amount);
    const amount =
      paymentType === 'Paid' && !Number.isNaN(parsedAmount) ? parsedAmount : undefined;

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
      payment_mode: walkInPayment.mode,
      type: paymentType,
      ...(amount !== undefined ? { amount } : {}),
    });

    if (created) {
      intake.setFromAppointment(created);
      toast.success('Appointment created');
      resetWalkInState();
      setShowNewModal(false);
    } else if (createError) {
      toastAppointmentValidationErrors(createError);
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
        payment={walkInPayment}
        onSubmit={handleCreateWalkIn}
        onConvertToJob={() => {
          void handleCreateWalkIn({ preventDefault: () => undefined } as React.FormEvent);
        }}
        onFormChange={updateWalkInForm}
        onPaymentChange={updateWalkInPayment}
      />

      {showDetailModal && selectedAppointment && (
        <AppointmentDetailModal
          appointment={selectedAppointment}
          currentMonth={currentMonth}
          currentYear={currentYear}
          onClose={() => setShowDetailModal(false)}
        />
      )}
    </div>
  );
};

export default AppointmentsPage;
