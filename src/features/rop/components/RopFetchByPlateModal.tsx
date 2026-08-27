import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Search, X } from 'lucide-react';

import { getApiErrorMessage } from '@/lib/apiResponse';
import { ropVerificationService } from '../api/rop.api';
import type { ApiRopVerification } from '@/types/rop-verification.interface';

const fieldClass =
  'w-full rounded-[10px] border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-800 outline-none focus:border-neutral-400';
const labelClass = 'mb-1.5 block text-[13px] font-semibold text-neutral-600';

type Props = {
  open: boolean;
  onClose: () => void;
  /** Fired once a lookup lands, so the list behind the modal can refresh. */
  onFetched: (row: ApiRopVerification) => void;
};

const dash = (value: unknown): string => {
  const text = value === null || value === undefined ? '' : String(value).trim();
  return text.length > 0 ? text : '—';
};

/**
 * Ask ROP for a plate the automatic path could not answer.
 *
 * The camera path leaves a verification at Pending when ROP had no record at
 * capture time, and nothing retries those. This is the operator's way back in:
 * type the plate, ask again now, and read what came back before it reaches the
 * customer and the job card.
 *
 * A plate already fetched today is refused by the server rather than looked up
 * twice — the answer is on file, and ROP does not change intraday.
 */
export const RopFetchByPlateModal: React.FC<Props> = ({ open, onClose, onFetched }) => {
  const [plate, setPlate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ApiRopVerification | null>(null);

  // Every open starts clean, or the previous lookup's answer greets the next one.
  useEffect(() => {
    if (!open) return;
    setPlate('');
    setError(null);
    setResult(null);
    setLoading(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, loading, onClose]);

  if (!open) return null;

  const trimmed = plate.trim();

  const handleFetch = async () => {
    if (!trimmed || loading) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const row = await ropVerificationService.fetchByPlate(trimmed);
      setResult(row);
      toast.success('ROP details fetched for ' + (row.reg_no ?? trimmed) + '.');
      onFetched(row);
    } catch (err) {
      // The server distinguishes "already fetched today" from "no record at
      // ROP"; both are answers the operator needs to read, not generic errors.
      setError(getApiErrorMessage(err, 'ROP lookup failed. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const details: [string, string][] = result
    ? [
        ['Plate Number', dash(result.reg_no)],
        ['Owner Name', dash(result.owner_name)],
        ['Owner Phone', dash(result.owner_phone)],
        ['Mulkiya Id', dash(result.mulkiya_id)],
        ['Chassis No / VIN No', dash(result.chassis_no)],
        [
          'Make / Model',
          dash([result.vehicle_make, result.vehicle_model].filter(Boolean).join(' ')),
        ],
        ['Vehicle Type', dash(result.vehicle_type)],
        ['Vehicle Colour', dash(result.vehicle_color)],
        ['Insurance', dash(result.insurance)],
        ['Reg Expiry', dash(result.reg_expiry ? String(result.reg_expiry).slice(0, 10) : '')],
      ]
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]">
      <div className="max-h-[92vh] w-[min(34rem,96vw)] overflow-y-auto rounded-xl border border-neutral-200 bg-white p-6 shadow-[4px_4px_0px_0px_#D6D6D6]">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="text-left">
            <h3 className="text-[18px] font-bold text-slate-900">Fetch ROP Details</h3>
            <p className="mt-1 text-[12.5px] text-slate-500">
              Ask ROP for a plate again. Details already fetched today cannot be requested twice.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="shrink-0 cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-neutral-100 hover:text-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
            title="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="text-left">
          <label className={labelClass}>Plate Number</label>
          <div className="flex items-center gap-2">
            <input
              autoFocus
              className={fieldClass}
              value={plate}
              disabled={loading || result !== null}
              onChange={(e) => setPlate(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleFetch();
                }
              }}
              placeholder="e.g. 23547DD"
              maxLength={32}
            />
            <button
              type="button"
              onClick={() => void handleFetch()}
              disabled={!trimmed || loading || result !== null}
              className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-lg bg-[#1f2937] px-4 py-2 text-[13.5px] font-semibold text-white shadow-sm transition-all hover:bg-[#111827] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              {loading ? 'Fetching…' : 'Fetch'}
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-left text-[12.5px] text-amber-800">
            {error}
          </div>
        )}

        {result && (
          <div className="mt-5 text-left">
            <div className="mb-3 flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[12px] font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Fetched
              </span>
              <span className="text-[12.5px] text-slate-500">
                Saved against this plate — no further request needed.
              </span>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border border-neutral-200 bg-neutral-50/60 p-4">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[11.5px] font-semibold text-slate-500">{label}</dt>
                  <dd className="mt-0.5 text-[13px] font-semibold break-words text-slate-900">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2.5">
          {result ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setError(null);
                  setPlate('');
                }}
                className="cursor-pointer rounded-lg border border-neutral-300 px-5 py-2 text-[13.5px] font-semibold text-slate-600 transition-all hover:bg-neutral-50"
              >
                Look up another
              </button>
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-lg bg-[#1f2937] px-6 py-2 text-[13.5px] font-semibold text-white shadow-sm transition-all hover:bg-[#111827]"
              >
                Done
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="cursor-pointer rounded-lg border border-red-500 px-6 py-2 text-[13.5px] font-semibold text-red-500 transition-all hover:bg-red-50 disabled:opacity-60"
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default RopFetchByPlateModal;
