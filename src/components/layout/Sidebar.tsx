"use client";

import { toast } from 'sonner';
import { useEffect, useRef, useState, useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';

import opalLogo from '@/assets/images/opal_logo.svg';

import { ROUTES } from '@/constants/routes';
import { MenuItem, SidebarProps } from '@/types/common.types';

import { useAppStore } from '@/store/app.store';
import { useAuth } from '@/features/auth/components/AuthProvider';

import { usePermissions } from '@/hooks/usePermissions';
import { MENU_PERMISSIONS } from '@/constants/navPermissions';

import { getUser } from '@/utils/storage';
import { canAccessMenu } from '@/utils/landingRoute';
import { staticAssetUrl } from '@/utils/staticAsset';
import { formatRoleName, getDisplayInitials } from '@/utils/format';
import { AnimatedIcon } from '@/components/icons/AnimatedIcon';
import { DashboardIcon, type DashboardIconHandle } from '@/components/icons/DashboardIcon';
import { ChartColumnIcon, type ChartColumnIconHandle } from '@/components/icons/ChartColumnIcon';
import CalendarCheck2 from '@animated-color-icons/lucide-react/CalendarCheck2';
import BriefcaseBusiness from '@animated-color-icons/lucide-react/BriefcaseBusiness';

const AVATAR_COLOR_PALETTES = [
  { bg: 'bg-indigo-50 border border-indigo-200 text-indigo-700' },
  { bg: 'bg-emerald-50 border border-emerald-200 text-emerald-700' },
  { bg: 'bg-sky-50 border border-sky-200 text-sky-700' },
  { bg: 'bg-amber-50 border border-amber-200 text-amber-700' },
  { bg: 'bg-rose-50 border border-rose-200 text-rose-700' },
  { bg: 'bg-violet-50 border border-violet-200 text-violet-700' },
  { bg: 'bg-teal-50 border border-teal-200 text-teal-700' },
  { bg: 'bg-orange-50 border border-orange-200 text-orange-700' },
];

const getAvatarPalette = (name: string) => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % AVATAR_COLOR_PALETTES.length;
  return AVATAR_COLOR_PALETTES[index];
};

