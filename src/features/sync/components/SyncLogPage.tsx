'use client';

import { toast } from 'sonner';
import { ArrowDownToLine, ArrowUpFromLine } from 'lucide-react';
import React, { useState, useEffect, useCallback } from 'react';

import { getApiErrorMessage } from '@/lib/apiResponse';
import { CustomSelect } from '@/components/ui/CustomSelect';

import { useAuth } from '@/features/auth/components/AuthProvider';
import { masterService } from '@/features/masters/api/masters.api';
import { syncService } from '@/features/sync/api/sync.api';
import type { ApiSyncRun, SyncMode } from '@/features/sync/types';
import { useSyncActivityStream } from '@/features/sync/hooks/useSyncActivityStream';
import { SyncRunHistoryTable } from '@/features/sync/components/SyncRunHistoryTable';
import { SyncRunModal } from '@/features/sync/components/SyncRunModal';
import { SyncRunDetailDrawer } from '@/features/sync/components/SyncRunDetailDrawer';
import {
  EntityAuditLogView,
  useEntityAuditLogToggle,
} from '@/features/audit-logs/hooks/useEntityAuditLogToggle';

const SyncLogPage: React.FC = () => {
  const { showLogs, closeLogs } = useEntityAuditLogToggle();
  const [centreOptions, setCentreOptions] = useState<{ id: string; name: string; code: string }[]>([]);
  const [selectedCenterId, setSelectedCenterId] = useState('');


  const [syncRuns, setSyncRuns] = useState<ApiSyncRun[]>([]);
  const [syncing, setSyncing] = useState(false);

  // Run modal + history drill-down.
  const [modalOpen, setModalOpen] = useState(false);
  const [runResult, setRunResult] = useState<ApiSyncRun | null>(null);
  const [previewing, setPreviewing] = useState(false);
  // Which half is running, so the modal can name it rather than always
  // claiming a two-way sync.
  const [runMode, setRunMode] = useState<SyncMode>('push');
  const [detailRun, setDetailRun] = useState<ApiSyncRun | null>(null);

  const { user } = useAuth();
  const scopedCentreId = user?.center_id ?? '';
  const isSuperAdmin = user?.access_scope === 'global';

  useEffect(() => {
    if (scopedCentreId) {
      setSelectedCenterId((prev) => prev || scopedCentreId);
    }
  }, [scopedCentreId]);

  // Load persisted run history on mount (GET /sync/runs, backed by
  // sync_run_log — survives page refresh).
  const fetchSyncRuns = useCallback(async () => {
    try {
      const runs = await syncService.getRuns();
      setSyncRuns(Array.isArray(runs) ? runs : []);
    } catch (err) {
      console.error('Failed to load sync run history:', err);
    }
  }, []);

  useEffect(() => {
    void fetchSyncRuns();
  }, [fetchSyncRuns]);

  // Live per-entity progress over WebSocket — purely additive UI feedback;
  // the HTTP POST /sync/trigger call below remains the authoritative result.
  const { activity, connect, disconnect } = useSyncActivityStream();

  const triggerSync = async (mode: SyncMode) => {
    setSyncing(true);
    setRunMode(mode);
    setRunResult(null);
    setModalOpen(true);
    connect(() => {
      // sync:complete already fired — nothing to do here, the HTTP response
      // below is what drives the toast/history refresh. The stream closes itself.
    });
    try {
      const result = await syncService.trigger(mode);
      setRunResult(result);
      const pulledCount = Object.values(result.pulled).reduce((sum, n) => sum + n, 0);
      const pushedCount = Object.values(result.pushed).reduce((sum, n) => sum + n, 0);
      if (result.status === 'SUCCESS') {
        toast.success(`Sync complete — ${pulledCount} pulled, ${pushedCount} pushed`);
      } else if (result.status === 'PARTIAL') {
        toast.warning(`Sync partially completed — ${pulledCount} pulled, ${pushedCount} pushed`);
      } else {
        toast.error(result.error ?? 'Sync failed');
      }
      await fetchSyncRuns();
    } catch (err) {
      const message = getApiErrorMessage(err, 'Failed to trigger sync');
      toast.error(message);
      // A request that never reached a run still needs an outcome in the modal,
      // or it would sit on the loader forever with no way to dismiss it.
      setRunResult({
        id: 'failed',
        started_at: new Date().toISOString(),
        finished_at: new Date().toISOString(),
        status: 'FAILED',
        pushed: {},
        pulled: {},
        error: message,
      });
    } finally {
      setSyncing(false);
      disconnect();
    }
  };

  /**
   * Runs the modal against fabricated activity so the animation and the
   * finished state can be checked without a reachable central server — the
   * real path needs an onboarded centre, a credential and a live host, none of
   * which are available while the UI itself is being worked on.
   */
  const previewSyncModal = () => {
    setRunResult(null);
    setPreviewing(true);
    setModalOpen(true);
    // Long enough to watch three stages tick over and hand on. A shorter
    // preview lands mid-stage and never shows a step completing, which is the
    // part worth checking.
    const PREVIEW_MS = 8_500;
    window.setTimeout(() => {
      setRunResult({
        id: 'preview',
        started_at: new Date(Date.now() - PREVIEW_MS).toISOString(),
        finished_at: new Date().toISOString(),
        status: 'SUCCESS',
        pushed: { Customer: 12, VehicleRecord: 8, Job: 3 },
        pulled: { Centre: 1, Line: 4, User: 6 },
      });
      setPreviewing(false);
    }, PREVIEW_MS);
  };

  useEffect(() => {
    const fetchCentres = async () => {
      try {
        const response = await masterService.centres.getAll({ nonPaginated: true });
        setCentreOptions(
          response.data
            .filter((c) => c.status === 'Active')
            .map((c) => ({ id: c.id, name: c.centre_name, code: c.code })),
        );
      } catch (err) {
        console.error('Failed to load centres:', err);
      }
    };

    void fetchCentres();
  }, []);

  const selectedCenter = centreOptions.find((c) => c.id === selectedCenterId);

  const centerSelectOptions = centreOptions.map((centre) => ({
    label: centre.name,
    value: centre.id,
  }));

  if (showLogs) {
    return (
      <div className="w-full flex flex-col">
        <EntityAuditLogView entityType="Configurations" onBack={closeLogs} />
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Toolbar: centre filter + the run action. The audit-log button is gone:
          the Run History table below IS this page's log, so a second one only
          split the same question across two places. */}
      <div className="flex items-center justify-end gap-3">
        {isSuperAdmin ? (
          <div className="w-64">
            <CustomSelect
              label="Select Center"
              value={selectedCenterId}
              onChange={setSelectedCenterId}
              options={centerSelectOptions}
            />
          </div>
        ) : (
          selectedCenter?.name && (
            <span className="text-[13px] font-medium text-slate-600 bg-white border border-neutral-200 rounded-lg px-3.5 py-2 shadow-sm">
              {selectedCenter.name}
            </span>
          )
        )}

        <button
          type="button"
          onClick={previewSyncModal}
          className="rounded-lg border border-dashed border-neutral-300 px-3.5 py-2 text-[12.5px] font-semibold text-slate-500 transition-colors hover:bg-neutral-50"
        >
          Preview
        </button>

        <button
          type="button"
          onClick={() => void triggerSync('pull')}
          disabled={!selectedCenterId || syncing}
          title="Bring central's master data down: centres, lines, users, roles, charges, cameras"
          className="group flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-[13px] font-semibold text-white shadow-sm transition-all hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ArrowDownToLine
            className={`h-3.5 w-3.5 transition-transform duration-300 ${
              syncing ? '' : 'group-hover:translate-y-0.5'
            }`}
          />
          Sync Masters
        </button>

        <button
          type="button"
          onClick={() => void triggerSync('push')}
          disabled={!selectedCenterId || syncing}
          title="Send this centre's jobs, payments, appointments and customers up to central"
          className="group flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-[13px] font-semibold text-white shadow-sm transition-all hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ArrowUpFromLine
            className={`h-3.5 w-3.5 transition-transform duration-300 ${
              syncing ? '' : 'group-hover:-translate-y-0.5'
            }`}
          />
          Push Data
        </button>
      </div>

      <SyncRunHistoryTable runs={syncRuns} onView={setDetailRun} />

      <SyncRunModal
        open={modalOpen}
        phase={syncing || previewing ? 'running' : 'done'}
        mode={runMode}
        activity={activity}
        result={runResult}
        onClose={() => setModalOpen(false)}
      />

      <SyncRunDetailDrawer run={detailRun} onClose={() => setDetailRun(null)} />
    </div>
  );
};

export default SyncLogPage;
