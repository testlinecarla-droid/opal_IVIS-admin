import type { TableSort } from '@/types/ui.interfaces';

export const queryKeys = {
  users: {
    all: ['users'] as const,
    list: (page: number, search: string) =>
      [...queryKeys.users.all, 'list', { page, search }] as const,
  },
  roles: {
    all: ['roles'] as const,
    list: (page: number, search: string) =>
      [...queryKeys.roles.all, 'list', { page, search }] as const,
  },
  customers: {
    all: ['customers'] as const,
    list: (page: number, search: string) =>
      [...queryKeys.customers.all, 'list', { page, search }] as const,
  },
  appointments: {
    all: ['appointments'] as const,
    list: (page: number, search: string) =>
      [...queryKeys.appointments.all, 'list', { page, search }] as const,
    /** Users assignable to a line, for the convert-to-job assignee picker. */
    lineUsers: (lineId: string) =>
      [...queryKeys.appointments.all, 'line-users', lineId] as const,
  },
  payments: {
    all: ['payments'] as const,
    list: (page: number, search: string) =>
      [...queryKeys.payments.all, 'list', { page, search }] as const,
  },
  jobs: {
    all: ['jobs'] as const,
    list: (page: number, search: string) =>
      [...queryKeys.jobs.all, 'list', { page, search }] as const,
    detail: (id: string) => [...queryKeys.jobs.all, 'detail', id] as const,
  },
  dashboard: {
    all: ['dashboard'] as const,
    overview: (centreId: string) =>
      [...queryKeys.dashboard.all, 'overview', centreId] as const,
  },
  anprCaptures: {
    all: ['anpr-captures'] as const,
    list: (page: number, search: string, sort?: TableSort | null, limit?: number) =>
      [...queryKeys.anprCaptures.all, 'list', { page, search, sort: sort ?? null, limit }] as const,
  },
  ropVerifications: {
    all: ['rop-verifications'] as const,
    list: (page: number, search: string, sort?: TableSort | null, limit?: number) =>
      [...queryKeys.ropVerifications.all, 'list', { page, search, sort: sort ?? null, limit }] as const,
  },
  onlineAppointments: {
    all: ['online-appointments'] as const,
    list: (
      centreId: string,
      filters: {
        dateFrom: string;
        dateTo: string;
        search: string;
        page: number;
        limit?: number;
        sort?: TableSort | null;
      },
    ) =>
      [
        ...queryKeys.onlineAppointments.all,
        'list',
        { centreId, ...filters },
      ] as const,
    byPlate: (centreId: string, plateNumber: string, plateType: string) =>
      [
        ...queryKeys.onlineAppointments.all,
        'by-plate',
        { centreId, plateNumber, plateType },
      ] as const,
    events: (bookingId: string) =>
      [...queryKeys.onlineAppointments.all, 'events', bookingId] as const,
    branchOptions: (centreId: string) =>
      [...queryKeys.onlineAppointments.all, 'branch-options', centreId] as const,
    branchStatus: (centreId: string) =>
      [...queryKeys.onlineAppointments.all, 'branch-status', centreId] as const,
  },
};
