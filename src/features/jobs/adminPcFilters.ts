import type { ApiAdminPc } from '@/types/admin-pc.interface';
import type { ApiLine } from '@/types/line.interface';

export function isActiveMasterRecord(status?: string): boolean {
  return status?.toLowerCase() === 'active';
}

export function getAdminPcLineIds(pc: ApiAdminPc): string[] {
  const ids = new Set<string>();

  const add = (value: string | number | null | undefined) => {
    if (value === undefined || value === null || value === '') return;
    ids.add(String(value));
  };

  if (Array.isArray(pc.line_id)) {
    pc.line_id.forEach((id) => add(id));
  } else {
    add(pc.line_id);
  }

  pc.line_ids?.forEach((id) => add(id));
  add(pc.line?.id);
  add(pc.line?.line_id);

  pc.lines?.forEach((line) => {
    add(line.id);
    add(line.line_id);
  });

  return [...ids];
}

export function getLineMatchKeys(line: ApiLine): string[] {
  return [String(line.id), String(line.line_id), line.code].filter(Boolean);
}

function getAdminPcLineNames(pc: ApiAdminPc): string[] {
  const names = new Set<string>();

  if (pc.line?.name) names.add(pc.line.name);
  if (pc.line?.code) names.add(pc.line.code);

  pc.lines?.forEach((line) => {
    if (line.name) names.add(line.name);
    if (line.code) names.add(line.code);
  });

  return [...names];
}

export function adminPcMatchesLine(pc: ApiAdminPc, line: ApiLine): boolean {
  const lineKeys = new Set(getLineMatchKeys(line));
  if (getAdminPcLineIds(pc).some((id) => lineKeys.has(id))) {
    return true;
  }

  const lineNames = new Set([line.name, line.code].filter(Boolean));
  return getAdminPcLineNames(pc).some((name) => lineNames.has(name));
}

export function filterAdminPcsForJobForm(
  adminPcs: ApiAdminPc[],
  options: {
    centreLines: ApiLine[];
    selectedLine?: ApiLine;
  },
): ApiAdminPc[] {
  const active = adminPcs.filter((p) => isActiveMasterRecord(p.status));
  if (!active.length) return [];

  const { centreLines, selectedLine } = options;

  if (selectedLine) {
    const forLine = active.filter((p) => adminPcMatchesLine(p, selectedLine));
    if (forLine.length > 0) return forLine;
  }

  if (centreLines.length > 0) {
    const forCentre = active.filter((p) =>
      centreLines.some((line) => adminPcMatchesLine(p, line)),
    );
    if (forCentre.length > 0) return forCentre;
  }

  return active;
}
