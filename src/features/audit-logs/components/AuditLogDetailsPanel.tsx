'use client';

import { useEffect, useMemo, useState } from 'react';
import { formatDateShort } from '@/utils/format';
import type { ApiAuditLog, AuditAction } from '@/types/audit-log.interface';
import { cn } from '@/utils/cn';
import { resolveAssetUrl } from '@/lib/assetUrl';
import { masterService } from '@/features/masters/api/masters.api';
import { StatusBadge } from '@/components/ui/StatusBadge';

const ACTION_STYLES: Record<AuditAction, string> = {
  CREATE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  UPDATE: 'bg-sky-50 text-sky-700 border-sky-200',
  DELETE: 'bg-rose-50 text-rose-700 border-rose-200',
  RESTORE: 'bg-amber-50 text-amber-800 border-amber-200',
  LOGIN: 'bg-violet-50 text-violet-700 border-violet-200',
  LOGOUT: 'bg-slate-100 text-slate-600 border-slate-200',
};

/** Form-aligned fields per entity (same labels as list/create UI). */
const ENTITY_FIELD_CONFIG: Record<
  string,
  Array<{
    key: string;
    label: string;
    kind?: 'status' | 'category' | 'centre' | 'lines' | 'boolean' | 'secret' | 'decimal' | 'image';
    /**
     * For denormalized name fields (role_name, center_name, …): the snapshot
     * ID column that decides whether the value actually changed. Old audit
     * rows lack the name in `before`, which would otherwise flag a false diff.
     */
    idKey?: string;
  }>
