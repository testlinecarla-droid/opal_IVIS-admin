/**
 * @deprecated UI state lives in `store/app.store.ts` (Zustand: sidebarCollapsed, theme).
 * This file remains for type re-exports only.
 */
export type { UIState } from '@/types/store.interface';
export { useAppStore as useUiStore } from './app.store';