const Sidebar: React.FC<SidebarProps> = ({ activeMenu, onMenuChange }) => {
  const { logout } = useAuth();
  const { permissions } = usePermissions();
  const { sidebarCollapsed, toggleSidebarCollapsed } = useAppStore();
  const dashboardIconRef = useRef<DashboardIconHandle>(null);
  const reportsIconRef = useRef<ChartColumnIconHandle>(null);

  const filterNavItems = useCallback(
    (items: MenuItem[]) => items.filter((item) => canAccessMenu(item.name, MENU_PERMISSIONS, permissions)),
    [permissions],
  );

  const router = useRouter();
  const pathname = usePathname() || '';
  const navigate = (path: string) => router.push(path);
  const [showPopup, setShowPopup] = useState(false);
  const profileRef = useRef<HTMLDivElement | null>(null);

  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>({ Transactions: true });

  const toggleMenuExpanded = (menuName: string) => {
    setExpandedMenus((prev) => ({
      ...prev,
      [menuName]: !prev[menuName],
    }));
  };

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowPopup(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const user = getUser();
  const userName = user?.user_name || 'User';
  const roleName = formatRoleName(user?.role || 'Guest');
  const userInitials = getDisplayInitials(userName);
  const avatarPalette = getAvatarPalette(userName);

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Successfully signed out.');
    } catch (err) {
      console.error('Logout failed:', err);
      toast.error('Sign out failed. Session was cleared locally.');
    } finally {
      window.location.href = ROUTES.LOGIN;
    }
  };

  const isConfiguration = pathname.startsWith('/configuration');
  const isTransactions = pathname.startsWith('/transactions');
  const isMasterManagement = pathname.startsWith('/master-management');
  const isUserManagement = pathname.startsWith(ROUTES.USERS_MANAGEMENT);

  const masterMenuItems: MenuItem[] = [
    {
      name: 'Vehicle',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 flex-none"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" /><circle cx="7" cy="17" r="2" /><path d="M9 17h6" /><circle cx="17" cy="17" r="2" /></svg>
      ),
      path: ROUTES.MASTER_VEHICLES
    },
    {
      name: 'Visual Test',
      icon: (
        <svg className="w-5 h-5 flex-none" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2m-6 9l2 2 4-4" />
        </svg>
      ),
      path: ROUTES.MASTER_TESTS
    },
    {
      name: 'Center',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 flex-none"><rect x="4" y="2" width="16" height="20" rx="2" ry="2" /><line x1="9" y1="22" x2="9" y2="16" /><line x1="15" y1="22" x2="15" y2="16" /><line x1="9" y1="16" x2="15" y2="16" /><path d="M8 6h.01M16 6h.01M8 10h.01M16 10h.01M12 6h.01M12 10h.01" /></svg>
      ),
      path: ROUTES.MASTER_CENTRES
    },
    {
      name: 'Line',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-road-icon lucide-road"><path d="M12 17v4" /><path d="M12 5V3" /><path d="M12 9v3" /><path d="M2.077 18.449A2 2 0 0 0 4 21h16a2 2 0 0 0 1.924-2.55l-4-14A2 2 0 0 0 16 3H8a2 2 0 0 0-1.924 1.45z" /></svg>
      ),
      path: ROUTES.MASTER_LINES
    },
    {
      name: 'Admin PC',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 flex-none"><rect x="2" y="3" width="20" height="14" rx="2" ry="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" /></svg>
      ),
      path: ROUTES.MASTER_PCS
    },
    {
      name: 'Camera',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 flex-none"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" /><circle cx="12" cy="13" r="3" /></svg>
      ),
      path: ROUTES.MASTER_CAMERAS
    },
    {
      name: 'Charges',
      icon: (
        <svg className="w-5 h-5 flex-none" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      path: ROUTES.MASTER_CHARGES
    },
    {
      name: 'Charges Category',
      icon: (
        <svg className="w-5 h-5 flex-none" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
        </svg>
      ),
      path: ROUTES.MASTER_CHARGES_CATEGORIES
    },
    {
      name: 'Payment Types',
      icon: (
        <svg className="w-5 h-5 flex-none" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3L2 8h20L12 3z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 8v10M12 8v10M18 8v10" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 18h18M4 21h16" />
        </svg>
      ),
      path: ROUTES.MASTER_PAYMENTS
    },
  ];

  const transactionsMenuItems: MenuItem[] = [
    {
      name: 'Payments',
      icon: (
        <svg className="w-5 h-5 flex-none" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3L2 8h20L12 3z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 8v10M12 8v10M18 8v10" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 18h18M4 21h16" />
        </svg>
      ),
      path: '/transactions/payments'
    },
    {
      name: 'Vehicle Records',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 flex-none"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" /><circle cx="7" cy="17" r="2" /><path d="M9 17h6" /><circle cx="17" cy="17" r="2" /></svg>
      ),
      path: '/transactions/vehicle-records'
    },
    {
      name: 'Customers',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 flex-none"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
      ),
      path: '/transactions/customers'
    },
    {
      name: 'File Processing',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 flex-none"><path d="M14.5 22H18a2 2 0 0 0 2-2V8a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 14 2H6a2 2 0 0 0-2 2v3.8" /><path d="M14 2v5a1 1 0 0 0 1 1h5" /><path d="M11.7 14.2 7 17l-4.7-2.8" /><path d="M3 13.1a2 2 0 0 0-.999 1.76v3.24a2 2 0 0 0 .969 1.78L6 21.7a2 2 0 0 0 2.03.01L11 19.9a2 2 0 0 0 1-1.76V14.9a2 2 0 0 0-.97-1.78L8 11.3a2 2 0 0 0-2.03-.01z" /><path d="M7 17v5" /></svg>
      ),
      path: '/transactions/file-processing'
    },
    {
      name: 'ROP Management',
      icon: (
        <svg className="w-5 h-5 flex-none" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.57-.598-3.751h-.152c-3.196 0-6.1-1.249-8.25-3.286z" />
        </svg>
      ),
      path: '/transactions/rop-management'
    },
    {
      name: 'Online Appointments',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 flex-none"><path d="M8 2v4" /><path d="M16 2v4" /><rect width="18" height="18" x="3" y="4" rx="2" /><path d="M3 10h18" /><path d="m9 16 2 2 4-4" /></svg>
      ),
      path: '/transactions/online-appointments'
    }
  ];

  const defaultMenuItems: MenuItem[] = [
    {
      name: 'Dashboard',
      // Animates its own paths, so it opts out of the generic wrapper below —
      // two gestures at once reads as a glitch rather than a flourish.
      selfAnimated: true,
      icon: (
        <DashboardIcon ref={dashboardIconRef} size={20} className="flex-none" />
      )
    },
    {
      name: 'Appointments',
      icon: (
        <CalendarCheck2 size={20} primaryColor="currentColor" className="flex-none" />
      )
    },
    {
      name: 'Job Management',
      icon: (
        <BriefcaseBusiness size={20} primaryColor="currentColor" className="flex-none" />
      )
    },
    {
      name: 'Reports & Analytics',
      selfAnimated: true,
      icon: (
        <ChartColumnIcon ref={reportsIconRef} size={20} className="flex-none" />
      )
    }
  ];

  // Sync Log visibility mirrors ConfigurationPage's own `canUseSync` rule —
  // Super Admin or a centre's Center Admin only, not the generic permission
  // matrix (a role's Configuration checkboxes never hide/show this item).
  const canUseSync =
    user?.access_scope === 'global' ||
    (user?.access_scope === 'centre' && user?.is_center_admin === true);

  const configurationMenuItems: MenuItem[] = [
    {
      name: 'Center Setup',
      icon: (
        <svg className="w-5 h-5 flex-none" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
      path: ROUTES.CONFIGURATION,
    },
    ...(canUseSync
      ? [
        {
          name: 'Sync Log',
          icon: (
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 flex-none">
              <path d="M21 12a9 9 0 11-3.6-7.2M21 4v5h-5" />
            </svg>
          ),
          path: ROUTES.CONFIGURATION_SYNC_LOG,
        },
      ]
      : []),
  ];

  const userMenuItems: MenuItem[] = [
    {
      name: 'Users',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 flex-none">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      ),
      path: ROUTES.USERS_MANAGEMENT
    },
    {
      name: 'Roles',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 flex-none">
          <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
      ),
      path: ROUTES.USERS_ROLES
    }
  ];

  const menuItems = filterNavItems(
    isConfiguration ? configurationMenuItems
      : isTransactions ? transactionsMenuItems
        : isMasterManagement ? masterMenuItems
          : isUserManagement ? userMenuItems
            : defaultMenuItems
  );

  return (
    <aside className={`transition-all duration-300 ease-in-out flex-none bg-[#F5F6F8] border-r border-neutral-200 flex flex-col pt-5 pb-3 relative ${sidebarCollapsed ? 'sidebar-collapsed' : 'w-65 px-4'}`}>

      {/* Collapse Toggle Button */}
      <button
        onClick={toggleSidebarCollapsed}
        className="absolute w-6 h-6 rounded-full bg-white border border-neutral-200 shadow-sm flex items-center justify-center cursor-pointer text-gray-500 hover:text-gray-800 hover:bg-neutral-50 transition-all"
        style={{
          right: '-12px',
          top: '28px',
          zIndex: 50,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 2px 4px rgba(0,0,0,0.06)'
        }}
        title={sidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
      >
        {sidebarCollapsed ? (
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
          </svg>
        ) : (
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
        )}
      </button>

      {/* Logo */}
      <div className={`sidebar-logo-container flex items-center justify-center ${sidebarCollapsed ? 'mb-6 px-0 pl-0! pr-0!' : 'justify-start'}`}>
        {sidebarCollapsed ? (
          <div className="w-10 h-10 flex items-center justify-center bg-white border border-neutral-200/80 rounded-xl shadow-sm overflow-hidden shrink-0">
            <img
              src="/favicon.svg"
              alt="OPAL Logo Icon"
              className="w-7 h-7 object-contain"
            />
          </div>
        ) : (
          <img src={staticAssetUrl(opalLogo)} alt="OPAL IVPMS Logo" className="w-40 h-auto object-contain" />
        )}
      </div>

      {/* Navigation Menu */}
      <nav className={`flex flex-col gap-y-3 mt-3 ${sidebarCollapsed ? 'px-0' : ''}`}>
        {menuItems.map((item) => {
          const isExpanded = expandedMenus[item.name];
          const isSubItemActive = !!(item.subItems && item.subItems.some(sub => pathname === sub.path));

          const isActive = isTransactions
            ? pathname === item.path : isMasterManagement
              ? pathname === item.path : isUserManagement
                ? (item.path === ROUTES.USERS_ROLES
                  ? pathname === ROUTES.USERS_ROLES
                  : item.path === ROUTES.AUDIT_LOG
                    ? pathname === ROUTES.AUDIT_LOG
                    : item.path === ROUTES.USERS_MANAGEMENT
                      ? pathname === ROUTES.USERS_MANAGEMENT ||
                      (pathname.startsWith(`${ROUTES.USERS_MANAGEMENT}/`) &&
                        pathname !== ROUTES.USERS_ROLES &&
                        pathname !== ROUTES.AUDIT_LOG)
                      : pathname === item.path)
                : isConfiguration ? pathname === item.path
                  : item.subItems ? isSubItemActive
                    : activeMenu === item.name;

          if (item.subItems && item.subItems.length > 0) {
            return (
              <div key={item.name} className="flex flex-col w-full">
                {/* Parent Button */}
                <button
                  onClick={() => {
                    if (sidebarCollapsed) {
                      toggleSidebarCollapsed();
                      setExpandedMenus(prev => ({ ...prev, [item.name]: true }));
                    } else {
                      toggleMenuExpanded(item.name);
                    }
                  }}
                  className={`sidebar-btn flex items-center justify-between transition-all cursor-pointer al-icon-wrapper ${isActive ? 'bg-neutral-200/50 text-[#111827]' : 'text-slate-700 hover:bg-neutral-200/30'}`}
                  style={{
                    paddingTop: '8px',
                    paddingBottom: '8px',
                    paddingLeft: sidebarCollapsed ? '0px' : '16px',
                    paddingRight: sidebarCollapsed ? '0px' : '16px',
                    borderRadius: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: sidebarCollapsed ? 'center' : 'space-between',
                  }}
                  title={sidebarCollapsed ? item.name : undefined}
                >
                  <div className="flex items-center gap-3" style={{ display: 'flex', alignItems: 'center', justifyContent: sidebarCollapsed ? 'center' : 'flex-start', gap: sidebarCollapsed ? '0px' : '12px' }}>
                    {item.icon && (
                      <AnimatedIcon
                        isAnimated={!item.selfAnimated}
                        className={`flex-none transition-colors ${isActive ? 'text-[#111827]' : 'text-slate-600'}`}
                      >
                        {item.icon}
                      </AnimatedIcon>
                    )}
                    {!sidebarCollapsed && <span className="font-semibold text-[15px]">{item.name}</span>}
                  </div>

                  {!sidebarCollapsed && (
                    <svg
                      className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                    </svg>
                  )}
                </button>

                {/* Sub-items List (only rendered when not collapsed and is expanded) */}
                {!sidebarCollapsed && isExpanded && (
                  <div className="flex flex-col gap-y-1 mt-1 pl-4 border-l-2 border-neutral-200 ml-6 animate-fadeInSubmenu">
                    {item.subItems.map((sub) => {
                      const isSubActive = pathname === sub.path;
                      return (
                        <button
                          key={sub.name}
                          onClick={() => {
                            navigate(sub.path);
                          }}
                          className={`w-full text-left py-2 px-3 text-[14px] font-medium rounded-lg transition-all duration-150 cursor-pointer ${isSubActive
                            ? 'bg-neutral-900 text-white shadow-sm'
                            : 'text-slate-600 hover:bg-neutral-200/40 hover:text-slate-900'
                            }`}
                        >
                          {sub.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          const isDashboard = item.name === 'Dashboard';
          const isReports = item.name === 'Reports & Analytics';
          return (
            <button
              key={item.name}
              onMouseEnter={() => {
                if (isDashboard) {
                  dashboardIconRef.current?.startAnimation();
                }
                if (isReports) {
                  reportsIconRef.current?.startAnimation();
                }
              }}
              onMouseLeave={() => {
                if (isDashboard) {
                  dashboardIconRef.current?.stopAnimation();
                }
                if (isReports) {
                  reportsIconRef.current?.stopAnimation();
                }
              }}
              onClick={() => {
                if (item.path) {
                  navigate(item.path);
                } else {
                  onMenuChange(item.name);
                }
              }}
              className={`sidebar-btn al-icon-wrapper ${isActive ? 'active' : ''}`}
              title={sidebarCollapsed ? item.name : undefined}
            >
              <div className="flex items-center gap-3 w-full" style={{ display: 'flex', alignItems: 'center', justifyContent: sidebarCollapsed ? 'center' : 'flex-start', gap: sidebarCollapsed ? '0px' : '12px' }}>
                {item.icon && (
                  <AnimatedIcon
                    isAnimated={!item.selfAnimated}
                    style={{ color: isActive ? '#111827' : '#4a5568' }}
                    className="flex-none transition-colors"
                  >
                    {item.icon}
                  </AnimatedIcon>
                )}
                {(!sidebarCollapsed || !item.icon) && <span className="truncate">{item.name}</span>}
              </div>
            </button>
          );
        })}
      </nav>

      {/* User Profile Section at bottom */}
      <div ref={profileRef} className={`relative mt-auto border-t border-neutral-200/60 pt-4 ${sidebarCollapsed ? 'px-0 flex justify-center' : 'px-1'}`}>
        <button
          onClick={() => setShowPopup(!showPopup)}
          className={`flex items-center gap-3 w-full text-left p-2 hover:bg-neutral-200/50 rounded-xl transition-all cursor-pointer ${showPopup ? 'bg-neutral-200/50' : ''
            } ${sidebarCollapsed ? 'justify-center' : ''}`}
        >
          {/* Avatar with initials */}
          <div className={`w-10 h-10 rounded-xl font-bold text-[13px] flex items-center justify-center shadow-sm shrink-0 select-none transition-all ${avatarPalette.bg}`}>
            {userInitials}
          </div>

          {!sidebarCollapsed && (
            <div className="flex flex-col min-w-0 flex-1 justify-center">
              <span className="text-[15px] font-semibold text-slate-700 truncate leading-snug">
                {userName}
              </span>
              <span className="text-[11px] font-medium text-slate-400 truncate mt-0.5 leading-tight">
                {roleName}
              </span>
            </div>
          )}

          {!sidebarCollapsed && (
            <svg className="w-4 h-4 text-slate-400 shrink-0 ml-auto" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 15L12 18.75 15.75 15m-7.5-6L12 5.25 15.75 9" />
            </svg>
          )}
        </button>

        {/* Mini Popover Sign Out */}
        {showPopup && (
          <div
            className={`absolute bg-white border border-neutral-100 rounded-xl shadow-xl p-1.5 z-100 animate-fadeInMenu ${sidebarCollapsed
              ? 'left-16 bottom-2 w-45'
              : 'left-2 right-2 bottom-16'
              }`}
            style={{ boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)' }}
          >
            <button
              onClick={handleLogout}
              className="w-full text-left px-3 py-2 text-[13px] font-semibold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4 text-rose-500 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
              </svg>
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </div>

    </aside>
  );
};

export default Sidebar;
