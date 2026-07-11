import React, { useState } from 'react';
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

interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  resource: AppointmentCalendarItem;
}

export const AppointmentsCalendarView: React.FC<AppointmentsCalendarViewProps> = ({
  currentMonth,
  currentYear,
  appointments,
  onAppointmentClick,
}) => {
  const [selectedDayEvents, setSelectedDayEvents] = useState<CalendarEvent[] | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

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
    <div className="relative">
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
            onShowMore={(events, date) => {
              setSelectedDayEvents(events);
              setSelectedDate(date);
            }}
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

      {/* Premium Appointments Popover Modal */}
      {selectedDayEvents && selectedDate && (
        <div className="fixed inset-0 bg-neutral-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 transition-all duration-300">
          <div className="bg-white rounded-2xl border border-neutral-200/80 shadow-2xl w-full max-w-xl overflow-hidden flex flex-col transform transition-all duration-300 scale-100">
            {/* Header */}
            <div className="px-6 py-4.5 bg-neutral-50/80 border-b border-neutral-200/60 flex items-center justify-between">
              <div>
                <h3 className="text-[16px] font-bold text-slate-800">
                  Appointments on {format(selectedDate, 'MMMM d, yyyy')}
                </h3>
                <p className="text-[12px] text-slate-400 font-medium mt-0.5">
                  {selectedDayEvents.length} bookings registered
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedDayEvents(null);
                  setSelectedDate(null);
                }}
                className="w-8 h-8 rounded-full border border-neutral-200 bg-white flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-neutral-50 hover:rotate-90 transition-all duration-300 cursor-pointer shadow-sm"
              >
                <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* List Body */}
            <div className="p-6 max-h-[450px] overflow-y-auto">
              <div className="bg-white border border-neutral-200/90 rounded-xl divide-y divide-neutral-100 overflow-hidden shadow-sm">
                {selectedDayEvents.map((ev) => {
                  const appt = ev.resource;
                  const isCancelled = appt.status !== 'green';
                  const timeStr = appt.raw?.appointment_at ? format(new Date(appt.raw.appointment_at), 'hh:mm a') : appt.time;
                  return (
                    <div
                      key={appt.id}
                      className="flex items-center justify-between p-4 hover:bg-neutral-50/30 transition-all duration-200"
                    >
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        {/* Time */}
                        <div className="text-[12px] font-bold text-slate-400 font-mono w-18 shrink-0">
                          {timeStr}
                        </div>

                        {/* Plate Badge */}
                        <div
                          className="px-3 py-1 rounded-md text-[12.5px] font-bold border shrink-0 min-w-[90px] text-center"
                          style={{
                            backgroundColor: isCancelled ? '#FEF3E2' : '#E6F4EA',
                            borderColor: isCancelled ? '#F59E0B' : '#34A853',
                            color: isCancelled ? '#B45309' : '#137333',
                            borderWidth: '1.5px',
                          }}
                        >
                          {appt.plate}
                        </div>

                        {/* Customer details */}
                        <div className="flex flex-col min-w-0 flex-1 pl-1">
                          <span className="text-[14.5px] font-semibold text-slate-700 truncate leading-snug">
                            {appt.raw?.customer_name || 'Walk-in / Unknown'}
                          </span>
                          {appt.raw?.customer_phone && appt.raw.customer_phone !== '—' && (
                            <span className="text-[11.5px] text-slate-400 mt-0.5 truncate font-mono">
                              {appt.raw.customer_phone}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Right side: Type & View details */}
                      <div className="flex items-center gap-4 shrink-0 pl-2">
                        <span className="text-[11px] font-semibold text-slate-500 bg-slate-50 border border-slate-200/50 px-2.5 py-0.5 rounded-md select-none">
                          {appt.raw?.booking_type || 'Walk-in'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onAppointmentClick(appt);
                            setSelectedDayEvents(null);
                            setSelectedDate(null);
                          }}
                          className="px-4 py-1.5 bg-[#1f2937] hover:bg-[#111827] text-white font-semibold text-[12.5px] rounded-lg transition-all shadow-sm cursor-pointer"
                        >
                          View
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