> = {
  Vehicle: [
    { key: 'name', label: 'Vehicle Model' },
    { key: 'vin_no', label: 'VIN No/Chasis No' },
    { key: 'vehicle_type', label: 'Vehicle Type' },
    { key: 'charge_category_id', label: 'Vehicle Category', kind: 'category' },
    { key: 'status', label: 'Status', kind: 'status' },
    { key: 'is_deleted', label: 'Deleted', kind: 'boolean' },
  ],
  Line: [
    { key: 'name', label: 'Name' },
    { key: 'code', label: 'Code' },
    { key: 'centre_id', label: 'Center', kind: 'centre' },
    { key: 'description', label: 'Description' },
    { key: 'status', label: 'Status', kind: 'status' },
  ],
  Centre: [
    { key: 'name', label: 'Name' },
    { key: 'code', label: 'Code' },
    { key: 'description', label: 'Description' },
    { key: 'auto_submit', label: 'Auto Submit', kind: 'boolean' },
    { key: 'status', label: 'Status', kind: 'status' },
  ],
  AdminPc: [
    { key: 'name', label: 'Name' },
    { key: 'code', label: 'Code' },
    { key: 'center_id', label: 'Center', kind: 'centre' },
    { key: 'ip_address', label: 'IP Address' },
    { key: 'line_ids', label: 'Line', kind: 'lines' },
    { key: 'status', label: 'Status', kind: 'status' },
  ],
  Camera: [
    { key: 'camera_name', label: 'Name' },
    { key: 'code', label: 'Code' },
    { key: 'line_ids', label: 'Line(s)', kind: 'lines' },
    { key: 'ip_address', label: 'IP Address' },
    { key: 'port', label: 'Port' },
    { key: 'username', label: 'Username' },
    { key: 'password', label: 'Password', kind: 'secret' },
    { key: 'integration_method', label: 'Integration Method' },
    { key: 'ftp_directory', label: 'FTP Directory' },
    { key: 'description', label: 'Description' },
    { key: 'status', label: 'Status', kind: 'status' },
  ],
  Charge: [
    { key: 'centre_id', label: 'Center Name', kind: 'centre' },
    { key: 'vehicle_type', label: 'Vehicle Type' },
    { key: 'charge_category_id', label: 'Category', kind: 'category' },
    { key: 'center_charges', label: 'Center Charges (OMR)', kind: 'decimal' },
    { key: 'rop_charges', label: 'ROP Charges (OMR)', kind: 'decimal' },
    { key: 'vat_percent', label: 'VAT (%)', kind: 'decimal' },
    { key: 'grand_total', label: 'Grand Total (inc. VAT)', kind: 'decimal' },
    { key: 'validate_to', label: 'Valid To' },
    { key: 'status', label: 'Status', kind: 'status' },
  ],
  ChargeCategory: [
    { key: 'vehicle_weight', label: 'Vehicle / Equipment Weight' },
    { key: 'engine_capacity', label: 'Engine Capacity / Equipment Type' },
    { key: 'fees', label: 'Fees (OMR)', kind: 'decimal' },
    { key: 'status', label: 'Status', kind: 'status' },
  ],
  PaymentType: [
    { key: 'name', label: 'Name' },
    { key: 'code', label: 'Code' },
    { key: 'status', label: 'Status', kind: 'status' },
  ],
  Appointment: [
    { key: 'customer_name', label: 'Customer Name' },
    { key: 'customer_phone', label: 'Phone Number' },
    { key: 'owner_name', label: 'Owner Name' },
    { key: 'driver_phone_number', label: 'Driver Phone' },
    { key: 'plate_number', label: 'Plate Number' },
    { key: 'plate_color', label: 'Plate Colour' },
    { key: 'vehicle_type', label: 'Vehicle Type' },
    { key: 'charge_category_id', label: 'Vehicle Category', kind: 'category' },
    { key: 'chassis_no', label: 'Chassis / VIN No' },
    { key: 'mulkiya_id', label: 'Mulkiya ID' },
    { key: 'centre_id', label: 'Centre', kind: 'centre' },
    { key: 'line_id', label: 'Line', kind: 'lines' },
  ],
  Job: [
    { key: 'job_id', label: 'Job ID' },
    { key: 'plate_number', label: 'Vehicle', idKey: 'vehicle_record_id' },
    { key: 'customer_name', label: 'Customer', idKey: 'customer_id' },
    { key: 'booking_type', label: 'Booking Type' },
    { key: 'centre_id', label: 'Center', kind: 'centre' },
    { key: 'line_id', label: 'Line', kind: 'lines' },
    { key: 'status', label: 'Status', kind: 'status' },
    { key: 'overall_result', label: 'Overall Result' },
    { key: 'created_at', label: 'Created' },
  ],
  Payments: [
    { key: 'payment_id', label: 'Payment ID' },
    { key: 'customer_name', label: 'Customer', idKey: 'customer_id' },
    { key: 'plate_number', label: 'Plate Number', idKey: 'vehicle_record_id' },
    { key: 'vehicle_type', label: 'Vehicle Type', idKey: 'vehicle_record_id' },
    { key: 'grand_total', label: 'Amount (OMR)', kind: 'decimal' },
    { key: 'payment_mode', label: 'Mode' },
    { key: 'payment_kind', label: 'Type' },
    { key: 'status', label: 'Status', kind: 'status' },
    { key: 'job_label', label: 'Job ID' },
    { key: 'centre_id', label: 'Center', kind: 'centre' },
    { key: 'line_id', label: 'Line', kind: 'lines' },
    { key: 'pay_date', label: 'Pay Date' },
  ],
  User: [
    { key: 'user_id', label: 'User ID' },
    { key: 'user_code', label: 'User Code' },
    { key: 'user_name', label: 'User Name' },
    { key: 'email', label: 'Email' },
    { key: 'role_name', label: 'Role', idKey: 'role_id' },
    { key: 'center_name', label: 'Center', idKey: 'center_id' },
    { key: 'line_ids', label: 'Line(s)', kind: 'lines' },
    {
      key: 'requires_central_revalidation',
      label: 'Requires Central Revalidation',
      kind: 'boolean',
    },
  ],
  Role: [
    { key: 'role_id', label: 'Role ID' },
    { key: 'role_name', label: 'Role Name' },
    { key: 'role_type_label', label: 'Role Type' },
    { key: 'centre_label', label: 'Centre' },
    { key: 'permission_name', label: 'Permission Profile', idKey: 'permission_id' },
    { key: 'access_modules', label: 'Permissions' },
    { key: 'description', label: 'Description' },
  ],
  AnprCapture: [
    { key: 'anpr_capture_id', label: 'Capture ID' },
    { key: 'plate_number', label: 'Plate Number' },
    { key: 'camera_name', label: 'Camera', idKey: 'camera_id' },
    { key: 'capture_time', label: 'Capture Time' },
    { key: 'plate_confidence', label: 'Plate Confidence (%)', kind: 'decimal' },
    { key: 'line_name', label: 'Line', idKey: 'line_id' },
    { key: 'direction', label: 'Direction' },
    { key: 'plate_color', label: 'Plate Color' },
    { key: 'vehicle_type', label: 'Vehicle Type' },
    { key: 'vehicle_color', label: 'Vehicle Color' },
    { key: 'vehicle_brand', label: 'Vehicle Brand' },
    { key: 'plate_size', label: 'Plate Size' },
    { key: 'plate_type', label: 'Plate Type' },
    { key: 'category', label: 'Category' },
    { key: 'status', label: 'Status', kind: 'status' },
    { key: 'image_url', label: 'Plate Image', kind: 'image' },
    { key: 'scene_image_url', label: 'Scene Image', kind: 'image' },
  ],
  RopVerification: [
    { key: 'rop_verification_id', label: 'ROP ID' },
    { key: 'plate_number', label: 'Plate Number' },
    { key: 'reg_no', label: 'Reg No' },
    { key: 'owner_name', label: 'Owner Name' },
    { key: 'vehicle_make', label: 'Vehicle Make' },
    { key: 'vehicle_model', label: 'Vehicle Model' },
    { key: 'chassis_no', label: 'Chassis / VIN No' },
    { key: 'insurance', label: 'Insurance' },
    { key: 'reg_expiry', label: 'Reg Expiry' },
    { key: 'fetch_status', label: 'Fetch Status', kind: 'status' },
  ],
  VehicleRecord: [
    { key: 'vehicle_record_id', label: 'Record ID' },
    { key: 'plate_number', label: 'Plate Number' },
    { key: 'chassis_no', label: 'Chassis / VIN No' },
    { key: 'vehicle_make', label: 'Vehicle Make' },
    { key: 'vehicle_model', label: 'Vehicle Model' },
    { key: 'vehicle_type', label: 'Vehicle Type' },
    { key: 'plate_color', label: 'Plate Color' },
    { key: 'vehicle_color', label: 'Vehicle Color' },
  ],
};

