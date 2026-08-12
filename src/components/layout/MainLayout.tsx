"use client";

import React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { IntakeProvider } from '@/features/intake/IntakeContext';
import { ROUTES } from '@/constants/routes';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

/**
 * Shared layout wrapper with Sidebar + Topbar.
 * Child routes render inside.
 */

const menuToRoute: Record<string, string> = {
  'Dashboard': ROUTES.DASHBOARD,
  'Appointments': ROUTES.APPOINTMENTS,
  'Payments': ROUTES.PAYMENTS,
  'Vehicle Records': ROUTES.VEHICLE_RECORDS,
  'Job Management': ROUTES.JOB_MANAGEMENT,
  'Customers': ROUTES.CUSTOMERS,
  'ROP Management': ROUTES.ROP_MANAGEMENT,
  'Online Appointments': ROUTES.ONLINE_APPOINTMENTS,
  'Reports & Analytics': ROUTES.REPORTS,
  'Master Management': ROUTES.MASTER_MANAGEMENT,
  'User Management': ROUTES.USERS_MANAGEMENT,
  'Configuration': ROUTES.CONFIGURATION,
  'File Processing': ROUTES.FILE_PROCESSING,
};

const routeToMenu: Record<string, string> = Object.fromEntries(
  Object.entries(menuToRoute).map(([k, v]) => [v, k])
);

const routeToTitle: Record<string, string> = {
  [ROUTES.DASHBOARD]: 'Dashboard',
  [ROUTES.APPOINTMENTS]: 'Vehicles Queue - Job Queue Appointments',
  [ROUTES.PAYMENTS]: 'Payments',
  [ROUTES.VEHICLE_RECORDS]: 'Vehicle Records',
  [ROUTES.JOB_MANAGEMENT]: 'Job Management',
  [ROUTES.CUSTOMERS]: 'Customers',
  [ROUTES.ROP_MANAGEMENT]: 'ROP Management',
  [ROUTES.ONLINE_APPOINTMENTS]: 'Online Appointments',
  [ROUTES.REPORTS]: 'Reports & Analytics',
  [ROUTES.MASTER_MANAGEMENT]: 'Master Management',
  [ROUTES.MASTER_VEHICLES]: 'Vehicle Master',
  [ROUTES.MASTER_CENTRES]: 'Center Master',
  [ROUTES.MASTER_LINES]: 'Line Master',
  [ROUTES.MASTER_PCS]: 'Admin PC Master',
  [ROUTES.MASTER_CAMERAS]: 'Camera & ANPR Master',
  [ROUTES.MASTER_PAYMENTS]: 'Payment Types Master',
  [ROUTES.MASTER_CHARGES]: 'Charges Master',
  [ROUTES.MASTER_CHARGES_CATEGORIES]: 'Charges Category Master',
  [ROUTES.MASTER_TESTS]: 'Visual Test Master',
  [ROUTES.USERS_MANAGEMENT]: 'User Management',
  [ROUTES.USERS_ROLES]: 'Role & Permissions Management',
  [ROUTES.AUDIT_LOG]: 'Audit Log',
  [ROUTES.CONFIGURATION]: 'Configuration',
  [ROUTES.CONFIGURATION_SYNC_LOG]: 'Database Sync Logs',
  [ROUTES.FILE_PROCESSING]: 'File Processing',
};

const routeToSubtitle: Record<string, string> = {
  [ROUTES.DASHBOARD]: 'Overview of today\'s activity',
  [ROUTES.APPOINTMENTS]: 'ANPR capture and ROP verification records',
  [ROUTES.PAYMENTS]: 'Track and manage payment records',
  [ROUTES.VEHICLE_RECORDS]: 'ANPR capture and ROP verification records',
  [ROUTES.JOB_MANAGEMENT]: 'Manage inspection jobs and assignments',
  [ROUTES.CUSTOMERS]: 'View and manage customer profiles',
  [ROUTES.ONLINE_APPOINTMENTS]: 'Live bookings from the appointment provider',
  [ROUTES.ROP_MANAGEMENT]: 'ROP integration and management',
  [ROUTES.REPORTS]: 'Analytics and reporting insights',
  [ROUTES.MASTER_MANAGEMENT]: 'Vehicle types, categories, fuel & capacity ranges',
  [ROUTES.MASTER_VEHICLES]: 'Vehicle types, categories, fuel & capacity ranges',
  [ROUTES.MASTER_CENTRES]: 'Manage testing centers, locations, and operational capacities',
  [ROUTES.MASTER_LINES]: 'Inspection lines, lanes, and configurations per center',
  [ROUTES.MASTER_PCS]: 'Configured computer terminals and assigned receptionist users',
  [ROUTES.MASTER_CAMERAS]: 'Automatic Number Plate Recognition (ANPR) cameras and feed setups',
  [ROUTES.MASTER_PAYMENTS]: 'Manage payment options, modes, and operational configurations',
  [ROUTES.MASTER_CHARGES]: 'Manage vehicle inspection categories, center charges, and validation periods',
  [ROUTES.MASTER_CHARGES_CATEGORIES]: 'Manage vehicle weight groups and corresponding capacity fees',
  [ROUTES.MASTER_TESTS]: 'Manage visual inspection parameters, categories, and ROP check definitions',
  [ROUTES.USERS_MANAGEMENT]: 'Manage system administrators, receptionists, and technical staff',
  [ROUTES.USERS_ROLES]: 'Manage access control, permissions, and roles',
  [ROUTES.AUDIT_LOG]: 'History of important user actions across the application',
  [ROUTES.CONFIGURATION]: 'Sync mode, auto-close, and Admin PC folder paths for the selected centre',
  [ROUTES.CONFIGURATION_SYNC_LOG]: 'Trigger a sync run and review recent activity',
  [ROUTES.FILE_PROCESSING]: 'Import, validate, and process external data files and ANPR logs',
};


