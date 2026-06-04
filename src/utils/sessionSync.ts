const TAB_SESSION_SYNC_KEY = 'ivis_tab_session_synced';

export function isTabSessionSynced(): boolean {
  if (typeof window === 'undefined') return false;
  return sessionStorage.getItem(TAB_SESSION_SYNC_KEY) === '1';
}

export function markTabSessionSynced(): void {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem(TAB_SESSION_SYNC_KEY, '1');
}

export function clearTabSessionSync(): void {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(TAB_SESSION_SYNC_KEY);
}