const ENTITY_CREATE_COPY: Record<string, { title: string; subtitle: string }> = {
  Vehicle: {
    title: 'Vehicle details',
    subtitle: 'Fields from the Add Vehicle form',
  },
  Line: {
    title: 'Line details',
    subtitle: 'Fields shown in Line Master',
  },
  Centre: {
    title: 'Center details',
    subtitle: 'Fields shown in Center Master',
  },
  AdminPc: {
    title: 'Admin PC details',
    subtitle: 'Fields shown in Admin PC Master',
  },
  Camera: {
    title: 'Camera details',
    subtitle: 'Fields from the Add Camera form',
  },
  Charge: {
    title: 'Charge details',
    subtitle: 'Fields from the Add Charge form',
  },
  ChargeCategory: {
    title: 'Charge Category details',
    subtitle: 'Fields from the Add Charge Category form',
  },
  PaymentType: {
    title: 'Payment Type details',
    subtitle: 'Fields from the Add Payment Type form',
  },
  Appointment: {
    title: 'Appointment details',
    subtitle: 'Fields from the New Walk-in Entry form',
  },
  Job: {
    title: 'Job details',
    subtitle: 'Fields shown on Job Management',
  },
  Payments: {
    title: 'Payment details',
    subtitle: 'Fields from New Payment and the Payments list',
  },
  User: {
    title: 'User details',
    subtitle: 'Fields from the Add User form',
  },
  Role: {
    title: 'Role details',
    subtitle: 'Fields from the Add Role form',
  },
  AnprCapture: {
    title: 'ANPR capture details',
    subtitle: 'Fields from the New ANPR Capture form',
  },
  RopVerification: {
    title: 'ROP verification details',
    subtitle: 'Fields from the ROP verification form',
  },
  VehicleRecord: {
    title: 'Vehicle record details',
    subtitle: 'Vehicle master record linked to a plate',
  },
};

