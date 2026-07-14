'use client';

import { toast } from 'sonner';
import React, { useState, useEffect, useCallback } from 'react';

import { getApiErrorMessage } from '@/lib/apiResponse';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';

import { useAuth } from '@/features/auth/components/AuthProvider';
import { masterService } from '@/features/masters/api/masters.api';
import { configurationService } from '@/features/configuration/api/configuration.api';
import { emptyConfigurationForm, type ConfigurationFormState } from '@/features/configuration/types';
import { syncService } from '@/features/sync/api/sync.api';
import type { ApiSyncRun } from '@/features/sync/types';
import { useSyncActivityStream } from '@/features/sync/hooks/useSyncActivityStream';
import { SyncProgressPanel } from '@/features/sync/components/SyncProgressPanel';
import { SyncLogCard } from '@/features/sync/components/SyncLogCard';
import {
  AuditLogToolbarButton,
  EntityAuditLogView,
  useEntityAuditLogToggle,
} from '@/features/audit-logs/hooks/useEntityAuditLogToggle';

type ConfigSection = 'centre' | 'admin_pc' | 'lines' | 'cameras' | 'sync_log';

const CONFIG_SECTION_ENTITY: Record<ConfigSection, string> = {
  centre: 'Configurations',
  admin_pc: 'AdminPc',
  lines: 'Line',
  cameras: 'Camera',
  sync_log: 'Configurations',
};

