'use client';

import { toast } from 'sonner';
import React, { useState, useEffect } from 'react';

import { getApiErrorMessage } from '@/lib/apiResponse';
import { CustomSelect } from '@/components/ui/CustomSelect';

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
    <div className="flex flex-col gap-5 w-full max-w-5xl">
      {/* Centre Setup Card */}
      <div className="border border-neutral-200 rounded-xl p-6 bg-white shadow-sm">
        <div className="flex justify-between items-start mb-6 gap-4">
          <div>
            <h3 className="text-[16px] font-semibold text-gray-800">Centre Setup</h3>
            <p className="text-[13px] text-gray-400 mt-0.5">
              Configure operational settings, sync mode, and working hours for the selected centre
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {/* Super admin: right-side centre filter to pick any centre. */}
            {isSuperAdmin && (
              <div className="w-56">
                <CustomSelect
                  label="Select Center"
                  value={selectedCenterId}
                  onChange={setSelectedCenterId}
                  options={centerSelectOptions}
                />
              </div>
            )}
            <button
              onClick={() => void saveConfig()}
              disabled={!selectedCenterId || savingConfig}
              className="px-6 py-2.5 bg-[#1a1a1a] text-white rounded-lg text-[13px] font-medium hover:bg-black transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {savingConfig ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="flex gap-6">
            <div className="flex-1 flex flex-col gap-2">
              <label className="text-[13px] font-medium text-gray-700">Center Name</label>
              <input
                type="text"
                readOnly
                value={selectedCenter?.name ?? ''}
                placeholder={isSuperAdmin ? 'Select a center from the filter' : 'Your centre'}
                className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-lg text-[14px] focus:outline-none focus:border-neutral-400 bg-neutral-50"
              />
            </div>
            <div className="flex-1 flex flex-col gap-2">
              <label className="text-[13px] font-medium text-gray-700">Center Code</label>
              <input
                type="text"
                readOnly
                value={selectedCenter?.code ?? ''}
                placeholder="Select a center"
                className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-lg text-[14px] focus:outline-none focus:border-neutral-400 bg-neutral-50"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-x-12 gap-y-4 mt-2 items-center">
            <div className="flex items-center gap-3">
              <span className="text-[14.5px] font-medium text-gray-800">Automatic Sync Mode</span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={configForm.sync_mode === 'Automatic'}
                  onChange={(e) => updateConfig('sync_mode', e.target.checked ? 'Automatic' : 'Manual')}
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#1a1a1a]"></div>
              </label>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[14.5px] font-medium text-gray-800">Redo Test</span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={configForm.redo_test_enabled}
                  onChange={(e) => updateConfig('redo_test_enabled', e.target.checked)}
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#1a1a1a]"></div>
              </label>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[14.5px] font-medium text-gray-800">Payment Mandatory</span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={configForm.payment_mandatory}
                  onChange={(e) => updateConfig('payment_mandatory', e.target.checked)}
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#1a1a1a]"></div>
              </label>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[14.5px] font-medium text-gray-800">Auto Close</span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={configForm.auto_close}
                  onChange={(e) => updateConfig('auto_close', e.target.checked)}
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#1a1a1a]"></div>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 mt-2">
            {configForm.auto_close && (
              <div className="flex flex-col gap-2">
                <label className="text-[12.5px] font-medium text-gray-600">Auto-Close Time</label>
                <input
                  type="time"
                  value={configForm.auto_close_time}
                  onChange={(e) => updateConfig('auto_close_time', e.target.value)}
                  className="px-3.5 py-2.5 border border-neutral-200 rounded-lg text-[14px] focus:outline-none focus:border-neutral-400"
                />
              </div>
            )}
            <div className="flex flex-col gap-2">
              <label className="text-[12.5px] font-medium text-gray-600">Working Hours Start</label>
              <input
                type="time"
                value={configForm.working_hours_start}
                onChange={(e) => updateConfig('working_hours_start', e.target.value)}
                className="px-3.5 py-2.5 border border-neutral-200 rounded-lg text-[14px] focus:outline-none focus:border-neutral-400"
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-[12.5px] font-medium text-gray-600">Working Hours End</label>
              <input
                type="time"
                value={configForm.working_hours_end}
                onChange={(e) => updateConfig('working_hours_end', e.target.value)}
                className="px-3.5 py-2.5 border border-neutral-200 rounded-lg text-[14px] focus:outline-none focus:border-neutral-400"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Cards section */}
      <div className="flex flex-col gap-5">
        {/* Admin PC Set-up */}
        <div className="border border-neutral-200 rounded-xl p-6 bg-white shadow-sm">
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

        {/* Line Details */}
        <div className="border border-neutral-200 rounded-xl p-6 bg-white shadow-sm">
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

        {/* Camera Details */}
        <div className="border border-neutral-200 rounded-xl p-6 bg-white shadow-sm">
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