type DiffRow = {
  key: string;
  label: string;
  before: unknown;
  after: unknown;
  changed: boolean;
  kind?: 'status' | 'category' | 'centre' | 'lines' | 'boolean' | 'secret' | 'decimal' | 'image';
};

function AuditImagePreview({
  value,
  emphasize,
  strikethrough,
}: {
  value: unknown;
  emphasize?: boolean;
  strikethrough?: boolean;
}) {
  const url = resolveAssetUrl(typeof value === 'string' ? value : undefined);
  const filename =
    typeof value === 'string' ? value.split('/').pop() || value : '';

  if (!url) {
    return <span className="text-slate-400">—</span>;
  }

  return (
    <div
      className={cn(
        'inline-flex flex-col gap-1.5',
        strikethrough && 'opacity-70',
      )}
    >
      <img
        src={url}
        alt={filename || 'Capture image'}
        className={cn(
          'h-20 w-auto max-w-[140px] rounded-md border border-slate-200 bg-white object-cover',
          emphasize && 'ring-2 ring-sky-200',
          strikethrough && 'line-through decoration-rose-300',
        )}
      />
      {filename ? (
        <span
          className={cn(
            'max-w-[140px] truncate text-[11px] text-slate-500',
            strikethrough && 'line-through decoration-rose-300 text-rose-700',
          )}
        >
          {filename}
        </span>
      ) : null}
    </div>
  );
}

/** Parse numeric strings from DB/API (e.g. "1.10" and "1.1" are equal). */
function asNumeric(value: unknown): number | null {
  if (value == null || value === '') return null;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const str = String(value).trim();
  if (str === '' || Number.isNaN(Number(str))) return null;
  return Number(str);
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a == null && b == null) return true;

  const na = asNumeric(a);
  const nb = asNumeric(b);
  if (na !== null && nb !== null) {
    return na === nb;
  }

  if (typeof a === 'object' || typeof b === 'object') {
    return JSON.stringify(a) === JSON.stringify(b);
  }
  return String(a) === String(b);
}

function lineIdsEqual(a: unknown, b: unknown): boolean {
  const normalize = (value: unknown): string[] => {
    if (value == null || value === '') return [];
    if (Array.isArray(value)) {
      return [...value].map(String).filter(Boolean).sort();
    }
    return [String(value)];
  };
  const left = normalize(a);
  const right = normalize(b);
  return (
    left.length === right.length && left.every((id, index) => id === right[index])
  );
}

function isEmptyLineIds(value: unknown): boolean {
  return lineIdsEqual(value, null);
}

function fieldValuesEqual(
  a: unknown,
  b: unknown,
  kind?: DiffRow['kind'],
): boolean {
  if (kind === 'lines') {
    return lineIdsEqual(a, b);
  }
  if (kind === 'secret') {
    // Markers from scrub: null / [REDACTED] / [CHANGED]
    if (b === '[CHANGED]' || a === '[CHANGED]') {
      return false;
    }
    return String(a ?? '') === String(b ?? '');
  }
  if (kind === 'decimal') {
    return valuesEqual(a, b);
  }
  return valuesEqual(a, b);
}

/** Prefer DB "before"; fall back to in-memory "after" for virtual fields (e.g. line_ids). */
function snapshotValue(before: unknown, after: unknown): unknown {
  if (before === undefined || before === null || before === '') {
    return after;
  }
  if (Array.isArray(before) && before.length === 0) {
    if (Array.isArray(after) && after.length > 0) return after;
  }
  return before;
}

/** Resolve appointment walk-in fields including older snapshot key aliases. */
function appointmentFieldValue(
  snap: Record<string, unknown> | null | undefined,
  key: string,
): unknown {
  if (!snap) return undefined;
  const direct = snap[key];
  if (direct !== undefined && direct !== null && direct !== '') {
    return direct;
  }
  if (key === 'customer_name') {
    return snap.customer_name ?? snap.owner_name;
  }
  if (key === 'customer_phone') {
    return snap.customer_phone ?? snap.owner_phone_number;
  }
  if (key === 'owner_name') {
    return snap.owner_name ?? snap.customer_name;
  }
  if (key === 'driver_phone_number') {
    return snap.driver_phone_number ?? snap.driver_phone;
  }
  return direct;
}