const CentreSetupForm: React.FC = () => {
  const { showLogs, openLogs, closeLogs } = useEntityAuditLogToggle();
  const [adminPcConfigs, setAdminPcConfigs] = useState<
    { id: string; name: string; in_file_path: string; out_file_path: string }[]
  >([]);
  const [savingPcId, setSavingPcId] = useState<string | null>(null);
  const [lineConfigs, setLineConfigs] = useState<
    { id: string; name: string; code: string; in_file_path: string; out_file_path: string }[]
  >([]);
  const [savingLineId, setSavingLineId] = useState<string | null>(null);
  const [cameraConfigs, setCameraConfigs] = useState<
    { id: string; name: string; code: string; ftp_directory: string }[]
  >([]);
  const [savingCameraId, setSavingCameraId] = useState<string | null>(null);
  const [centreOptions, setCentreOptions] = useState<{ id: string; name: string; code: string }[]>([]);
  const [selectedCenterId, setSelectedCenterId] = useState('');

  // Per-centre configuration (sync mode, redo test, auto-close, payment, hours).
  const [configForm, setConfigForm] = useState<ConfigurationFormState>(emptyConfigurationForm);
  const [savingConfig, setSavingConfig] = useState(false);

  // Database Sync (HTTPS-only, chunked) — "Sync Now" button + persisted run history.
  const [syncRuns, setSyncRuns] = useState<ApiSyncRun[]>([]);
  const [syncing, setSyncing] = useState(false);

  // Super admins (org/system level) can pick any centre; a centre-scoped user
  // is locked to their own assigned centre.
  const { user } = useAuth();
  const scopedCentreId = user?.center_id ?? '';
  const isSuperAdmin = user?.access_scope === 'global';
  // Database Sync visibility is fixed to these two roles — deliberately NOT
  // driven by the Configuration module's create/edit permission matrix, so a
  // role's Configuration checkboxes can never hide/show the Sync section.
  const canUseSync = isSuperAdmin || (user?.access_scope === 'centre' && user?.is_center_admin === true);

  const [activeSection, setActiveSection] = useState<ConfigSection>('centre');
  const SECTIONS: { key: ConfigSection; label: string }[] = [
    { key: 'centre', label: 'Centre Setup' },
    { key: 'admin_pc', label: 'Admin PC' },
    { key: 'lines', label: 'Line Details' },
    { key: 'cameras', label: 'Camera Details' },
    ...(canUseSync ? [{ key: 'sync_log' as ConfigSection, label: 'Sync Log' }] : []),
  ];

  const selectSection = (key: ConfigSection) => {
    setActiveSection(key);
    closeLogs();
  };

  // Default to the user's own assigned centre on load — for centre-scoped users
  // AND super admins who have a centre. Super admins can still switch via the
  // filter (this only sets the initial value, never overrides a manual pick).
  useEffect(() => {
    if (scopedCentreId) {
      setSelectedCenterId((prev) => prev || scopedCentreId);
    }
  }, [scopedCentreId]);

  const updateConfig = <K extends keyof ConfigurationFormState>(
    key: K,
    value: ConfigurationFormState[K],
  ) => setConfigForm((prev) => ({ ...prev, [key]: value }));

  // Load the selected centre's configuration (defaults when none exists yet).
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
        // No configuration yet for this centre — start from defaults.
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
      toast.success('Configuration saved');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save configuration'));
    } finally {
      setSavingConfig(false);
    }
  };

  // Database Sync — load persisted run history on mount (GET /sync/runs,
  // survives page refresh — see Database_sync_arch_replan.md §10/§11).
  // Visible/usable for Super Admin and Center Admin only — fixed, not driven
  // by the Configuration module's permission matrix (see canUseSync above).
  const fetchSyncRuns = useCallback(async () => {
    if (!canUseSync) return;
    try {
      const runs = await syncService.getRuns();
      setSyncRuns(runs);
    } catch (err) {
      console.error('Failed to load sync run history:', err);
    }
  }, [canUseSync]);

  useEffect(() => {
    void fetchSyncRuns();
  }, [fetchSyncRuns]);

  // Live per-entity progress over WebSocket — purely additive UI feedback;
  // the HTTP POST /sync/trigger call below remains the authoritative result.
  const { activity, connect, disconnect } = useSyncActivityStream();

  const triggerSync = async () => {
    if (!canUseSync) return;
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
            .map((c) => ({ id: c.id, name: c.name, code: c.code })),
        );
      } catch (err) {
        console.error('Failed to load centres:', err);
      }
    };

    void fetchCentres();
  }, []);

  // Load Admin PCs for the IN/OUT folder-path configuration.
  useEffect(() => {
    const fetchPcs = async () => {
      try {
        const res = await masterService.pcs.getAll({ limit: 1000 });
        setAdminPcConfigs(
          res.data.map((p) => ({
            id: p.id,
            name: p.name,
            in_file_path: p.in_file_path ?? '',
            out_file_path: p.out_file_path ?? '',
          })),
        );
      } catch (err) {
        console.error('Failed to load admin PCs:', err);
      }
    };
    void fetchPcs();
  }, []);

  const updatePcConfig = (
    pcId: string,
    field: 'in_file_path' | 'out_file_path',
    value: string,
  ) => {
    setAdminPcConfigs((prev) =>
      prev.map((c) => (c.id === pcId ? { ...c, [field]: value } : c)),
    );
  };

  const savePcConfig = async (pcId: string) => {
    const cfg = adminPcConfigs.find((c) => c.id === pcId);
    if (!cfg) return;
    setSavingPcId(pcId);
    try {
      await masterService.pcs.update(pcId, {
        in_file_path: cfg.in_file_path.trim() || undefined,
        out_file_path: cfg.out_file_path.trim() || undefined,
      });
      toast.success('Admin PC folder paths saved');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save folder paths'));
    } finally {
      setSavingPcId(null);
    }
  };

  // Load the selected centre's lines (with their IN/OUT folder paths).
  useEffect(() => {
    const fetchLines = async () => {
      if (!selectedCenterId) {
        setLineConfigs([]);
        return;
      }
      try {
        const response = await masterService.lines.getAll({
          nonPaginated: true,
          centre_id: selectedCenterId,
        });
        setLineConfigs(
          response.data
            .filter((l) => l.status === 'Active')
            .map((l) => ({
              id: l.id,
              name: l.name,
              code: l.code,
              in_file_path: l.in_file_path ?? '',
              out_file_path: l.out_file_path ?? '',
            })),
        );
      } catch (err) {
        console.error('Failed to load lines:', err);
        setLineConfigs([]);
      }
    };
    void fetchLines();
  }, [selectedCenterId]);

  const updateLineConfig = (
    lineId: string,
    field: 'in_file_path' | 'out_file_path',
    value: string,
  ) => {
    setLineConfigs((prev) =>
      prev.map((l) => (l.id === lineId ? { ...l, [field]: value } : l)),
    );
  };

  const saveLineConfig = async (lineId: string) => {
    const cfg = lineConfigs.find((l) => l.id === lineId);
    if (!cfg) return;
    setSavingLineId(lineId);
    try {
      await masterService.lines.update(lineId, {
        in_file_path: cfg.in_file_path.trim() || undefined,
        out_file_path: cfg.out_file_path.trim() || undefined,
      });
      toast.success('Line folder paths saved');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save folder paths'));
    } finally {
      setSavingLineId(null);
    }
  };

  // Load the selected centre's cameras (IN folder = ftp_directory; cameras have no OUT).
  useEffect(() => {
    const fetchCameras = async () => {
      if (!selectedCenterId) {
        setCameraConfigs([]);
        return;
      }
      try {
        const response = await masterService.cameras.getAll({ limit: 1000 });
        setCameraConfigs(
          response.data
            .filter((c) => c.line?.centre_id === selectedCenterId)
            .map((c) => ({
              id: c.id,
              name: c.camera_name,
              code: c.code,
              ftp_directory: c.ftp_directory ?? '',
            })),
        );
      } catch (err) {
        console.error('Failed to load cameras:', err);
        setCameraConfigs([]);
      }
    };
    void fetchCameras();
  }, [selectedCenterId]);

  const updateCameraConfig = (cameraId: string, value: string) => {
    setCameraConfigs((prev) =>
      prev.map((c) => (c.id === cameraId ? { ...c, ftp_directory: value } : c)),
    );
  };

  const saveCameraConfig = async (cameraId: string) => {
    const cfg = cameraConfigs.find((c) => c.id === cameraId);
    if (!cfg) return;
    setSavingCameraId(cameraId);
    try {
      await masterService.cameras.update(cameraId, {
        ftp_directory: cfg.ftp_directory.trim() || undefined,
      });
      toast.success('Camera folder path saved');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save folder path'));
    } finally {
      setSavingCameraId(null);
    }
  };

  const selectedCenter = centreOptions.find((c) => c.id === selectedCenterId);

  const centerSelectOptions = centreOptions.map((centre) => ({
    label: centre.name,
    value: centre.id,
  }));

  if (showLogs) {
    return (
      <div className="w-full border border-neutral-200 rounded-xl bg-white shadow-sm flex flex-col min-h-140 p-4">
        <EntityAuditLogView
          entityType={CONFIG_SECTION_ENTITY[activeSection]}
          onBack={closeLogs}
        />
      </div>
    );
  }

  return (
    <div className="w-full border border-neutral-200 rounded-xl bg-white shadow-sm flex flex-col min-h-140">
      {/* Top bar: section tabs (left) + Log + global centre filter (right) */}
      <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-neutral-100">
        <div className="flex items-center gap-1 flex-wrap">
          {SECTIONS.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => selectSection(s.key)}
              className={`px-4 py-2 rounded-lg text-[14.5px] font-medium transition-colors cursor-pointer ${activeSection === s.key
                  ? 'bg-neutral-100 text-[#111827]'
                  : 'text-slate-600 hover:bg-neutral-50'
                }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 shrink-0">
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
              <span className="text-[13px] font-medium text-slate-600 bg-neutral-50 border border-neutral-200 rounded-lg px-3.5 py-2">
                {selectedCenter.name}
              </span>
            )
          )}
        </div>
      </div>

      {/* Section content */}
      <div className="flex-1 min-w-0">
        {activeSection === 'centre' && (
          <div className="p-6">
            <div className="mb-6">
              <h3 className="text-[17px] font-semibold text-slate-800">Centre Setup</h3>
              <p className="text-[13.5px] text-slate-500 mt-0.5">
                Configure operational settings, sync mode, and working hours for the selected centre
              </p>
            </div>

            <div className="flex flex-col gap-6">
              {/* Read-only centre summary (the centre is chosen from the top filter) */}
              <div className="w-full flex flex-col md:flex-row md:items-center md:justify-between gap-6 p-5 border border-neutral-200 rounded-xl bg-neutral-50/50 shadow-sm">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-neutral-100 flex items-center justify-center border border-neutral-200 text-[#1a1a1a] shrink-0">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                  </div>
                  <div>
                    <span className="text-[13px] font-semibold uppercase tracking-wider text-slate-400 block mb-0.5">Active Station / Center</span>
                    <h4 className="text-[17px] font-semibold text-slate-800">
                      {selectedCenter?.name || (isSuperAdmin ? 'Select a center from the filter' : 'Your centre')}
                    </h4>
                  </div>
                </div>
                <div className="flex gap-8 items-center border-t md:border-t-0 md:border-l border-neutral-200 pt-4 md:pt-0 md:pl-8">
                  <div className="flex flex-col items-center">
                    <span className="text-[12px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Center Code</span>
                    <span className="text-[14.5px] font-semibold text-slate-700 bg-neutral-100 border border-neutral-200 px-2.5 py-1 rounded-lg text-center min-w-20">
                      {selectedCenter?.code || '—'}
                    </span>
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="text-[12px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Status</span>
                    <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-emerald-600">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                      Active
                    </span>
                  </div>
                </div>
              </div>

              {/* Grid of Settings Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                {/* Automatic Sync Mode */}
                <div className="flex items-start justify-between p-5 border border-neutral-200 rounded-xl bg-white shadow-sm hover:shadow-md hover:border-neutral-300 transition-all">
                  <div className="flex gap-4">
                    <div className="w-10 h-10 rounded-lg bg-neutral-50 flex items-center justify-center border border-neutral-200 text-gray-600 shrink-0">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15a4.5 4.5 0 004.5 4.5H18a3.75 3.75 0 001.332-7.257 3 3 0 00-3.758-3.848 5.25 5.25 0 00-10.233 2.33A4.502 4.502 0 002.25 15z" />
                      </svg>
                    </div>
                    <div className="flex flex-col gap-1 pr-4">
                      <span className="text-[14.5px] font-bold text-gray-800">Automatic Sync Mode</span>
                      <span className="text-[12px] text-gray-400 leading-normal">
                        Sync vehicle data and inspection reports with central servers automatically.
                      </span>
                    </div>
                  </div>
                  <div className="pt-1">
                    <ToggleSwitch
                      checked={configForm.sync_mode === 'Automatic'}
                      onChange={(checked) => updateConfig('sync_mode', checked ? 'Automatic' : 'Manual')}
                      hideLabel
                      label="Automatic Sync Mode"
                    />
                  </div>
                </div>

                {/* Redo Test */}
                <div className="flex items-start justify-between p-5 border border-neutral-200 rounded-xl bg-white shadow-sm hover:shadow-md hover:border-neutral-300 transition-all">
                  <div className="flex gap-4">
                    <div className="w-10 h-10 rounded-lg bg-neutral-50 flex items-center justify-center border border-neutral-200 text-gray-600 shrink-0">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
                      </svg>
                    </div>
                    <div className="flex flex-col gap-1 pr-4">
                      <span className="text-[16px] font-semibold text-slate-800">Redo Test</span>
                      <span className="text-[13.5px] text-slate-500 leading-normal">
                        Enable option to re-test failed vehicle parts within the current session.
                      </span>
                    </div>
                  </div>
                  <div className="pt-1">
                    <ToggleSwitch
                      checked={configForm.redo_test_enabled}
                      onChange={(checked) => updateConfig('redo_test_enabled', checked)}
                      hideLabel
                      label="Redo Test"
                    />
                  </div>
                </div>

                {/* Payment Mandatory */}
                <div className="flex items-start justify-between p-5 border border-neutral-200 rounded-xl bg-white shadow-sm hover:shadow-md hover:border-neutral-300 transition-all">
                  <div className="flex gap-4">
                    <div className="w-10 h-10 rounded-lg bg-neutral-50 flex items-center justify-center border border-neutral-200 text-gray-600 shrink-0">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5h16.5c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125H3.75a1.125 1.125 0 01-1.125-1.125V5.625C2.625 5.004 3.129 4.5 3.75 4.5z" />
                      </svg>
                    </div>
                    <div className="flex flex-col gap-1 pr-4">
                      <span className="text-[16px] font-semibold text-slate-800">Payment Mandatory</span>
                      <span className="text-[13.5px] text-slate-500 leading-normal">
                        Require complete payment validation before starting any inspections.
                      </span>
                    </div>
                  </div>
                  <div className="pt-1">
                    <ToggleSwitch
                      checked={configForm.payment_mandatory}
                      onChange={(checked) => updateConfig('payment_mandatory', checked)}
                      hideLabel
                      label="Payment Mandatory"
                    />
                  </div>
                </div>

                {/* Auto Close */}
                <div className="flex items-start justify-between p-5 border border-neutral-200 rounded-xl bg-white shadow-sm hover:shadow-md hover:border-neutral-300 transition-all">
                  <div className="flex gap-4">
                    <div className="w-10 h-10 rounded-lg bg-neutral-50 flex items-center justify-center border border-neutral-200 text-gray-600 shrink-0">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                      </svg>
                    </div>
                    <div className="flex flex-col gap-1 pr-4">
                      <span className="text-[16px] font-semibold text-slate-800">Auto Close</span>
                      <span className="text-[13.5px] text-slate-500 leading-normal">
                        Automatically close all pending and open tests at the end of the day.
                      </span>
                    </div>
                  </div>
                  <div className="pt-1">
                    <ToggleSwitch
                      checked={configForm.auto_close}
                      onChange={(checked) => updateConfig('auto_close', checked)}
                      hideLabel
                      label="Auto Close"
                    />
                  </div>
                </div>
              </div>

              {/* Timing Section */}
              <div className="border border-neutral-200 rounded-xl bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 rounded-lg bg-neutral-50 flex items-center justify-center text-gray-600 border border-neutral-200">
                    <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <h4 className="text-[15px] font-semibold text-slate-800">Operational Timing</h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Working Hours Start</label>
                    <div className="relative flex items-center">
                      <span className="absolute left-3.5 text-gray-400">
                        <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </span>
                      <input
                        type="time"
                        value={configForm.working_hours_start}
                        onChange={(e) => updateConfig('working_hours_start', e.target.value)}
                        className="pl-11 pr-4 py-2.5 w-full border border-neutral-200 rounded-xl text-[13.5px] font-medium text-slate-700 bg-white focus:outline-none focus:border-neutral-800 focus:ring-1 focus:ring-neutral-800 transition-all shadow-sm"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Working Hours End</label>
                    <div className="relative flex items-center">
                      <span className="absolute left-3.5 text-gray-400">
                        <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </span>
                      <input
                        type="time"
                        value={configForm.working_hours_end}
                        onChange={(e) => updateConfig('working_hours_end', e.target.value)}
                        className="pl-11 pr-4 py-2.5 w-full border border-neutral-200 rounded-xl text-[13.5px] font-medium text-slate-700 bg-white focus:outline-none focus:border-neutral-800 focus:ring-1 focus:ring-neutral-800 transition-all shadow-sm"
                      />
                    </div>
                  </div>

                  {configForm.auto_close ? (
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Auto-Close Time</label>
                      <div className="relative flex items-center">
                        <span className="absolute left-3.5 text-gray-400">
                          <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </span>
                        <input
                          type="time"
                          value={configForm.auto_close_time}
                          onChange={(e) => updateConfig('auto_close_time', e.target.value)}
                          className="pl-11 pr-4 py-2.5 w-full border border-neutral-200 rounded-xl text-[13.5px] font-medium text-slate-700 bg-white focus:outline-none focus:border-neutral-800 focus:ring-1 focus:ring-neutral-800 transition-all shadow-sm"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="hidden md:block" />
                  )}

                  {configForm.sync_mode === 'Automatic' ? (
                    <>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[12.5px] font-semibold text-gray-600">Sync Time (Morning)</label>
                        <div className="relative flex items-center">
                          <span className="absolute left-3.5 text-gray-400">
                            <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </span>
                          <input
                            type="time"
                            value={configForm.sync_time_morning}
                            onChange={(e) => updateConfig('sync_time_morning', e.target.value)}
                            className="pl-11 pr-4 py-2.5 w-full border border-neutral-200 rounded-xl text-[14px] font-medium text-gray-700 bg-white focus:outline-none focus:border-neutral-800 focus:ring-1 focus:ring-neutral-800 transition-all shadow-sm"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label className="text-[12.5px] font-semibold text-gray-600">Sync Time (Evening)</label>
                        <div className="relative flex items-center">
                          <span className="absolute left-3.5 text-gray-400">
                            <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </span>
                          <input
                            type="time"
                            value={configForm.sync_time_evening}
                            onChange={(e) => updateConfig('sync_time_evening', e.target.value)}
                            className="pl-11 pr-4 py-2.5 w-full border border-neutral-200 rounded-xl text-[14px] font-medium text-gray-700 bg-white focus:outline-none focus:border-neutral-800 focus:ring-1 focus:ring-neutral-800 transition-all shadow-sm"
                          />
                        </div>
                      </div>
                    </>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="mt-8 flex justify-end border-t border-neutral-100 pt-5">
              <button
                onClick={() => void saveConfig()}
                disabled={!selectedCenterId || savingConfig}
                className="px-7 py-2.5 bg-slate-900 text-white rounded-lg text-[13px] font-semibold hover:bg-slate-800 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {savingConfig ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        )}

        {/* Admin PC Set-up */}
        {activeSection === 'admin_pc' && (
          <div className="p-6">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h3 className="text-[15px] font-semibold text-slate-800">Admin PC Set-up</h3>
                <p className="text-[12.5px] text-slate-500 mt-0.5">
                  Configure folder paths for administrative computer terminals
                </p>
              </div>
            </div>

            {adminPcConfigs.length === 0 ? (
              <div className="border border-dashed border-neutral-200 rounded-xl p-8 text-center bg-neutral-50/50">
                <svg className="w-10 h-10 text-neutral-300 mx-auto mb-2.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25m18 0A2.25 2.25 0 0018.75 3H5.25A2.25 2.25 0 003 5.25m18 0V12a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 12V5.25" />
                </svg>
                <p className="text-[13px] font-medium text-gray-500">No admin PCs found</p>
                <p className="text-[11.5px] text-gray-400 mt-0.5">Add them in the Admin PC master configuration first.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {adminPcConfigs.map((cfg) => (
                  <div key={cfg.id} className="flex flex-col border border-neutral-200 rounded-xl bg-white shadow-sm hover:shadow-md hover:border-neutral-300 transition-all p-5">
                    {/* Card Header: Terminal Icon & PC Name */}
                    <div className="flex items-center justify-between pb-3 border-b border-neutral-100 mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-neutral-50 flex items-center justify-center border border-neutral-200 text-[#1a1a1a]">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25m18 0A2.25 2.25 0 0018.75 3H5.25A2.25 2.25 0 003 5.25m18 0V12a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 12V5.25" />
                          </svg>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-[14px] font-semibold text-slate-800">{cfg.name}</span>
                          <span className="text-xs text-slate-400 font-medium">Terminal Folder Paths</span>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-neutral-50 text-neutral-600 border border-neutral-200">
                        Active
                      </span>
                    </div>

                    {/* Paths Configuration */}
                    <div className="flex flex-col gap-4 flex-1">
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">IN-FILE Path</label>
                        <div className="relative flex items-center">
                          <span className="absolute left-3.5 text-gray-400">
                            <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15a2.25 2.25 0 012.25 2.25v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
                            </svg>
                          </span>
                          <input
                            type="text"
                            value={cfg.in_file_path}
                            onChange={(e) => updatePcConfig(cfg.id, 'in_file_path', e.target.value)}
                            placeholder="//192.168.10.10/Admin1/Line1/Infolder"
                            className="pl-11 pr-4 py-2.5 w-full border border-neutral-200 rounded-xl text-[13.5px] font-normal text-slate-700 focus:outline-none focus:border-neutral-800 focus:ring-1 focus:ring-neutral-800 transition-all shadow-sm"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">OUT-FILE Path</label>
                        <div className="relative flex items-center">
                          <span className="absolute left-3.5 text-gray-400">
                            <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15a2.25 2.25 0 012.25 2.25v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
                            </svg>
                          </span>
                          <input
                            type="text"
                            value={cfg.out_file_path}
                            onChange={(e) => updatePcConfig(cfg.id, 'out_file_path', e.target.value)}
                            placeholder="//192.168.10.10/Admin1/Line1/Outfolder"
                            className="pl-11 pr-4 py-2.5 w-full border border-neutral-200 rounded-xl text-[13.5px] font-normal text-slate-700 focus:outline-none focus:border-neutral-800 focus:ring-1 focus:ring-neutral-800 transition-all shadow-sm"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="mt-5 pt-4 border-t border-neutral-100 flex justify-end">
                      <button
                        onClick={() => void savePcConfig(cfg.id)}
                        disabled={savingPcId === cfg.id}
                        className="px-6 py-2 bg-slate-900 text-white rounded-lg text-[13px] font-semibold hover:bg-slate-800 transition-all shadow-sm disabled:opacity-60 cursor-pointer"
                      >
                        {savingPcId === cfg.id ? 'Saving…' : 'Save PC Config'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Line Details */}
        {activeSection === 'lines' && (
          <div className="p-6">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h3 className="text-[15px] font-semibold text-slate-800">Line Details</h3>
                <p className="text-[12.5px] text-slate-500 mt-0.5">
                  Configure IN/OUT folder paths for each inspection line
                </p>
              </div>
            </div>

            {lineConfigs.length === 0 ? (
              <div className="border border-dashed border-neutral-200 rounded-xl p-8 text-center bg-neutral-50/50">
                <p className="text-[13px] font-medium text-gray-500">
                  {selectedCenterId ? 'No lines found for this centre' : 'Select a centre first'}
                </p>
                <p className="text-[11.5px] text-gray-400 mt-0.5">Add lines in the Line master configuration first.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {lineConfigs.map((line) => (
                  <div key={line.id} className="flex flex-col md:flex-row md:items-end gap-4 p-4 border border-neutral-200 bg-neutral-50/50 rounded-xl hover:border-neutral-300 transition-all">
                    <div className="flex flex-col gap-1 md:w-44 shrink-0">
                      <span className="text-[14px] font-semibold text-slate-800">{line.name}</span>
                      <span className="text-xs text-slate-400">{line.code}</span>
                    </div>
                    <div className="flex-[1.5] flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">IN-FILE Path</label>
                      <input
                        type="text"
                        value={line.in_file_path}
                        onChange={(e) => updateLineConfig(line.id, 'in_file_path', e.target.value)}
                        placeholder="//192.168.10.10/Admin1/Line1/Infolder"
                        className="px-3.5 py-2.5 w-full border border-neutral-200 rounded-xl text-[13.5px] font-normal text-slate-700 bg-white focus:outline-none focus:border-neutral-800 focus:ring-1 focus:ring-neutral-800 transition-all shadow-sm"
                      />
                    </div>
                    <div className="flex-[1.5] flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">OUT-FILE Path</label>
                      <input
                        type="text"
                        value={line.out_file_path}
                        onChange={(e) => updateLineConfig(line.id, 'out_file_path', e.target.value)}
                        placeholder="//192.168.10.10/Admin1/Line1/Outfolder"
                        className="px-3.5 py-2.5 w-full border border-neutral-200 rounded-xl text-[13.5px] font-normal text-slate-700 bg-white focus:outline-none focus:border-neutral-800 focus:ring-1 focus:ring-neutral-800 transition-all shadow-sm"
                      />
                    </div>
                    <button
                      onClick={() => void saveLineConfig(line.id)}
                      disabled={savingLineId === line.id}
                      className="px-6 py-2.5 bg-slate-900 text-white rounded-lg text-[13px] font-semibold hover:bg-slate-800 transition-all shadow-sm disabled:opacity-60 cursor-pointer shrink-0"
                    >
                      {savingLineId === line.id ? 'Saving…' : 'Save'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Camera Details */}
        {activeSection === 'cameras' && (
          <div className="p-6">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h3 className="text-[15px] font-semibold text-slate-800">Camera Details</h3>
                <p className="text-[12.5px] text-slate-500 mt-0.5">
                  Configure the IN folder (FTP directory) for each camera / ANPR feed
                </p>
              </div>
            </div>

            {cameraConfigs.length === 0 ? (
              <div className="border border-dashed border-neutral-200 rounded-xl p-8 text-center bg-neutral-50/50">
                <p className="text-[13px] font-medium text-gray-500">
                  {selectedCenterId ? 'No cameras found for this centre' : 'Select a centre first'}
                </p>
                <p className="text-[11.5px] text-gray-400 mt-0.5">Add cameras in the Camera / ANPR master configuration first.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {cameraConfigs.map((cam) => (
                  <div key={cam.id} className="flex flex-col md:flex-row md:items-end gap-4 p-4 border border-neutral-200 bg-neutral-50/50 rounded-xl hover:border-neutral-300 transition-all">
                    <div className="flex flex-col gap-1 md:w-44 shrink-0">
                      <span className="text-[14px] font-semibold text-slate-800">{cam.name}</span>
                      <span className="text-xs text-slate-400">{cam.code}</span>
                    </div>
                    <div className="flex-1 flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">IN-FILE Path (FTP directory)</label>
                      <input
                        type="text"
                        value={cam.ftp_directory}
                        onChange={(e) => updateCameraConfig(cam.id, e.target.value)}
                        placeholder="//192.168.10.10/Admin1/Line1/Infolder"
                        className="px-3.5 py-2.5 w-full border border-neutral-200 rounded-xl text-[13.5px] font-normal text-slate-700 bg-white focus:outline-none focus:border-neutral-800 focus:ring-1 focus:ring-neutral-800 transition-all shadow-sm"
                      />
                    </div>
                    <button
                      onClick={() => void saveCameraConfig(cam.id)}
                      disabled={savingCameraId === cam.id}
                      className="px-6 py-2.5 bg-slate-900 text-white rounded-lg text-[13px] font-semibold hover:bg-slate-800 transition-all shadow-sm disabled:opacity-60 cursor-pointer shrink-0"
                    >
                      {savingCameraId === cam.id ? 'Saving…' : 'Save'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Sync Log */}
        {activeSection === 'sync_log' && canUseSync && (
          <div className="p-6">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h3 className="text-[15px] font-semibold text-slate-800">Sync Log</h3>
                <p className="text-[12.5px] text-slate-500 mt-0.5">
                  Trigger a sync run and review recent activity
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start w-full">
              <div className="flex flex-col gap-4">
                {syncing ? (
                  <SyncProgressPanel activity={activity} />
                ) : (
                  <div className="border border-neutral-200 rounded-xl bg-white p-8 text-center text-[13px] text-slate-400">
                    Click "Sync Now" to start a sync run — live progress will appear here.
                  </div>
                )}
              </div>

              <SyncLogCard
                runs={syncRuns}
                syncing={syncing}
                disabled={!selectedCenterId}
                onSyncNow={() => void triggerSync()}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const ConfigurationPage: React.FC = () => {
  return (
    <div className="w-full flex flex-col pt-3 pb-8 h-full">
      {/* <div className="mb-4">
        <h1 className="text-[26px] font-bold text-[#1e293b] leading-tight mb-1">Centre Setup</h1>
        <p className="text-[14px] text-[#64748b] font-normal">
          System-wide settings and module configuration
        </p>
      </div> */}
      <div className="flex-1 overflow-auto">
        <CentreSetupForm />
      </div>
    </div>
  );
};

export default ConfigurationPage;
