const IPV4_PATTERN = /^(25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d)){3}$/;

export const isEmail = (value: string): boolean => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
};

export const isRequired = (value: string): boolean => {
  return value.trim().length > 0;
};

export const minLength = (value: string, min: number): boolean => {
  return value.length >= min;
};

export const maxLength = (value: string, max: number): boolean => {
  return value.length <= max;
};

export const isStrongPassword = (value: string): boolean => {
  return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/.test(
    value
  );
};


/** Restricts input to IPv4-style digits and dots while typing. */
export function formatIpv4Input(value: string): string {
  const filtered = value.replace(/[^\d.]/g, '');
  const segments: string[] = [];
  let buffer = '';

  for (let i = 0; i < filtered.length; i += 1) {
    const char = filtered[i];

    if (char === '.') {
      if (!buffer || segments.length >= 3) {
        continue;
      }
      segments.push(String(Math.min(parseInt(buffer, 10), 255)));
      buffer = '';
      continue;
    }

    if (buffer.length >= 3) {
      continue;
    }

    buffer += char;
    const num = parseInt(buffer, 10);
    if (num > 255) {
      buffer = '255';
    }
  }

  if (segments.length >= 4) {
    return segments.slice(0, 4).join('.');
  }

  const dotted = segments.join('.');
  if (buffer) {
    return dotted ? `${dotted}.${buffer}` : buffer;
  }

  if (filtered.endsWith('.') && segments.length < 4) {
    return `${dotted}.`;
  }

  return dotted;
}

export function isValidIpv4(value: string): boolean {
  return IPV4_PATTERN.test(value.trim());
}

/** A valid 17-character VIN: letters + digits, excluding I, O, Q. */
export function isValidVin(value: string): boolean {
  return /^[A-HJ-NPR-Z0-9]{17}$/i.test(value.trim());
}

/** Oman Mulkiya ID: 11 characters — 10 digits and 1 letter, any order. Matches the backend's mulkiya_id validation (appointment.dto.ts). */
export function isValidMulkiyaId(value: string): boolean {
  return /^(?=(?:.*\d){10}(?:.*[A-Za-z]){1}$)[A-Za-z0-9]{11}$/.test(value.trim());
}

/**
 * Constrains a Mulkiya ID as it is typed: the first 10 characters accept only
 * digits, the 11th only a letter, and anything else is dropped. Mirrors
 * isValidMulkiyaId, so a full 11 characters is always valid.
 */
export function maskMulkiyaId(value: string): string {
  let out = '';
  for (const ch of value) {
    if (out.length < 10) {
      if (/\d/.test(ch)) out += ch;
    } else if (out.length === 10) {
      if (/[A-Za-z]/.test(ch)) out += ch.toUpperCase();
    } else {
      break;
    }
  }
  return out;
}
