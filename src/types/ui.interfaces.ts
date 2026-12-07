import type { ReactNode } from 'react';
import * as React from 'react';
import type { DayPicker } from 'react-day-picker';

// ==========================================
// Calendar Component Interfaces
// ==========================================
export type CalendarProps = React.ComponentProps<typeof DayPicker> & {
  bookedDates?: Date[];
};

// ==========================================
// DropdownMenu Component Interfaces
// ==========================================
export interface DropdownMenuItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  onClick?: () => void;
  variant?: 'default' | 'danger';
  selected?: boolean;
}

export interface DropdownMenuSection {
  label?: string;
  items: DropdownMenuItem[];
}

export interface DropdownMenuProps {
  trigger: React.ReactNode;
  sections: DropdownMenuSection[];
  align?: 'left' | 'right';
  placement?: 'top' | 'bottom';
  className?: string;
}

// ==========================================
// DataTable Component Interfaces
// ==========================================
export interface ColumnDef<TData> {
  id?: string;
  header: string | React.ReactNode;
  accessorKey?: keyof TData | string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  cell?: (info: { row: TData; value: any }) => React.ReactNode;
  enableSorting?: boolean;
  enableHiding?: boolean;
}

export interface DataTableProps<TData> {
  data: TData[];
  columns: ColumnDef<TData>[];
  searchPlaceholder?: string;
  animatedSearchHints?: string[];
  searchKey?: keyof TData | string;
  filterColumnKey?: keyof TData | string;
  filterPlaceholder?: string;
  filterOptions?: { label: string; value: string }[];
  /**
   * Multi-category filter fields rendered with the shared FilterDropdown.
   * The table manages the filter state and applies the filtering itself.
   * Options are auto-derived from the data when not explicitly provided.
   */
  filterFields?: DataTableFilterField<TData>[];
  defaultPageSize?: number;
  filterElement?: React.ReactNode;
  leftElement?: React.ReactNode;
  rightElement?: React.ReactNode;
  showControls?: boolean;
  showPagination?: boolean;
  loading?: boolean;
  onRowClick?: (row: TData) => void;
  headerWeightClassName?: string;
  cellWeightClassName?: string;
  serverSidePagination?: boolean;
  totalRows?: number;
  totalPages?: number;
  currentPage?: number;
  onPageChange?: (page: number) => void;
  filterPosition?: 'left' | 'right';
  showColumnVisibility?: boolean;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  /**
   * Controlled sort. Pass both to sort on the server: header clicks then call
   * onSortChange (keyed by the column's accessorKey) and the rows are rendered
   * in the order given, instead of being sorted locally.
   */
  sortValue?: TableSort | null;
  /**
   * Controlled page size. Pass both to let the user pick rows per page on a
   * server-paginated table; the owner refetches with the new limit.
   */
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
  onSortChange?: (sort: TableSort | null) => void;
}

/** A table sort, keyed by the column's accessorKey. */
export interface TableSort {
  key: string;
  direction: 'asc' | 'desc';
}

// ==========================================
// FilterDropdown Component Interfaces
// ==========================================
export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterField {
  id: string;
  label: string;
  icon?: React.ReactNode;
  type: 'select' | 'boolean' | 'text';
  options?: FilterOption[];
  // Selected value(s) - string, array of strings, or boolean
  value?: string | string[] | boolean;
  selectType?: 'single' | 'multiple';
}

/**
 * Declarative filter category consumed by DataTable's built-in FilterDropdown.
 * `id` doubles as the data accessor key used to match/derive values.
 */
export interface DataTableFilterField<TData = unknown> {
  id: keyof TData | string;
  label: string;
  selectType?: 'single' | 'multiple';
  /** Explicit options; when omitted, distinct values are derived from the data. */
  options?: FilterOption[];
}

export interface FilterDropdownProps {
  fields: FilterField[];
  onChange: (selectedFilters: Record<string, string[]>) => void;
  align?: 'left' | 'right';
  className?: string;
}

export type SideDrawerSize = 'sm' | 'md' | 'lg';

export interface SideDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** sm ≈ 480px, md ≈ 640px, lg ≈ 920px (default lg) */
  size?: SideDrawerSize;
  className?: string;
  bodyClassName?: string;
  showCloseButton?: boolean;
}