interface MainLayoutProps {
  children: React.ReactNode;
}

const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
  const pathname = usePathname() || '';
  const router = useRouter();
  const navigate = (path: string) => router.push(path);

  // Derive active menu from current URL path
  const getActiveMenu = () => {
    const path = pathname;
    if (path.startsWith(ROUTES.MASTER_MANAGEMENT)) return 'Master Management';
    if (path.startsWith('/transactions')) return 'Transactions';
    if (path.startsWith(ROUTES.USERS_MANAGEMENT)) return 'User Management';
    if (path.startsWith(ROUTES.JOB_MANAGEMENT)) return 'Job Management';
    if (path.startsWith(ROUTES.APPOINTMENTS)) return 'Appointments';
    if (path.startsWith(ROUTES.REPORTS)) return 'Reports & Analytics';
    if (path.startsWith(ROUTES.CONFIGURATION)) return 'Configuration';
    if (path.startsWith(ROUTES.DASHBOARD)) return 'Dashboard';
    return routeToMenu[path] || 'Dashboard';
  };

  const activeMenu = getActiveMenu();

  const isRolesPage = pathname === ROUTES.USERS_ROLES;
  const isAuditLogPage = pathname === ROUTES.AUDIT_LOG;
  const isUsersManagementPage =
    pathname.startsWith(ROUTES.USERS_MANAGEMENT) &&
    !isRolesPage &&
    !isAuditLogPage;

  const getPageTitle = () => {
    if (isRolesPage) return routeToTitle[ROUTES.USERS_ROLES];
    if (isAuditLogPage) return routeToTitle[ROUTES.AUDIT_LOG];
    if (isUsersManagementPage) return routeToTitle[ROUTES.USERS_MANAGEMENT];
    
    const path = pathname;
    if (path.startsWith(ROUTES.JOB_MANAGEMENT)) return 'Job Management';
    if (path.startsWith(ROUTES.APPOINTMENTS)) return 'Vehicles Queue - Job Queue Appointments';
    if (path.startsWith(ROUTES.REPORTS)) return 'Reports & Analytics';
    
    return routeToTitle[path] || 'Dashboard';
  };

  const getPageSubtitle = () => {
    if (isRolesPage) return routeToSubtitle[ROUTES.USERS_ROLES];
    if (isAuditLogPage) return routeToSubtitle[ROUTES.AUDIT_LOG];
    if (isUsersManagementPage) return routeToSubtitle[ROUTES.USERS_MANAGEMENT];
    
    const path = pathname;
    if (path.startsWith(ROUTES.JOB_MANAGEMENT)) return 'Manage inspection jobs and assignments';
    if (path.startsWith(ROUTES.APPOINTMENTS)) return 'ANPR capture and ROP verification records';
    if (path.startsWith(ROUTES.REPORTS)) return 'Analytics and reporting insights';
    
    return routeToSubtitle[path] || '';
  };

  const pageTitle = getPageTitle();
  const pageSubtitle = getPageSubtitle();

  const handleMenuChange = (menuName: string) => {
    const route = menuToRoute[menuName];
    if (route) {
      navigate(route);
    }
  };

  return (
    <div className="flex h-screen w-full bg-[#f8f9fc] font-sans antialiased text-[#222] overflow-hidden">
      {/* Sidebar Navigation */}
      <Sidebar activeMenu={activeMenu} onMenuChange={handleMenuChange} />

      {/* Right Column Layout */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Topbar Component */}
        <Topbar title={pageTitle} subtitle={pageSubtitle} isSidebarHidden={false} />

        {/* Main Content Area */}
        <main className="flex-1 bg-[#f8f9fc] pt-2 pb-6 px-6 overflow-y-auto" style={{ paddingLeft: '20px', paddingRight: '20px' }}>
          <div className="w-full">
            <IntakeProvider>
              {children}
            </IntakeProvider>
          </div>
        </main>
      </div>
    </div>
  );
};

export default MainLayout;
