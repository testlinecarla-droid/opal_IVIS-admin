/**
 * Turns the lane's OUT file (parsed INI, stored on `job.test_results`) into
 * the System Test cards. Only data from a received OUT file is shown — there
 * is no placeholder/sample result.
 */

/** Test-station codes used in the IN/OUT files → operator-facing labels. */
const TEST_LABELS: Record<string, { label: string; category: string }> = {
  SSP: { label: 'Side Slip', category: 'Alignment' },
  FWT: { label: 'Axle Weight', category: 'Mechanical' },
  BDE: { label: 'Brake System', category: 'Safety' },
  BRK: { label: 'Brake System', category: 'Safety' },
  AGT: { label: 'Emissions', category: 'Environment' },
  NOC: { label: 'Exhaust Noise', category: 'Environment' },
  HLT: { label: 'Headlights', category: 'Lights' },
  VEH: { label: 'Visual Inspection', category: 'General' },
  SUS: { label: 'Suspension', category: 'Mechanical' },
};

export interface SystemTestResult {
  key: string;
  label: string;
  category: string;
  pass: boolean;
  value: string;
}

const RESULT_KEY = /genResult$|TestResult$/i;

export function getSystemTestResults(testResults: unknown): SystemTestResult[] {
  const flat =
    (testResults as Record<string, Record<string, string>> | null | undefined)
      ?.FlatResults ?? {};

  return Object.entries(flat)
    .filter(([k]) => RESULT_KEY.test(k))
    .map(([key, raw]) => {
      const code = key.slice(0, 3).toUpperCase();
      const known = TEST_LABELS[code];
      const value = String(raw ?? '').trim();
      const pass = value.toLowerCase().includes('pass');
      return {
        key,
        label: known?.label ?? key.replace(/_?(genResult|TestResult)$/i, ''),
        category: known?.category ?? 'Test',
        pass,
        value: pass ? 'Passed' : value.toLowerCase().includes('fail') ? 'Failed' : value || '—',
      };
    });
}

/** Expected file name for a plate, matching the backend convention. */
export function plateFileName(plate: string | undefined, ext: 'data' | 'res'): string | null {
  const normalized = (plate ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return normalized ? `${normalized}.${ext}` : null;
}