/** Read payment display fields from the audit snapshot only (written at save time). */
function paymentsFieldValue(
  snap: Record<string, unknown> | null | undefined,
  key: string,
): unknown {
  if (!snap) return undefined;
  const direct = snap[key];
  if (direct !== undefined && direct !== null && direct !== '') {
    return direct;
  }
  // Derive Paid/FOC from amount when payment_kind was not stored.
  if (key === 'payment_kind' && snap.grand_total != null && snap.grand_total !== '') {
    return Number(snap.grand_total) > 0 ? 'Paid' : 'FOC';
  }
  return direct;
}

function buildDiffRows(
  entityType: string | null | undefined,
  action: AuditAction,
  before?: Record<string, unknown> | null,
  after?: Record<string, unknown> | null,
): DiffRow[] {
  const config = entityType ? ENTITY_FIELD_CONFIG[entityType] : undefined;

  if (config) {
    const rows = config.map((field) => {
      let beforeVal: unknown;
      let afterVal: unknown;
      if (entityType === 'Appointment') {
        beforeVal = appointmentFieldValue(before, field.key);
        afterVal = appointmentFieldValue(after, field.key);
      } else if (entityType === 'Payments') {
        beforeVal = paymentsFieldValue(before, field.key);
        afterVal = paymentsFieldValue(after, field.key);
      } else {
        beforeVal = before?.[field.key];
        afterVal = after?.[field.key];
      }
      let changed = !fieldValuesEqual(beforeVal, afterVal, field.kind);
      // Name fields backed by an ID column: trust the ID. When role_id /
      // center_id did not change, a missing before-name is not a real edit.
      // Snowflake IDs may be string in one snapshot and a precision-lossy
      // number in the other — compare with Number() as a fallback.
      if (field.idKey && before && after) {
        const beforeId = before[field.idKey];
        const afterId = after[field.idKey];
        if (beforeId != null && afterId != null) {
          const sameId =
            String(beforeId) === String(afterId) ||
            (Number.isFinite(Number(beforeId)) &&
              Number.isFinite(Number(afterId)) &&
              Number(beforeId) === Number(afterId));
          changed = !sameId;
          if (!changed && (beforeVal == null || beforeVal === '')) {
            beforeVal = afterVal;
          }
        }
      }
      return {
        key: field.key,
        label: field.label,
        before: beforeVal,
        after: afterVal,
        changed,
        kind: field.kind,
      };
    });

    if (action === 'CREATE') {
      return rows.filter((r) => {
        if (r.key === 'is_deleted') return false;
        // Don't clutter create view with empty optional secrets.
        if (r.kind === 'secret' && (r.after == null || r.after === '')) {
          return false;
        }
        // Hide empty overall result on brand-new jobs.
        if (r.key === 'overall_result' && (r.after == null || r.after === '')) {
          return false;
        }
        // Hide empty optional payment fields.
        if (
          (r.key === 'job_label' ||
            r.key === 'payment_mode' ||
            r.key === 'vehicle_type' ||
            r.key === 'pay_date') &&
          (r.after == null || r.after === '')
        ) {
          return false;
        }
        if (entityType === 'RopVerification') {
          const optional = [
            'owner_name',
            'vehicle_make',
            'vehicle_model',
            'chassis_no',
            'insurance',
            'reg_expiry',
          ];
          if (optional.includes(r.key) && (r.after == null || r.after === '')) {
            return false;
          }
        }
        return true;
      });
    }
    if (action === 'UPDATE') {
      const changedRows = rows.filter((r) => {
        if (r.key === 'is_deleted') return false;
        // Virtual line_ids often missing in DB "before" snapshot — not a real edit.
        if (
          r.kind === 'lines' &&
          isEmptyLineIds(r.before) &&
          !isEmptyLineIds(r.after)
        ) {
          return false;
        }
        return r.changed;
      });

      // Password-only updates: markers may exist only on the after snapshot.
      if (
        changedRows.length === 0 &&
        (after?.password === '[CHANGED]' || before?.password === '[REDACTED]')
      ) {
        const passwordRow = rows.find((r) => r.key === 'password');
        if (passwordRow) {
          return [
            {
              ...passwordRow,
              before: before?.password ?? '[REDACTED]',
              after: after?.password ?? '[CHANGED]',
              changed: true,
            },
          ];
        }
      }

      return changedRows;
    }
    // Soft-delete / restore: show the record snapshot, not a false "changed" diff
    // (virtual fields like line_ids often exist only on the in-memory entity).
    if (action === 'DELETE' || action === 'RESTORE') {
      return rows
        .filter((r) => r.key !== 'is_deleted')
        .map((r) => {
          const value =
            action === 'DELETE'
              ? snapshotValue(r.before, r.after)
              : snapshotValue(r.after, r.before);
          return {
            ...r,
            before: value,
            after: value,
            changed: false,
          };
        });
    }
    return rows.filter((r) => r.changed);
  }

  // Generic fallback for entities without a form map
  const keys = new Set([
    ...Object.keys(before ?? {}),
    ...Object.keys(after ?? {}),
  ]);
  const hidden = new Set([
    'id',
    'created_by',
    'created_at',
    'updated_at',
    'password',
    'is_deleted',
  ]);

  return Array.from(keys)
    .filter((key) => !hidden.has(key))
    .sort((a, b) => a.localeCompare(b))
    .map((key) => {
      const beforeVal = before?.[key];
      const afterVal = after?.[key];
      if (action === 'DELETE' || action === 'RESTORE') {
        const value =
          action === 'DELETE'
            ? snapshotValue(beforeVal, afterVal)
            : snapshotValue(afterVal, beforeVal);
        return {
          key,
          label: key
            .replace(/_/g, ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase()),
          before: value,
          after: value,
          changed: false,
        };
      }
      return {
        key,
        label: key
          .replace(/_/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase()),
        before: beforeVal,
        after: afterVal,
        changed: !valuesEqual(beforeVal, afterVal),
      };
    })
    .filter((r) => action === 'CREATE' || action === 'DELETE' || action === 'RESTORE' || r.changed);
}

