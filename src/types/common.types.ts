/**
 * Common shared types used across the application
 */

export interface SelectOption {
  label: string;
  value: string;
}

export interface TableColumn<T> {
  key: keyof T;
  label: string;
  sortable?: boolean;
  render?: (value: T[keyof T], row: T) => React.ReactNode;
}

export type SortDirection = 'asc' | 'desc';

export interface SortConfig {
  key: string;
  direction: SortDirection;
}

export interface SidebarProps {
  activeMenu: string;
  onMenuChange: (menuName: string) => void;
}

export interface MenuItem {
  name: string;
  icon?: React.ReactNode;
  /**
   * True when the icon animates its own paths (DashboardIcon, ChartColumnIcon).
   * The sidebar's generic hover animation stands aside for these, so the two
   * gestures never run together.
   */
  selfAnimated?: boolean;
  isCollapsible?: boolean;
  subItems?: { name: string; path: string }[];
  path?: string;
}