import React from 'react';
import { Calendar, dateFnsLocalizer } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { enUS } from 'date-fns/locale';
import type { AppointmentCalendarItem } from '@/features/appointments/types';
import { MONTH_NAMES } from '@/constants/appointments';

import 'react-big-calendar/lib/css/react-big-calendar.css';

const locales = {
  'en-US': enUS,
};

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales,
});

interface AppointmentsCalendarViewProps {
  currentMonth: string;
  currentYear: string;
  appointments: AppointmentCalendarItem[];
  onAppointmentClick: (appointment: AppointmentCalendarItem) => void;
}

export const AppointmentsCalendarView: React.FC<AppointmentsCalendarViewProps> = ({
  currentMonth,
  currentYear,
  appointments,
  onAppointmentClick,
}) => {
  const monthIdx = MONTH_NAMES.indexOf(currentMonth as typeof MONTH_NAMES[number]);
  const viewDate = new Date(parseInt(currentYear, 10), monthIdx >= 0 ? monthIdx : new Date().getMonth(), 1);

  const events = appointments.map((appt) => {
    const start = appt.raw?.appointment_at
      ? new Date(appt.raw.appointment_at)
      : new Date(parseInt(appt.year, 10), MONTH_NAMES.indexOf(appt.month as typeof MONTH_NAMES[number]), appt.day);
    const end = new Date(start.getTime() + 60 * 60 * 1000); // 1 hour duration
    return {
      id: appt.id,
      title: appt.plate,
      start,
      end,
      resource: appt,
    };
  });

  // Total appointments per calendar day (keyed YYYY-MM-DD) for the day-cell badge.
  const countByDay = events.reduce<Record<string, number>>((acc, ev) => {
    const key = format(ev.start, 'yyyy-MM-dd');
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="bg-white border border-neutral-200 rounded-2xl shadow-sm overflow-hidden">
      <div style={{ height: '700px' }}>
        <Calendar
          localizer={localizer}
          events={events}
          date={viewDate}
          onNavigate={() => { }}
          toolbar={false}
          defaultView="month"
          views={['month']}
          formats={{
            weekdayFormat: (date, culture, localizer) =>
              localizer?.format(date, 'EEEE', culture) || '',
          }}
          onSelectEvent={(event) => onAppointmentClick(event.resource)}
          eventPropGetter={() => ({
            style: {
              backgroundColor: 'transparent',
              border: 'none',
              padding: '0px',
              boxShadow: 'none',
            },
          })}
          components={{
            month: {
              dateHeader: ({ date, label }) => {
                const count = countByDay[format(date, 'yyyy-MM-dd')] ?? 0;
                return (
                  <div className="flex items-center justify-between px-1">
                    <span>{label}</span>
                    {count > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#1f2937] px-1.5 text-[10px] font-bold text-white">
                        {count}
                      </span>
                    )}
                  </div>
                );
              },
            },
            event: ({ event }) => {
              const appt = event.resource;
              // Cancelled → light orange; everything else (Queued/Scheduled/Converted) → green.
              const isCancelled = appt.status !== 'green';
              return (
                <button
                  type="button"
                  className="w-full text-center block rounded-md px-2 py-0.5 text-[11px] font-bold border transition-all cursor-pointer truncate"
                  style={{
                    backgroundColor: isCancelled ? '#FEF3E2' : '#E6F4EA',
                    borderColor: isCancelled ? '#F59E0B' : '#34A853',
                    color: isCancelled ? '#B45309' : '#137333',
                    borderWidth: '1.5px',
                    boxSizing: 'border-box',
                  }}
                >
                  {appt.plate}
                </button>
              );
            },
          }}
        />
      </div>
    </div>
  );
};