function ActionBadge({ action }: { action: AuditAction }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide',
        ACTION_STYLES[action] ?? 'bg-slate-100 text-slate-600 border-slate-200',
      )}
    >
      {action}
    </span>
  );
}

function MetaItem({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
        {label}
      </div>
      <div className="mt-1 text-[14px] font-medium text-[#101828] wrap-break-word">
        {children}
      </div>
    </div>
  );
}

function FieldValue({
  value,
  kind,
  fieldKey,
  lookupLabels,
  emphasize,
  strikethrough,
}: {
  value: unknown;
  kind?: DiffRow['kind'];
  fieldKey?: string;
  lookupLabels: Record<string, string>;
  emphasize?: boolean;
  strikethrough?: boolean;
}) {
  if (kind === 'centre' && (value === null || value === undefined || value === '')) {
    return <span>Global</span>;
  }

  if (kind === 'image') {
    return (
      <AuditImagePreview
        value={value}
        emphasize={emphasize}
        strikethrough={strikethrough}
      />
    );
  }

  if (value === null || value === undefined || value === '') {
    return <span className="text-slate-400">—</span>;
  }

  if (kind === 'boolean' || typeof value === 'boolean') {
    const yes = value === true || value === 'true';
    return <span>{yes ? 'Yes' : 'No'}</span>;
  }

  if (kind === 'status') {
    return <StatusBadge status={String(value)} />;
  }

  if (kind === 'category' || kind === 'centre') {
    const id = String(value);
    const label = lookupLabels[id];
    return <span>{label || id}</span>;
  }

  if (kind === 'lines') {
    const ids = Array.isArray(value) ? value.map(String) : [String(value)];
    if (ids.length === 0) {
      return <span className="text-slate-400">—</span>;
    }
    const labels = ids.map((id) => lookupLabels[id] || id);
    return <span>{labels.join(', ')}</span>;
  }

  if (kind === 'secret') {
    const marker = String(value);
    if (marker === '[CHANGED]') {
      return (
        <span
          className={cn('font-medium text-slate-700', emphasize && 'font-semibold')}
        >
          Updated
        </span>
      );
    }
    if (marker === '[REDACTED]') {
      return (
        <span
          className={cn(
            'tracking-widest text-slate-500',
            strikethrough && 'line-through decoration-rose-300 text-rose-700',
          )}
        >
          ••••••••
        </span>
      );
    }
    return <span className="text-slate-400">—</span>;
  }

  // ROP management list format: ROP-10
  if (fieldKey === 'rop_verification_id') {
    const n = Number(value);
    if (Number.isFinite(n) && n > 0) {
      return (
        <span
          className={cn(
            emphasize && 'font-medium',
            strikethrough && 'line-through decoration-rose-300 text-rose-700',
          )}
        >
          {`ROP-${n}`}
        </span>
      );
    }
  }

  // Job Management list format: #J02
  if (fieldKey === 'job_id') {
    const n = Number(value);
    if (Number.isFinite(n)) {
      return <span>{`#J${String(n).padStart(2, '0')}`}</span>;
    }
  }

  // Payments list format: #2
  if (fieldKey === 'payment_id') {
    const n = Number(value);
    if (Number.isFinite(n)) {
      return <span>{`#${n}`}</span>;
    }
  }

  const str = String(value);
  if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
    return <span>{formatDateShort(str)}</span>;
  }

  return (
    <span
      className={cn(
        emphasize && 'font-medium',
        strikethrough && 'line-through decoration-rose-300 text-rose-700',
      )}
    >
      {str}
    </span>
  );
}

