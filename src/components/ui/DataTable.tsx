import Image from 'next/image';
import NoResultFoundImg from '@/assets/images/No-Result-Found.png';

import { cn } from '../../utils/cn';
import { useState, useMemo, useRef, useEffect } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ArrowUp, ArrowDown } from 'lucide-react';

import SwirlingEffectSpinner from './SwirlingEffectSpinner';
import type { ColumnDef, DataTableProps } from '@/types/ui.interfaces';
import { useAnimatedPlaceholder } from '../../hooks/useAnimatedPlaceholder';

export function DataTable<TData>({
  data,
  columns,
  searchPlaceholder = "Search...",
  animatedSearchHints,
  searchKey,
  filterColumnKey,
  filterFields,
  defaultPageSize = 10,
  leftElement,
  rightElement,
  showControls = true,
  showPagination = true,
  loading = false,
  onRowClick,
  headerWeightClassName = "font-semibold",
  cellWeightClassName = "font-normal",
  serverSidePagination = false,
  totalRows: totalRowsProp,
  totalPages: totalPagesProp,
  currentPage: currentPageProp,
  onPageChange,
  filterPosition = 'right',
  showColumnVisibility = true,
  searchValue,
  onSearchChange,
  sortValue,
  onSortChange,
  pageSize: pageSizeProp,
  onPageSizeChange,
}: DataTableProps<TData>) {

  const [localSearchQuery, setLocalSearchQuery] = useState('');
  const isControlledSearch = searchValue !== undefined;
  const searchQuery = isControlledSearch ? searchValue : localSearchQuery;

  const setSearchQuery = (val: string) => {
    if (isControlledSearch) {
      onSearchChange?.(val);
    } else {
      setLocalSearchQuery(val);
    }
  };

  const animatedPlaceholder = useAnimatedPlaceholder(searchPlaceholder, animatedSearchHints);
  const [filterValue] = useState('All');
  // Multi-category filter state for the shared FilterDropdown (keyed by field id)
  const [multiFilterValues] = useState<Record<string, string[]>>({});
  const [currentPage, setCurrentPage] = useState(1);
  const [localPageSize, setLocalPageSize] = useState(defaultPageSize);
  const isControlledPageSize = onPageSizeChange !== undefined;
  const pageSize = isControlledPageSize ? (pageSizeProp ?? defaultPageSize) : localPageSize;
  const setPageSize = (size: number) => {
    if (isControlledPageSize) {
      onPageSizeChange?.(size);
    } else {
      setLocalPageSize(size);
    }
  };
  const [localSortConfig, setLocalSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);
  // Controlled sort means the server orders the rows; the table only reports
  // header clicks and shows the indicator.
  const isControlledSort = onSortChange !== undefined;
  const sortConfig = isControlledSort ? (sortValue ?? null) : localSortConfig;

  // State for Column Visibility and Page Size Controllers
  const [hiddenColumns, setHiddenColumns] = useState<string[]>([]);
  const [showColumnDropdown, setShowColumnDropdown] = useState(false);
  const [isPageSizeOpen, setIsPageSizeOpen] = useState(false);
  const [pageSizeOpenUp, setPageSizeOpenUp] = useState(false);
  const columnDropdownRef = useRef<HTMLDivElement | null>(null);
  const pageSizeDropdownRef = useRef<HTMLDivElement | null>(null);
  const pageSizeBtnRef = useRef<HTMLButtonElement | null>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (columnDropdownRef.current && !columnDropdownRef.current.contains(e.target as Node)) {
        setShowColumnDropdown(false);
      }
      if (pageSizeDropdownRef.current && !pageSizeDropdownRef.current.contains(e.target as Node)) {
        setIsPageSizeOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Filter columns list based on hiding option
  const hidableColumns = useMemo(() => {
    return columns.filter(col => col.enableHiding !== false && (col.accessorKey || col.id));
  }, [columns]);

  const getColumnLabel = (col: ColumnDef<TData>): string => {
    if (typeof col.header === 'string') return col.header;
    return String(col.id || col.accessorKey || 'Column');
  };

  // Toggle column visibility
  const toggleColumnVisibility = (colId: string) => {
    setHiddenColumns(prev =>
      prev.includes(colId) ? prev.filter(id => id !== colId) : [...prev, colId]
    );
  };

  // Compute final visible columns to render
  const visibleColumns = useMemo(() => {
    return columns.filter(col => !hiddenColumns.includes(col.id || String(col.accessorKey || '')));
  }, [columns, hiddenColumns]);

  // Handle column header clicks for sorting
  // Cycle: ascending → descending → back to the default order.
  const nextSort = (prev: { key: string; direction: 'asc' | 'desc' } | null, colKey: string) => {
    if (prev && prev.key === colKey) {
      return prev.direction === 'asc' ? { key: colKey, direction: 'desc' as const } : null;
    }
    return { key: colKey, direction: 'asc' as const };
  };

  const handleSort = (colKey: string) => {
    if (isControlledSort) {
      // The owner resets its own page alongside the new order.
      onSortChange?.(nextSort(sortConfig, colKey));
      return;
    }
    setLocalSortConfig(prev => nextSort(prev, colKey));
    setCurrentPage(1);
  };

  // 1. Apply Search and Filters locally
  const processedData = useMemo(() => {
    let result = [...data];

    // Status / Category Filters
    if (filterColumnKey && filterValue !== 'All') {
      result = result.filter(item => {
        const val = String((item as Record<string, unknown>)[filterColumnKey as string] ?? '');
        return val.toLowerCase() === filterValue.toLowerCase();
      });
    }

    // Multi-category FilterDropdown filters
    if (filterFields && filterFields.length > 0) {
      result = result.filter(item => {
        return filterFields.every(field => {
          const selected = multiFilterValues[field.id as string];
          if (!selected || selected.length === 0) return true;
          const val = String((item as Record<string, unknown>)[field.id as string] ?? '');
          return selected.includes(val);
        });
      });
    }

    // Search Query filter. Skipped when the API pages and searches the data
    // (server-side pagination + controlled search): the rows are already the
    // server's matches, and re-filtering them on the displayed strings drops
    // rows matched on fields the table does not show (e.g. a normalized plate).
    if (searchQuery.trim() && !(serverSidePagination && isControlledSearch)) {
      const q = searchQuery.toLowerCase();
      result = result.filter(item => {
        if (searchKey) {
          const val = String((item as Record<string, unknown>)[searchKey as string] ?? '');
          return val.toLowerCase().includes(q);
        }
        return Object.values(item as Record<string, unknown>).some(val =>
          typeof val === 'string' && val.toLowerCase().includes(q)
        );
      });
    }

    // Sorting (local only — a controlled sort arrives already ordered)
    if (sortConfig && !isControlledSort) {
      const { key, direction } = sortConfig;
      result.sort((a, b) => {
        const valA = String((a as Record<string, unknown>)[key] ?? '').toLowerCase();
        const valB = String((b as Record<string, unknown>)[key] ?? '').toLowerCase();

        if (valA < valB) return direction === 'asc' ? -1 : 1;
        if (valA > valB) return direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [data, searchQuery, filterColumnKey, filterValue, filterFields, multiFilterValues, searchKey, sortConfig, isControlledSort, serverSidePagination, isControlledSearch]);

  // Pagination bounds and server side helper variables
  const isServerSide = serverSidePagination === true;
  const displayCurrentPage = isServerSide ? (currentPageProp ?? 1) : currentPage;
  const displayTotalPages = isServerSide ? (totalPagesProp ?? 1) : (Math.ceil(processedData.length / pageSize) || 1);
  const displayTotalRows = isServerSide ? (totalRowsProp ?? data.length) : processedData.length;

  const paginatedData = useMemo(() => {
    if (isServerSide) {
      return processedData;
    }
    const start = (currentPage - 1) * pageSize;
    return processedData.slice(start, start + pageSize);
  }, [processedData, currentPage, pageSize, isServerSide]);

  // Handle active page switching
  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= displayTotalPages) {
      if (isServerSide) {
        onPageChange?.(page);
      } else {
        setCurrentPage(page);
      }
    }
  };

  const renderFilterControl = () => {
    return null;
  };

  return (
    <div className="w-full flex flex-col gap-2">

      {/* Top Filter and Controller Row */}
      {showControls && (
        <div className="flex items-center justify-between flex-wrap gap-3 w-full px-0 pt-0.5 pb-1">
          {/* Left side content (e.g. switcher) or spacer */}
          <div className="flex items-center gap-2">
            {leftElement}
            {filterPosition === 'left' && renderFilterControl()}
          </div>

          {/* Right side controls: Search & Dropdowns */}
          <div className="flex items-center gap-4">
            {/* 1. Search Input */}
            <div className="relative w-full md:w-80">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
                <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </span>
              <input
                type="text"
                placeholder={animatedPlaceholder}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (!isControlledSearch) {
                    setCurrentPage(1);
                  } else {
                    onPageChange?.(1);
                  }
                }}
                className="w-full pl-10 pr-4 py-2.5 text-[13.5px] bg-white border border-neutral-200 rounded-lg placeholder-[#667085] text-[#1f2937] focus:outline-none focus:border-neutral-400 transition-all shadow-sm"
              />
            </div>

            {/* 2. Filter Dropdowns if right-positioned */}
            {filterPosition === 'right' && renderFilterControl()}

            {/* 3. Column Controller Trigger Dropdown */}
            {showColumnVisibility && hidableColumns.length > 0 && (
              <div className="relative" ref={columnDropdownRef}>
                <button
                  onClick={() => setShowColumnDropdown(!showColumnDropdown)}
                  className="inline-flex items-center justify-center px-3 py-2 bg-white border border-neutral-200 text-[#344054] hover:bg-neutral-50 shadow-sm rounded-lg transition-all cursor-pointer"
                  title="Columns"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4.5 h-4.5 text-slate-700">
                    <path d="M2 5h20" /><path d="M6 12h12" /><path d="M9 19h6" />
                  </svg>
                </button>

                {showColumnDropdown && (
                  <div className="absolute right-0 mt-1.5 w-44 bg-white border border-neutral-200 rounded-lg shadow-lg py-2.5 z-40 text-left animate-fadeInMenu max-h-60 overflow-y-auto">
                    {hidableColumns.map(col => {
                      const colId = col.id || String(col.accessorKey || '');
                      const isVisible = !hiddenColumns.includes(colId);
                      return (
                        <label
                          key={colId}
                          className="flex items-center gap-2.5 px-4 py-1.5 text-[13.5px] font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer select-none"
                        >
                          <input
                            type="checkbox"
                            checked={isVisible}
                            onChange={() => toggleColumnVisibility(colId)}
                            className="w-4 h-4 rounded border-gray-300 text-neutral-800 focus:ring-neutral-800 cursor-pointer"
                          />
                          <span>{getColumnLabel(col)}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 4. Right Element */}
            {rightElement}
          </div>
        </div>
      )}

      {/* Main Table Bordered Card */}
      <div className="w-full bg-white border border-neutral-200/90 rounded-lg shadow-[0_1px_3px_rgba(0,0,0,0.05),0_1px_2px_rgba(0,0,0,0.02)]">
        <div className="w-full overflow-x-auto rounded-t-lg">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#F9FAFB]">
              <tr style={{ borderBottom: '2px solid #E5E7EB' }}>
                {visibleColumns.map((col, idx) => {
                  const colId = col.id || String(col.accessorKey || '');
                  const isSortable = col.enableSorting !== false && col.accessorKey;

                  return (
                    <th
                      key={colId || idx}
                      onClick={() => isSortable && typeof col.accessorKey === 'string' && handleSort(col.accessorKey)}
                      className={cn(
                        "px-6 py-3.5 text-[15px] font-semibold text-[#475467] tracking-wider select-none",
                        headerWeightClassName,
                        isSortable ? "cursor-pointer" : ""
                      )}
                    >
                      <span className="inline-flex items-center gap-1">
                        {col.header}
                        {isSortable && sortConfig?.key === col.accessorKey && (
                          sortConfig?.direction === 'asc'
                            ? <ArrowUp className="w-3.5 h-3.5" strokeWidth={2.5} />
                            : <ArrowDown className="w-3.5 h-3.5" strokeWidth={2.5} />
                        )}
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={visibleColumns.length} className="px-6 py-16 text-center bg-white">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <SwirlingEffectSpinner />
                      <p className="text-[13px] text-[#667085] font-medium">Loading data…</p>
                    </div>
                  </td>
                </tr>
              ) : paginatedData.length > 0 ? (
                paginatedData.map((row, rowIdx) => (
                  <tr
                    key={rowIdx}
                    onClick={() => onRowClick && onRowClick(row)}
                    className={cn(
                      "hover:bg-neutral-50/50 bg-white transition-colors duration-150",
                      onRowClick ? "cursor-pointer" : ""
                    )}
                    style={{ borderBottom: '1px solid #E5E7EB' }}
                  >
                    {visibleColumns.map((col, colIdx) => {
                      const colId = col.id || String(col.accessorKey || '');
                      const rawValue = col.accessorKey ? (row as Record<string, unknown>)[col.accessorKey as string] : undefined;

                      return (
                        <td key={colId || colIdx} className={cn("px-6 py-3.5 text-sm text-[#344054]", cellWeightClassName)}>
                          {col.cell ? col.cell({ row, value: rawValue }) : String(rawValue ?? '')}
                        </td>
                      );
                    })}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={visibleColumns.length} className="px-6 py-16 text-center select-none bg-white">
                    <div className="flex flex-col items-center justify-center gap-0 max-w-sm mx-auto">
                      <Image
                        src={NoResultFoundImg}
                        alt="No results found"
                        className="w-48 h-auto object-contain"
                        priority
                      />
                      <div>
                        <h4 className="text-[17px] font-medium text-[#667085]">No results found</h4>
                      </div>
                    </div >
                  </td >
                </tr >
              )
              }
            </tbody >
          </table >
        </div >

        {/* Custom Premium Pagination Footer (Matching User Mockup) */}
        {
          showPagination && (
            <div className="flex items-center justify-between px-6 py-3.5 border-t border-neutral-100 bg-[#FCFCFD] rounded-b-lg text-[14.5px] text-[#475467] select-none font-medium">
              {/* Left side: Showing X of Y row(s) */}
              <div>
                Showing <span className="font-semibold text-[#101828]">{paginatedData.length}</span> of <span className="font-semibold text-[#101828]">{displayTotalRows}</span> row(s).
              </div>

              {/* Right side controls */}
              <div className="flex items-center gap-6">
                {/* Rows per page selector */}
                {/* A server-paged table shows it only when the owner can act on it */}
                {(!isServerSide || isControlledPageSize) && (
                  <div className="flex items-center gap-2">
                    <span className="text-[#344054]">Rows per page</span>
                    <div className="relative" ref={pageSizeDropdownRef}>
                      <button
                        ref={pageSizeBtnRef}
                        type="button"
                        onClick={() => {
                          if (!isPageSizeOpen && pageSizeBtnRef.current) {
                            const rect = pageSizeBtnRef.current.getBoundingClientRect();
                            const spaceBelow = window.innerHeight - rect.bottom;
                            setPageSizeOpenUp(spaceBelow < 200);
                          }
                          setIsPageSizeOpen(!isPageSizeOpen);
                        }}
                        className="flex items-center justify-between min-w-[55px] bg-white border border-[#d0d5dd] rounded-lg px-2.5 py-1 text-[13px] font-semibold text-[#344054] hover:bg-neutral-50 cursor-pointer transition-all shadow-[0_1px_2px_rgba(16,24,40,0.05)]"
                      >
                        <span>{pageSize}</span>
                        <svg className="w-3.5 h-3.5 ml-2 text-gray-500 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>

                      {isPageSizeOpen && (
                        <div className={cn(
                          "absolute right-0 min-w-[65px] bg-white border border-neutral-200 rounded-lg shadow-lg py-1 z-50 animate-fadeInMenu text-center max-h-48 overflow-y-auto",
                          pageSizeOpenUp ? "bottom-full mb-1.5" : "top-full mt-1.5"
                        )}>
                          {[5, 10, 15, 20, 30, 50, 100].map((size) => {
                            const isSelected = size === pageSize;
                            return (
                              <button
                                key={size}
                                type="button"
                                onClick={() => {
                                  setPageSize(size);
                                  setCurrentPage(1);
                                  setIsPageSizeOpen(false);
                                }}
                                className={cn(
                                  "w-full px-3 py-1.5 text-xs font-semibold text-center hover:bg-neutral-50 transition-colors cursor-pointer block",
                                  isSelected ? "bg-neutral-100 text-[#101828]" : "text-[#344054]"
                                )}
                              >
                                {size}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Page indicator */}
                <div>
                  Page <span className="font-semibold text-[#101828]">{displayCurrentPage}</span> of <span className="font-semibold text-[#101828]">{displayTotalPages}</span>
                </div>

                {/* Navigation buttons */}
                <div className="flex items-center gap-1.5">
                  {/* First page */}
                  <button
                    onClick={() => handlePageChange(1)}
                    disabled={displayCurrentPage === 1}
                    className="flex items-center justify-center w-8 h-8 rounded-lg border border-[#d0d5dd] text-[#344054] bg-white hover:bg-neutral-50 hover:text-neutral-900 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-all shadow-[0_1px_2px_rgba(16,24,40,0.05)]"
                    title="First Page"
                  >
                    <ChevronsLeft className="w-4 h-4" strokeWidth={2.25} />
                  </button>
                  {/* Previous */}
                  <button
                    onClick={() => handlePageChange(displayCurrentPage - 1)}
                    disabled={displayCurrentPage === 1}
                    className="flex items-center justify-center w-8 h-8 rounded-lg border border-[#d0d5dd] text-[#344054] bg-white hover:bg-neutral-50 hover:text-neutral-900 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-all shadow-[0_1px_2px_rgba(16,24,40,0.05)]"
                    title="Previous Page"
                  >
                    <ChevronLeft className="w-4 h-4" strokeWidth={2.25} />
                  </button>
                  {/* Next */}
                  <button
                    onClick={() => handlePageChange(displayCurrentPage + 1)}
                    disabled={displayCurrentPage === displayTotalPages}
                    className="flex items-center justify-center w-8 h-8 rounded-lg border border-[#d0d5dd] text-[#344054] bg-white hover:bg-neutral-50 hover:text-neutral-900 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-all shadow-[0_1px_2px_rgba(16,24,40,0.05)]"
                    title="Next Page"
                  >
                    <ChevronRight className="w-4 h-4" strokeWidth={2.25} />
                  </button>
                  {/* Last page */}
                  <button
                    onClick={() => handlePageChange(displayTotalPages)}
                    disabled={displayCurrentPage === displayTotalPages}
                    className="flex items-center justify-center w-8 h-8 rounded-lg border border-[#d0d5dd] text-[#344054] bg-white hover:bg-neutral-50 hover:text-neutral-900 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-all shadow-[0_1px_2px_rgba(16,24,40,0.05)]"
                    title="Last Page"
                  >
                    <ChevronsRight className="w-4 h-4" strokeWidth={2.25} />
                  </button>
                </div>
              </div>
            </div>
          )
        }
      </div >
    </div >
  );
}
