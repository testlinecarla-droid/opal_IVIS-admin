import React, { useState } from 'react';
import { toast } from 'sonner';
import { useAppointments } from '../hooks/useAppointments';
import type { AppointmentListRow } from '../types';
import { MONTH_NAMES } from '@/constants/appointments';
import { AppointmentsToolbar } from '@/features/appointments/components/AppointmentsToolbar';
import { AppointmentsCalendarView } from '@/features/appointments/components/AppointmentsCalendarView';
import { AppointmentsListView } from '@/features/appointments/components/AppointmentsListView';
import { AppointmentViewDrawer } from '@/features/appointments/components/AppointmentViewDrawer';
import type { ApiAppointment } from '@/types/appointment.interface';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';

type BookingTypeFilter = 'All' | 'Walk-in' | 'Online';

const AppointmentsPage: React.FC = () => {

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
        showBookingTypeFilter={true}
        bookingTypeFilter={bookingTypeFilter}
        onBookingTypeFilterChange={setBookingTypeFilter}
        canCreateWalkIn={false}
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
        />
      )}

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