export function AuditLogDetailsPanel({ log }: { log: ApiAuditLog }) {
  const [lookupLabels, setLookupLabels] = useState<Record<string, string>>({});

  const rows = useMemo(
    () =>
      buildDiffRows(
        log.entity_type,
        log.action,
        log.before,
        log.after,
      ),
    [log.entity_type, log.action, log.before, log.after],
  );

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        if (log.entity_type === 'Vehicle') {
          const result = await masterService.chargeCategories.getAll({
            nonPaginated: true,
          });
          if (cancelled) return;
          const map: Record<string, string> = {};
          for (const cat of result.data) {
            map[cat.id] = cat.engine_capacity
              ? `${cat.vehicle_weight} – ${cat.engine_capacity}`
              : cat.vehicle_weight;
          }
          setLookupLabels(map);
          return;
        }

        if (log.entity_type === 'Line') {
          const result = await masterService.centres.getAll({
            nonPaginated: true,
          });
          if (cancelled) return;
          const map: Record<string, string> = {};
          for (const centre of result.data) {
            map[centre.id] = centre.centre_name;
          }
          setLookupLabels(map);
          return;
        }

        if (log.entity_type === 'AdminPc' || log.entity_type === 'Camera' || log.entity_type === 'User') {
          const [centresResult, linesResult] = await Promise.all([
            masterService.centres.getAll({ nonPaginated: true }),
            masterService.lines.getAll({ nonPaginated: true }),
          ]);
          if (cancelled) return;
          const map: Record<string, string> = {};
          for (const centre of centresResult.data) {
            map[centre.id] = centre.centre_name;
          }
          for (const line of linesResult.data) {
            map[line.id] = line.name;
          }
          setLookupLabels(map);
          return;
        }

        if (log.entity_type === 'Charge') {
          const [centresResult, categoriesResult] = await Promise.all([
            masterService.centres.getAll({ nonPaginated: true }),
            masterService.chargeCategories.getAll({ nonPaginated: true }),
          ]);
          if (cancelled) return;
          const map: Record<string, string> = {};
          for (const centre of centresResult.data) {
            map[centre.id] = centre.centre_name;
          }
          for (const cat of categoriesResult.data) {
            map[cat.id] = cat.engine_capacity
              ? `${cat.vehicle_weight} – ${cat.engine_capacity}`
              : cat.vehicle_weight;
          }
          setLookupLabels(map);
          return;
        }

        if (
          log.entity_type === 'Appointment' ||
          log.entity_type === 'Job' ||
          log.entity_type === 'Payments'
        ) {
          const [centresResult, linesResult, categoriesResult] = await Promise.all([
            masterService.centres.getAll({ nonPaginated: true }),
            masterService.lines.getAll({ nonPaginated: true }),
            log.entity_type === 'Appointment'
              ? masterService.chargeCategories.getAll({ nonPaginated: true })
              : Promise.resolve({
                  data: [] as Array<{
                    id: string;
                    vehicle_weight: string;
                    engine_capacity?: string;
                  }>,
                }),
          ]);
          if (cancelled) return;
          const map: Record<string, string> = {};
          for (const centre of centresResult.data) {
            map[centre.id] = centre.centre_name;
          }
          for (const line of linesResult.data) {
            map[line.id] = line.name;
          }
          for (const cat of categoriesResult.data) {
            map[cat.id] = cat.engine_capacity
              ? `${cat.vehicle_weight} – ${cat.engine_capacity}`
              : cat.vehicle_weight;
          }
          setLookupLabels(map);
          return;
        }

        setLookupLabels({});
      } catch {
        // Keep raw IDs if lookup fails.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [log.entity_type]);

  const changedCount = rows.filter((r) => r.changed).length;
  const hasSnapshot = rows.length > 0;
  const isCreate = log.action === 'CREATE';
  const isDelete = log.action === 'DELETE';
  const isRestore = log.action === 'RESTORE';
  const isSnapshotView = isCreate || isDelete || isRestore;
  const detailsCopy =
    (log.entity_type && ENTITY_CREATE_COPY[log.entity_type]) || {
      title: 'Details',
      subtitle: 'Record fields',
    };
  const sectionTitle = isSnapshotView
    ? isDelete
      ? 'Deleted record'
      : isRestore
        ? 'Restored record'
        : detailsCopy.title
    : 'Changes';
  const sectionSubtitle = isCreate
    ? detailsCopy.subtitle
    : isDelete
      ? 'Fields as they were when deleted'
      : isRestore
        ? 'Fields after restore'
        : changedCount > 0
          ? `${changedCount} field${changedCount === 1 ? '' : 's'} changed`
          : 'No field differences';

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-xl border border-slate-200 bg-[#F9FAFB] p-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <MetaItem label="Performed by">
            {log.user_name || 'System'}
          </MetaItem>
          <MetaItem label="Action">
            <div className="flex flex-wrap items-center gap-2">
              <span>{log.description}</span>
              <ActionBadge action={log.action} />
            </div>
          </MetaItem>
          {log.entity_type && (
            <MetaItem label="Entity">{log.entity_type}</MetaItem>
          )}
          <MetaItem label="Date & time">
            {formatDateShort(log.created_at)}
          </MetaItem>
        </div>
      </div>

      {hasSnapshot ? (
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
            <div>
              <h4 className="text-[14px] font-semibold text-[#101828]">
                {sectionTitle}
              </h4>
              <p className="text-[12px] text-slate-500">{sectionSubtitle}</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-90 text-left text-[13px]">
              <thead className="bg-[#F9FAFB] text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Field</th>
                  {!isSnapshotView && (
                    <th className="px-4 py-2.5 font-semibold">Before</th>
                  )}
                  <th className="px-4 py-2.5 font-semibold">
                    {isSnapshotView ? 'Value' : 'After'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.key}
                    className={cn(
                      'border-t border-slate-100',
                      row.changed && !isSnapshotView
                        ? 'bg-amber-50/60'
                        : 'bg-white',
                    )}
                  >
                    <td className="px-4 py-3 font-medium text-slate-700 align-middle">
                      {row.label}
                      {row.changed && !isSnapshotView && (
                        <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                          Changed
                        </span>
                      )}
                    </td>
                    {!isSnapshotView && (
                      <td className="px-4 py-3 align-middle">
                        <FieldValue
                          value={row.before}
                          kind={row.kind}
                          fieldKey={row.key}
                          lookupLabels={lookupLabels}
                          strikethrough={row.changed}
                        />
                      </td>
                    )}
                    <td className="px-4 py-3 align-middle">
                      <FieldValue
                        value={row.after}
                        kind={row.kind}
                        fieldKey={row.key}
                        lookupLabels={lookupLabels}
                        emphasize={row.changed && !isSnapshotView}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-[13px] text-slate-500">
          No before/after details for this action.
        </div>
      )}
    </div>
  );
}
