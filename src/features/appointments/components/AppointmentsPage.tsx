import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ROUTES } from '@/constants/routes';
import { useAppointments } from '../hooks/useAppointments';
import type { AppointmentListRow } from '../types';
import { MONTH_NAMES } from '@/constants/appointments';
import { AppointmentsToolbar } from '@/features/appointments/components/AppointmentsToolbar';
import { AppointmentsCalendarView } from '@/features/appointments/components/AppointmentsCalendarView';
import { AppointmentsListView } from '@/features/appointments/components/AppointmentsListView';
import { AppointmentViewDrawer } from '@/features/appointments/components/AppointmentViewDrawer';
import { AppointmentWalkInModal } from '@/features/appointments/components/AppointmentWalkInModal';
import { AppointmentConvertModal } from '@/features/appointments/components/AppointmentConvertModal';
import { toAppointmentListRow } from '@/features/appointments/mappers';
import type { ApiAppointment } from '@/types/appointment.interface';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { appointmentService } from '@/features/appointments/api/appointments.api';
import { getApiErrorMessage } from '@/lib/apiResponse';
import {
  AuditLogToolbarButton,
  EntityAuditLogView,
  useEntityAuditLogToggle,
} from '@/features/audit-logs/hooks/useEntityAuditLogToggle';

type BookingTypeFilter = 'All' | 'Walk-in' | 'Online';

const AppointmentsPage: React.FC = () => {
  const router = useRouter();
  const { showLogs, openLogs, closeLogs } = useEntityAuditLogToggle();

  const [bookingTypeFilter, setBookingTypeFilter] = useState<BookingTypeFilter>('All');
  const effectiveBookingType = bookingTypeFilter === 'All' ? undefined : bookingTypeFilter;
  const appointmentsApi = useAppointments(effectiveBookingType);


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

  const [showViewDrawer, setShowViewDrawer] = useState(false);
  const [viewTarget, setViewTarget] = useState<ApiAppointment | null>(null);

  const openView = (appt: ApiAppointment) => {
    setViewTarget(appt);
    setShowViewDrawer(true);
  };

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AppointmentListRow | null>(null);

  const openDelete = (row: AppointmentListRow) => {
    setDeleteTarget(row);
    setShowDeleteModal(true);
  };

  // Cancelling is not deleting: the visit was booked and is being called off,
  // so the row stays as a record and the payment is reversed with it.
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<AppointmentListRow | null>(null);

  const openCancel = (row: AppointmentListRow) => {
    setCancelTarget(row);
    setShowCancelModal(true);
  };

  const [showWalkInModal, setShowWalkInModal] = useState(false);

  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [customerTarget, setCustomerTarget] = useState<AppointmentListRow | null>(null);

  const openCustomer = (row: AppointmentListRow) => {
    setCustomerTarget(row);
    setShowCustomerModal(true);
  };

  // Customer details and Convert to Job are one flow now — the same modal,
  // entered at step 1 either way. "Add Customer Details" saves and closes;
  // converting continues through the summary to job creation.
  const openConvert = (appointment: ApiAppointment) => {
    setCustomerTarget(toAppointmentListRow(appointment, 0));
    setShowCustomerModal(true);
    setShowViewDrawer(false);
    setViewTarget(null);
  };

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
      {showLogs ? (
        <EntityAuditLogView entityType="Appointment" onBack={closeLogs} />
      ) : (
        <>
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
            showBookingTypeFilter={true}
            bookingTypeFilter={bookingTypeFilter}
            onBookingTypeFilterChange={setBookingTypeFilter}
            canCreateWalkIn={bookingTypeFilter !== 'Online'}
            onNewWalkIn={() => setShowWalkInModal(true)}
            rightElement={<AuditLogToolbarButton onClick={openLogs} />}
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
              onDelete={openDelete}
              onCancel={openCancel}
              onEditCustomer={openCustomer}
              onConvert={(row) => openConvert(row.raw)}
            />
          )}
        </>
      )}

      <AppointmentViewDrawer
        open={showViewDrawer}
        appointment={viewTarget}
        onOpenChange={(open) => {
          setShowViewDrawer(open);
          if (!open) setViewTarget(null);
        }}
        onConvert={openConvert}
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

      <ConfirmationModal
        variant="warning"
        isOpen={showCancelModal}
        onClose={() => {
          setShowCancelModal(false);
          setCancelTarget(null);
        }}
        onConfirm={async () => {
          if (!cancelTarget) return;
          try {
            await appointmentService.cancel(cancelTarget.id);
            toast.success('Appointment cancelled.');
            void appointmentsApi.fetchList();
          } catch (err) {
            toast.error(getApiErrorMessage(err, 'Failed to cancel appointment.'));
          } finally {
            setShowCancelModal(false);
            setCancelTarget(null);
          }
        }}
        title="Cancel Appointment"
        message="Cancel this appointment? Any payment recorded against it will be cancelled too. The appointment stays visible as a record."
        isSubmitting={appointmentsApi.isSubmitting}
      />

      <AppointmentWalkInModal
        open={showWalkInModal}
        isSubmitting={appointmentsApi.isSubmitting}
        onClose={() => setShowWalkInModal(false)}
        onCreate={appointmentsApi.createAppointment}
        checkPlateEligibility={appointmentsApi.plateEligibility}
        onConverted={(job) => {
          setShowWalkInModal(false);
          router.push(ROUTES.JOB_DETAIL.replace(':id', job.id));
        }}
      />

      <AppointmentConvertModal
        open={showCustomerModal}
        row={customerTarget}
        isSubmitting={appointmentsApi.isSubmitting}
        onClose={() => {
          setShowCustomerModal(false);
          setCustomerTarget(null);
        }}
        onSave={appointmentsApi.updateCustomer}
        onConvert={async (id, assignment) => {
          const job = await appointmentsApi.convertToJob(id, assignment);
          if (!job) {
            toast.error(
              appointmentsApi.error || 'Failed to convert appointment to a job.',
            );
          }
          return job;
        }}
        onDone={(job) => {
          setShowCustomerModal(false);
          setCustomerTarget(null);
          router.push(ROUTES.JOB_DETAIL.replace(':id', job.id));
        }}
      />

    </div>
  );
};

export default AppointmentsPage;
