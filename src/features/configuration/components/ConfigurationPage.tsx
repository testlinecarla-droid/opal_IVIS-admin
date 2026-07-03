'use client';

import { toast } from 'sonner';
import React, { useState, useEffect } from 'react';

import { getApiErrorMessage } from '@/lib/apiResponse';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';

import { useAuth } from '@/features/auth/components/AuthProvider';
import { masterService } from '@/features/masters/api/masters.api';
import { configurationService } from '@/features/configuration/api/configuration.api';
import { emptyConfigurationForm, type ConfigurationFormState } from '@/features/configuration/types';

const CentreSetupForm: React.FC = () => {
  const [adminPcConfigs, setAdminPcConfigs] = useState<
    { id: string; name: string; in_file_path: string; out_file_path: string }[]
  >([]);
  const [savingPcId, setSavingPcId] = useState<string | null>(null);
  const [lineRows, setLineRows] = useState([1]);
  const [cameraRows, setCameraRows] = useState([1]);
  const [centreOptions, setCentreOptions] = useState<{ id: string; name: string; code: string }[]>([]);
  const [lineOptions, setLineOptions] = useState<{ id: string; name: string }[]>([]);
  const [selectedCenterId, setSelectedCenterId] = useState('');
  const [lineSelections, setLineSelections] = useState<Record<number, string>>({});

  // Per-centre configuration (sync mode, redo test, auto-close, payment, hours).
  const [configForm, setConfigForm] = useState<ConfigurationFormState>(emptyConfigurationForm);
  const [savingConfig, setSavingConfig] = useState(false);

  // Left sub-nav: which section is shown on the right.
  type ConfigSection = 'centre' | 'admin_pc' | 'lines' | 'cameras';
  const [activeSection, setActiveSection] = useState<ConfigSection>('centre');
  const SECTIONS: { key: ConfigSection; label: string }[] = [
    { key: 'centre', label: 'Centre Setup' },
    { key: 'admin_pc', label: 'Admin PC' },
    { key: 'lines', label: 'Line Details' },
    { key: 'cameras', label: 'Camera Details' },
  ];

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

  useEffect(() => {
    const fetchLines = async () => {
      if (!selectedCenterId) {
        setLineOptions([]);
        setLineSelections({});
        return;
      }

      try {
        const response = await masterService.lines.getAll({
          nonPaginated: true,
          centre_id: selectedCenterId,
        });
        setLineOptions(
          response.data
            .filter((l) => l.status === 'Active')
            .map((l) => ({ id: l.id, name: l.name })),
        );
        setLineSelections({});
      } catch (err) {
        console.error('Failed to load lines:', err);
        setLineOptions([]);
      }
    };

    void fetchLines();
  }, [selectedCenterId]);

  const selectedCenter = centreOptions.find((c) => c.id === selectedCenterId);

  const centerSelectOptions = centreOptions.map((centre) => ({
    label: centre.name,
    value: centre.id,
  }));

  const lineSelectOptions = lineOptions.map((line) => ({
    label: line.name,
    value: line.id,
  }));

  return (
    <div className="w-full border border-neutral-200 rounded-xl bg-white shadow-sm flex flex-col min-h-140">
      {/* Top bar: section tabs (left) + global centre filter (right — applies to all tabs) */}
      <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-neutral-100">
        <div className="flex items-center gap-1 flex-wrap">
          {SECTIONS.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setActiveSection(s.key)}
              className={`px-4 py-2 rounded-lg text-[13.5px] font-medium transition-colors cursor-pointer ${activeSection === s.key
                  ? 'bg-neutral-100 text-[#111827]'
                  : 'text-slate-600 hover:bg-neutral-50'
                }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        {isSuperAdmin ? (
          <div className="w-64 shrink-0">
            <CustomSelect
              label="Select Center"
              value={selectedCenterId}
              onChange={setSelectedCenterId}
              options={centerSelectOptions}
            />
          </div>
        ) : (
          selectedCenter?.name && (
            <span className="shrink-0 text-[13px] font-medium text-slate-600 bg-neutral-50 border border-neutral-200 rounded-lg px-3.5 py-2">
              {selectedCenter.name}
            </span>
          )
        )}
      </div>

      {/* Section content */}
      <div className="flex-1 min-w-0">
        {activeSection === 'centre' && (
          <div className="p-6">
            <div className="mb-6">
              <h3 className="text-[16px] font-semibold text-gray-800">Centre Setup</h3>
              <p className="text-[13px] text-gray-400 mt-0.5">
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
                    <span className="text-[11.5px] font-semibold uppercase tracking-wider text-gray-400 block mb-0.5">Active Station / Center</span>
                    <h4 className="text-[16px] font-bold text-gray-800">
                      {selectedCenter?.name || (isSuperAdmin ? 'Select a center from the filter' : 'Your centre')}
                    </h4>
                  </div>
                </div>
                <div className="flex gap-8 items-center border-t md:border-t-0 md:border-l border-neutral-200 pt-4 md:pt-0 md:pl-8">
                  <div className="flex flex-col items-center">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-1">Center Code</span>
                    <span className="text-[14px] font-bold text-gray-700 bg-neutral-100 border border-neutral-200 px-3 py-1 rounded-lg text-center min-w-20">
                      {selectedCenter?.code || '—'}
                    </span>
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-1">Status</span>
                    <span className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-emerald-600">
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
                      <span className="text-[14.5px] font-bold text-gray-800">Redo Test</span>
                      <span className="text-[12px] text-gray-400 leading-normal">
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
                      <span className="text-[14.5px] font-bold text-gray-800">Payment Mandatory</span>
                      <span className="text-[12px] text-gray-400 leading-normal">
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
                      <span className="text-[14.5px] font-bold text-gray-800">Auto Close</span>
                      <span className="text-[12px] text-gray-400 leading-normal">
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
                  <h4 className="text-[15px] font-bold text-gray-800">Operational Timing</h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[12.5px] font-semibold text-gray-600">Working Hours Start</label>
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
                        className="pl-11 pr-4 py-2.5 w-full border border-neutral-200 rounded-xl text-[14px] font-medium text-gray-700 bg-white focus:outline-none focus:border-neutral-800 focus:ring-1 focus:ring-neutral-800 transition-all shadow-sm"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[12.5px] font-semibold text-gray-600">Working Hours End</label>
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
                        className="pl-11 pr-4 py-2.5 w-full border border-neutral-200 rounded-xl text-[14px] font-medium text-gray-700 bg-white focus:outline-none focus:border-neutral-800 focus:ring-1 focus:ring-neutral-800 transition-all shadow-sm"
                      />
                    </div>
                  </div>

                  {configForm.auto_close ? (
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[12.5px] font-semibold text-gray-600">Auto-Close Time</label>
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
                          className="pl-11 pr-4 py-2.5 w-full border border-neutral-200 rounded-xl text-[14px] font-medium text-gray-700 bg-white focus:outline-none focus:border-neutral-800 focus:ring-1 focus:ring-neutral-800 transition-all shadow-sm"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="hidden md:block" />
                  )}
                </div>
              </div>
            </div>

            <div className="mt-8 flex justify-end border-t border-neutral-100 pt-5">
              <button
                onClick={() => void saveConfig()}
                disabled={!selectedCenterId || savingConfig}
                className="px-7 py-2.5 bg-[#1a1a1a] text-white rounded-lg text-[13px] font-medium hover:bg-black transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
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
                <h3 className="text-[16px] font-semibold text-gray-800">Admin PC Set-up</h3>
                <p className="text-[13px] text-gray-400 mt-0.5">
                  Configure folder paths for administrative computer terminals
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-4">
              {adminPcConfigs.length === 0 && (
                <p className="text-[13px] text-gray-400">No admin PCs found. Add them in the Admin PC master.</p>
              )}
              {adminPcConfigs.map((cfg) => (
                <div key={cfg.id} className="flex gap-4 items-end">
                  <div className="flex-1 flex flex-col gap-2">
                    <label className="text-[12.5px] font-medium text-gray-600">Select Admin PC</label>
                    <input
                      type="text"
                      readOnly
                      value={cfg.name}
                      className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-lg text-[14px] bg-neutral-50"
                    />
                  </div>
                  <div className="flex-[1.5] flex flex-col gap-2">
                    <label className="text-[12.5px] font-medium text-gray-600">IN-FILE Path</label>
                    <input
                      type="text"
                      value={cfg.in_file_path}
                      onChange={(e) => updatePcConfig(cfg.id, 'in_file_path', e.target.value)}
                      placeholder="//192.168.10.10/Admin1/Line1/Infolder"
                      className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-lg text-[14px]"
                    />
                  </div>
                  <div className="flex-[1.5] flex flex-col gap-2">
                    <label className="text-[12.5px] font-medium text-gray-600">OUT-FILE Path</label>
                    <input
                      type="text"
                      value={cfg.out_file_path}
                      onChange={(e) => updatePcConfig(cfg.id, 'out_file_path', e.target.value)}
                      placeholder="//192.168.10.10/Admin1/Line1/Outfolder"
                      className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-lg text-[14px]"
                    />
                  </div>
                  <div className="flex pb-1.5">
                    <button
                      onClick={() => void savePcConfig(cfg.id)}
                      disabled={savingPcId === cfg.id}
                      className="px-5 py-2.5 bg-[#1a1a1a] text-white rounded-lg text-[13px] font-medium hover:bg-black transition-colors shadow-sm disabled:opacity-60"
                    >
                      {savingPcId === cfg.id ? 'Saving…' : 'Save'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Line Details */}
        {activeSection === 'lines' && (
          <div className="p-6">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h3 className="text-[16px] font-semibold text-gray-800">Line Details</h3>
                <p className="text-[13px] text-gray-400 mt-0.5">
                  Configure folder paths for inspection lines
                </p>
              </div>
              <button
                onClick={() => setLineRows([...lineRows, lineRows.length + 1])}
                className="px-7 py-2 bg-[#1a1a1a] text-white rounded-lg text-[13.5px] font-medium hover:bg-black transition-colors shadow-sm"
              >
                Add
              </button>
            </div>
            <div className="flex flex-col gap-4">
              {lineRows.map((rowId) => (
                <div key={rowId} className="flex gap-4 items-end">
                  <div className="flex-1 flex flex-col gap-2">
                    <label className="text-[12.5px] font-medium text-gray-600">Select Line</label>
                    <CustomSelect
                      label={selectedCenterId ? 'Select Line' : 'Select centre first'}
                      value={lineSelections[rowId] ?? ''}
                      disabled={!selectedCenterId}
                      onChange={(val) => setLineSelections((prev) => ({ ...prev, [rowId]: val }))}
                      options={lineSelectOptions}
                    />
                  </div>
                  <div className="flex-[1.5] flex flex-col gap-2">
                    <label className="text-[12.5px] font-medium text-gray-600">IN-FILE Path</label>
                    <input
                      type="text"
                      defaultValue="//192.168.10.10/Admin1/Line1/Infolder"
                      className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-lg text-[14px]"
                    />
                  </div>
                  <div className="flex-[1.5] flex flex-col gap-2">
                    <label className="text-[12.5px] font-medium text-gray-600">OUT-FILE Path</label>
                    <input
                      type="text"
                      defaultValue="//192.168.10.10/Admin1/Line1/Infolder"
                      className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-lg text-[14px]"
                    />
                  </div>
                  <div className="flex pb-1.5">
                    <button
                      onClick={() => setLineRows(lineRows.filter((id) => id !== rowId))}
                      disabled={lineRows.length === 1}
                      className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-gray-400"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                        />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Camera Details */}
        {activeSection === 'cameras' && (
          <div className="p-6">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h3 className="text-[16px] font-semibold text-gray-800">Camera Details</h3>
                <p className="text-[13px] text-gray-400 mt-0.5">
                  Configure folder paths for camera and ANPR feeds
                </p>
              </div>
              <button
                onClick={() => setCameraRows([...cameraRows, cameraRows.length + 1])}
                className="px-7 py-2 bg-[#1a1a1a] text-white rounded-lg text-[13.5px] font-medium hover:bg-black transition-colors shadow-sm"
              >
                Add
              </button>
            </div>
            <div className="flex flex-col gap-4">
              {cameraRows.map((rowId) => (
                <div key={rowId} className="flex gap-4 items-end">
                  <div className="flex-1 flex flex-col gap-2">
                    <label className="text-[12.5px] font-medium text-gray-600">Select Camera</label>
                    <input
                      type="text"
                      defaultValue="ADMIN-PC-01"
                      className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-lg text-[14px]"
                    />
                  </div>
                  <div className="flex-[1.5] flex flex-col gap-2">
                    <label className="text-[12.5px] font-medium text-gray-600">IN-FILE Path</label>
                    <input
                      type="text"
                      defaultValue="//192.168.10.10/Admin1/Line1/Infolder"
                      className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-lg text-[14px]"
                    />
                  </div>
                  <div className="flex-[1.5] flex flex-col gap-2">
                    <label className="text-[12.5px] font-medium text-gray-600">OUT-FILE Path</label>
                    <input
                      type="text"
                      defaultValue="//192.168.10.10/Admin1/Line1/Infolder"
                      className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-lg text-[14px]"
                    />
                  </div>
                  <div className="flex pb-1.5">
                    <button
                      onClick={() => setCameraRows(cameraRows.filter((id) => id !== rowId))}
                      disabled={cameraRows.length === 1}
                      className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-gray-400"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                        />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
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
