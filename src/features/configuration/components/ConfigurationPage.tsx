'use client';

import { toast } from 'sonner';
import React, { useState, useEffect } from 'react';

import { getApiErrorMessage } from '@/lib/apiResponse';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { TimePicker12h } from '@/components/ui/TimePicker12h';

import { useAuth } from '@/features/auth/components/AuthProvider';
import { masterService } from '@/features/masters/api/masters.api';
import { configurationService } from '@/features/configuration/api/configuration.api';
import { emptyConfigurationForm, type ConfigurationFormState } from '@/features/configuration/types';
import {
  AuditLogToolbarButton,
  EntityAuditLogView,
  useEntityAuditLogToggle,
} from '@/features/audit-logs/hooks/useEntityAuditLogToggle';

const ConfigurationPage: React.FC = () => {
  const { showLogs, openLogs, closeLogs } = useEntityAuditLogToggle();
  const [adminPcConfigs, setAdminPcConfigs] = useState<
    { id: string; name: string; in_file_path: string; out_file_path: string }[]
  >([]);
  // Last-saved snapshot per PC, keyed by id — used to show the row's Save
  // button only once its paths actually differ from what's persisted.
  const [savedPcPaths, setSavedPcPaths] = useState<
    Record<string, { in_file_path: string; out_file_path: string }>
  >({});
  const [savingPcId, setSavingPcId] = useState<string | null>(null);
  const [centreOptions, setCentreOptions] = useState<{ id: string; name: string; code: string }[]>([]);
  const [selectedCenterId, setSelectedCenterId] = useState('');

  // Per-centre configuration (sync mode + schedule, auto-close + time).
  const [configForm, setConfigForm] = useState<ConfigurationFormState>(emptyConfigurationForm);
  const [savingConfig, setSavingConfig] = useState(false);

  // Super admins (org/system level) can pick any centre; a centre-scoped user
  // is locked to their own assigned centre.
  const { user } = useAuth();
  const scopedCentreId = user?.center_id ?? '';
  const isSuperAdmin = user?.access_scope === 'global';

  // Default to the user's own assigned centre on load — for centre-scoped users
  // AND super admins who have a centre. Super admins can still switch via the
  // filter (this only sets the initial value, never overrides a manual pick).
  useEffect(() => {
    if (scopedCentreId) {
      setSelectedCenterId((prev) => prev || scopedCentreId);
    }
  }, [scopedCentreId]);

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

  // Saves the given form snapshot (defaults to the current configForm) —
  // accepts an explicit snapshot so a toggle's onChange can persist its new
  // value immediately without waiting on the next render's stale closure.
  const saveConfig = async (
    overrides?: Partial<ConfigurationFormState>,
    options?: { silent?: boolean; successMessage?: string },
  ) => {
    if (!selectedCenterId) {
      toast.error('Select a centre first');
      return;
    }
    const next = { ...configForm, ...overrides };
    setSavingConfig(true);
    try {
      await configurationService.upsert({
        centre_id: selectedCenterId,
        sync_mode: next.sync_mode,
        sync_time_morning: next.sync_time_morning.trim() || undefined,
        sync_time_evening: next.sync_time_evening.trim() || undefined,
        redo_test_enabled: next.redo_test_enabled,
        auto_close: next.auto_close,
        auto_close_time: next.auto_close_time.trim() || undefined,
        payment_mandatory: next.payment_mandatory,
        working_hours_start: next.working_hours_start.trim() || undefined,
        working_hours_end: next.working_hours_end.trim() || undefined,
      });
      if (!options?.silent) toast.success(options?.successMessage ?? 'Configuration saved');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save configuration'));
    } finally {
      setSavingConfig(false);
    }
  };

  // Toggle/time-picker changes save themselves immediately — no separate
  // page-level Save button for these fields.
  const updateConfigAndSave = <K extends keyof ConfigurationFormState>(
    key: K,
    value: ConfigurationFormState[K],
    successMessage?: string,
  ) => {
    setConfigForm((prev) => ({ ...prev, [key]: value }));
    void saveConfig({ [key]: value } as Partial<ConfigurationFormState>, { successMessage });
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

  // Load Admin PCs for the IN/OUT folder-path configuration.
  useEffect(() => {
    const fetchPcs = async () => {
      try {
        const res = await masterService.pcs.getAll({ limit: 1000 });
        const configs = res.data.map((p) => ({
          id: p.id,
          name: p.name,
          in_file_path: p.in_file_path ?? '',
          out_file_path: p.out_file_path ?? '',
        }));
        setAdminPcConfigs(configs);
        setSavedPcPaths(
          Object.fromEntries(
            configs.map((c) => [c.id, { in_file_path: c.in_file_path, out_file_path: c.out_file_path }]),
          ),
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
      setSavedPcPaths((prev) => ({
        ...prev,
        [pcId]: { in_file_path: cfg.in_file_path, out_file_path: cfg.out_file_path },
      }));
      toast.success('Admin PC folder paths saved');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save folder paths'));
    } finally {
      setSavingPcId(null);
    }
  };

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

      {/* Centre Setup */}
      <div className="border border-neutral-200 rounded-xl bg-white shadow-sm p-5">
        <h3 className="text-[15px] font-semibold text-slate-800 mb-1">Centre Setup</h3>
        <p className="text-[12.5px] text-slate-500 mb-5">System-wide settings and module configuration</p>

        <div className="flex flex-wrap items-center gap-x-10 gap-y-4">
          <label className="flex items-center gap-3 cursor-pointer select-none">
            <ToggleSwitch
              checked={configForm.sync_mode === 'Automatic'}
              onChange={(checked) =>
                updateConfigAndSave(
                  'sync_mode',
                  checked ? 'Automatic' : 'Manual',
                  checked ? 'Automatic Sync Mode turned on' : 'Automatic Sync Mode turned off',
                )
              }
              disabled={savingConfig}
              hideLabel
              label="Automatic Sync Mode"
            />
            <span className="text-[13.5px] font-semibold text-slate-700">Automatic Sync Mode</span>
          </label>

          {/* Only meaningful while Automatic is on — in Manual mode the centre
              syncs from the Sync Log page's button and no schedule applies.
              Mirrors how Auto-Close reveals its own time below. */}
          {configForm.sync_mode === 'Automatic' && (
            <>
              <div className="flex items-center gap-3">
                <span className="text-[12px] font-semibold uppercase tracking-wider text-slate-400">
                  Sync Time (Morning)
                </span>
                <TimePicker12h
                  value={configForm.sync_time_morning}
                  onChange={(v) =>
                    updateConfigAndSave(
                      'sync_time_morning',
                      v,
                      'Morning sync time updated',
                    )
                  }
                  disabled={savingConfig}
                />
              </div>

              <div className="flex items-center gap-3">
                <span className="text-[12px] font-semibold uppercase tracking-wider text-slate-400">
                  Sync Time (Evening)
                </span>
                <TimePicker12h
                  value={configForm.sync_time_evening}
                  onChange={(v) =>
                    updateConfigAndSave(
                      'sync_time_evening',
                      v,
                      'Evening sync time updated',
                    )
                  }
                  disabled={savingConfig}
                />
              </div>
            </>
          )}

          <label className="flex items-center gap-3 cursor-pointer select-none">
            <ToggleSwitch
              checked={configForm.auto_close}
              onChange={(checked) =>
                updateConfigAndSave(
                  'auto_close',
                  checked,
                  checked ? 'Auto Close turned on' : 'Auto Close turned off',
                )
              }
              disabled={savingConfig}
              hideLabel
              label="Auto Close"
            />
            <span className="text-[13.5px] font-semibold text-slate-700">Auto Close</span>
          </label>

          {configForm.auto_close && (
            <div className="flex items-center gap-3">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-slate-400">Auto-Close Time</span>
              <TimePicker12h
                value={configForm.auto_close_time}
                onChange={(v) => updateConfigAndSave('auto_close_time', v, 'Auto-Close Time updated')}
                disabled={savingConfig}
              />
            </div>
          )}
        </div>
      </div>

      {/* Admin PC Set-up */}
      <div className="border border-neutral-200 rounded-xl bg-white shadow-sm p-5">
        <div className="flex items-center justify-between mb-1">
          <h3 className="text-[15px] font-semibold text-slate-800">Admin PC Set-up</h3>
        </div>
        <p className="text-[12.5px] text-slate-500 mb-5">Folder paths for each administrative computer terminal</p>

        {adminPcConfigs.length === 0 ? (
          <div className="border border-dashed border-neutral-200 rounded-xl p-8 text-center bg-neutral-50/50">
            <p className="text-[13px] font-medium text-gray-500">No admin PCs found</p>
            <p className="text-[11.5px] text-gray-400 mt-0.5">Add them in the Admin PC master configuration first.</p>
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-neutral-100">
            {adminPcConfigs.map((cfg) => {
              const saved = savedPcPaths[cfg.id];
              const isDirty =
                !saved ||
                saved.in_file_path !== cfg.in_file_path ||
                saved.out_file_path !== cfg.out_file_path;
              return (
                <div key={cfg.id} className="flex flex-col md:flex-row md:items-end gap-3 py-4 first:pt-0 last:pb-0">
                  <div className="md:w-36 shrink-0">
                    <label className="text-[10.5px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">Admin PC</label>
                    <span className="text-[13.5px] font-semibold text-slate-800">{cfg.name}</span>
                  </div>
                  <div className="flex-1">
                    <label className="text-[10.5px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">IN-FILE Path</label>
                    <input
                      type="text"
                      value={cfg.in_file_path}
                      onChange={(e) => updatePcConfig(cfg.id, 'in_file_path', e.target.value)}
                      placeholder="//192.168.10.10/Admin1/Line1/Infolder"
                      className="px-3.5 py-2.5 w-full border border-neutral-200 rounded-lg text-[13px] font-normal text-slate-700 focus:outline-none focus:border-neutral-800 focus:ring-1 focus:ring-neutral-800 transition-all"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="text-[10.5px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">OUT-FILE Path</label>
                    <input
                      type="text"
                      value={cfg.out_file_path}
                      onChange={(e) => updatePcConfig(cfg.id, 'out_file_path', e.target.value)}
                      placeholder="//192.168.10.10/Admin1/Line1/Outfolder"
                      className="px-3.5 py-2.5 w-full border border-neutral-200 rounded-lg text-[13px] font-normal text-slate-700 focus:outline-none focus:border-neutral-800 focus:ring-1 focus:ring-neutral-800 transition-all"
                    />
                  </div>
                  {isDirty && (
                    <button
                      onClick={() => void savePcConfig(cfg.id)}
                      disabled={savingPcId === cfg.id}
                      className="px-5 py-2.5 bg-slate-900 text-white rounded-lg text-[12.5px] font-semibold hover:bg-slate-800 transition-all shadow-sm disabled:opacity-60 cursor-pointer shrink-0"
                    >
                      {savingPcId === cfg.id ? 'Saving…' : 'Save'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default ConfigurationPage;
