'use client';

import { toast } from 'sonner';
import React, { useState, useEffect, useCallback } from 'react';

import { getApiErrorMessage } from '@/lib/apiResponse';
import { CustomSelect } from '@/components/ui/CustomSelect';

import { useAuth } from '@/features/auth/components/AuthProvider';
import { masterService } from '@/features/masters/api/masters.api';
import { configurationService } from '@/features/configuration/api/configuration.api';
import { emptyConfigurationForm, type ConfigurationFormState } from '@/features/configuration/types';
import { syncService } from '@/features/sync/api/sync.api';
import type { ApiSyncRun } from '@/features/sync/types';
import { useSyncActivityStream } from '@/features/sync/hooks/useSyncActivityStream';
import { SyncProgressPanel } from '@/features/sync/components/SyncProgressPanel';
import { SyncNowCard, SyncRunHistoryCard, type ConnectionStep } from '@/features/sync/components/SyncLogCard';
import {
  AuditLogToolbarButton,
  EntityAuditLogView,
  useEntityAuditLogToggle,
} from '@/features/audit-logs/hooks/useEntityAuditLogToggle';

const SyncLogPage: React.FC = () => {
  const { showLogs, openLogs, closeLogs } = useEntityAuditLogToggle();
  const [centreOptions, setCentreOptions] = useState<{ id: string; name: string; code: string }[]>([]);
  const [selectedCenterId, setSelectedCenterId] = useState('');

  const [configForm, setConfigForm] = useState<ConfigurationFormState>(emptyConfigurationForm);
  const [savingConfig, setSavingConfig] = useState(false);

  const [syncRuns, setSyncRuns] = useState<ApiSyncRun[]>([]);
  const [syncing, setSyncing] = useState(false);

  const { user } = useAuth();
  const scopedCentreId = user?.center_id ?? '';
  const isSuperAdmin = user?.access_scope === 'global';

  useEffect(() => {
    if (scopedCentreId) {
      setSelectedCenterId((prev) => prev || scopedCentreId);
    }
  }, [scopedCentreId]);

  const updateConfig = <K extends keyof ConfigurationFormState>(
    key: K,
    value: ConfigurationFormState[K],
  ) => setConfigForm((prev) => ({ ...prev, [key]: value }));

  // Load the selected centre's configuration — only the sync-schedule fields
  // are edited/shown here, but the whole form is fetched so saveConfig()
  // never clobbers the rest of the centre's settings.
  useEffect(() => {
    if (!selectedCenterId) {
      setConfigForm(emptyConfigurationForm());
      return;
    }
    const fetchConfig = async () => {
      try {
        const cfg = await configurationService.getByCentre(selectedCenterId);
        setConfigForm({
          sync_mode: cfg.sync_mode ?? 'Manual',
          sync_time_morning: cfg.sync_time_morning ?? '',
          sync_time_evening: cfg.sync_time_evening ?? '',
          redo_test_enabled: cfg.redo_test_enabled ?? true,
          auto_close: cfg.auto_close ?? false,
          auto_close_time: cfg.auto_close_time ?? '',
          payment_mandatory: cfg.payment_mandatory ?? true,
          working_hours_start: cfg.working_hours_start ?? '',
          working_hours_end: cfg.working_hours_end ?? '',
        });
      } catch {
        setConfigForm(emptyConfigurationForm());
      }
    };
    void fetchConfig();
  }, [selectedCenterId]);

  const saveConfig = async () => {
    if (!selectedCenterId) {
      toast.error('Select a centre first');
      return;
    }
    setSavingConfig(true);
    try {
      await configurationService.upsert({
        centre_id: selectedCenterId,
        sync_mode: configForm.sync_mode,
        sync_time_morning: configForm.sync_time_morning.trim() || undefined,
        sync_time_evening: configForm.sync_time_evening.trim() || undefined,
        redo_test_enabled: configForm.redo_test_enabled,
        auto_close: configForm.auto_close,
        auto_close_time: configForm.auto_close_time.trim() || undefined,
        payment_mandatory: configForm.payment_mandatory,
        working_hours_start: configForm.working_hours_start.trim() || undefined,
        working_hours_end: configForm.working_hours_end.trim() || undefined,
      });
      toast.success('Sync schedule saved');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save sync schedule'));
    } finally {
      setSavingConfig(false);
    }
  };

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
  const { activity, isConnected, connect, disconnect } = useSyncActivityStream();

  // Connection checklist shown permanently on the Manual Sync card — real
  // state, not simulated. Idle (no run yet/in flight) → both steps pending.
  // Once a run starts: "Connecting" is active until the socket's own
  // `connect` event fires, "Connected" flips once it does, and once real
  // entity activity starts arriving the detailed SyncProgressPanel checklist
  // takes over below.
  const connectionSteps: ConnectionStep[] = [
    {
      label: 'Connecting to Central Database',
      status: !syncing ? 'pending' : isConnected ? 'done' : 'active',
    },
    {
      label: 'Connected successfully',
      status: !syncing
        ? 'pending'
        : isConnected
          ? activity.length > 0
            ? 'done'
            : 'active'
          : 'pending',
    },
  ];

  const triggerSync = async () => {
    setSyncing(true);
    connect(() => {
      // sync:complete already fired — nothing to do here, the HTTP response
      // below is what drives the toast/history refresh. The stream closes itself.
    });
    try {
      const result = await syncService.trigger();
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
      toast.error(getApiErrorMessage(err, 'Failed to trigger sync'));
    } finally {
      setSyncing(false);
      disconnect();
    }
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
      {/* Toolbar: Log + centre filter */}
      <div className="flex items-center justify-end gap-3">
        <AuditLogToolbarButton onClick={openLogs} />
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
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-6 items-start w-full">
        {/* Left: Sync Now action + schedule config + live progress while syncing */}
        <div className="flex flex-col gap-4">
          <SyncNowCard
            syncing={syncing}
            disabled={!selectedCenterId}
            onSyncNow={() => void triggerSync()}
            connectionSteps={connectionSteps}
          />

          {configForm.sync_mode === 'Automatic' && (
            <div className="border border-neutral-200 rounded-xl bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-[13.5px] font-semibold text-slate-800">Automatic Sync Schedule</h4>
                <button
                  onClick={() => void saveConfig()}
                  disabled={!selectedCenterId || savingConfig}
                  className="px-4 py-1.5 bg-slate-900 text-white rounded-lg text-[12.5px] font-semibold hover:bg-slate-800 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {savingConfig ? 'Saving…' : 'Save'}
                </button>
              </div>
              <div className="grid grid-cols-1 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Sync Time (Morning)</label>
                  <input
                    type="time"
                    value={configForm.sync_time_morning}
                    onChange={(e) => updateConfig('sync_time_morning', e.target.value)}
                    className="px-3.5 py-2.5 w-full border border-neutral-200 rounded-xl text-[13.5px] font-medium text-slate-700 bg-white focus:outline-none focus:border-neutral-800 focus:ring-1 focus:ring-neutral-800 transition-all shadow-sm"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Sync Time (Evening)</label>
                  <input
                    type="time"
                    value={configForm.sync_time_evening}
                    onChange={(e) => updateConfig('sync_time_evening', e.target.value)}
                    className="px-3.5 py-2.5 w-full border border-neutral-200 rounded-xl text-[13.5px] font-medium text-slate-700 bg-white focus:outline-none focus:border-neutral-800 focus:ring-1 focus:ring-neutral-800 transition-all shadow-sm"
                  />
                </div>
              </div>
            </div>
          )}

          {syncing && activity.length > 0 && <SyncProgressPanel activity={activity} />}
        </div>

        {/* Right: full run history */}
        <SyncRunHistoryCard runs={syncRuns} />
      </div>
    </div>
  );
};

export default SyncLogPage;
