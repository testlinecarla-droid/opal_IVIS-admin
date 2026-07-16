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
import { AppointmentCustomerModal } from '@/features/appointments/components/AppointmentCustomerModal';
import type { ApiAppointment } from '@/types/appointment.interface';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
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

  const [showWalkInModal, setShowWalkInModal] = useState(false);

  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [customerTarget, setCustomerTarget] = useState<AppointmentListRow | null>(null);

  const openCustomer = (row: AppointmentListRow) => {
    setCustomerTarget(row);
    setShowCustomerModal(true);
  };

  const [showConvertModal, setShowConvertModal] = useState(false);
  const [convertTarget, setConvertTarget] = useState<ApiAppointment | null>(null);

  const openConvert = (appointment: ApiAppointment) => {
    setConvertTarget(appointment);
    setShowConvertModal(true);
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

      <AppointmentWalkInModal
        open={showWalkInModal}
        isSubmitting={appointmentsApi.isSubmitting}
        onClose={() => setShowWalkInModal(false)}
        onCreate={appointmentsApi.createAppointment}
        plateLookup={appointmentsApi.plateLookup}
      />

      <AppointmentCustomerModal
        open={showCustomerModal}
        row={customerTarget}
        isSubmitting={appointmentsApi.isSubmitting}
        onClose={() => {
          setShowCustomerModal(false);
          setCustomerTarget(null);
        }}
        onSave={appointmentsApi.updateCustomer}
      />

      <ConfirmationModal
        variant="info"
        isOpen={showConvertModal}
        confirmText="Yes, Convert"
        onClose={() => {
          setShowConvertModal(false);
          setConvertTarget(null);
        }}
        onConfirm={async () => {
          if (convertTarget) {
            const job = await appointmentsApi.convertToJob(convertTarget.id);
            setShowConvertModal(false);
            setConvertTarget(null);
            if (job) {
              toast.success('Job created from appointment.');
              router.push(ROUTES.JOB_DETAIL.replace(':id', job.id));
            } else {
              toast.error(appointmentsApi.error || 'Failed to convert appointment to a job.');
            }
          }
        }}
        title="Convert to Job"
        message="Create an inspection job from this appointment? The appointment will be locked as Converted."
        isSubmitting={appointmentsApi.isSubmitting}
      />
    </div>
  );
};

export default AppointmentsPage;
