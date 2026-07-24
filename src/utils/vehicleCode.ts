/**
 * Preview of the vehicle classification code prefix the backend generates:
 * `VT-{TYPE3}-{WEIGHT_INITIAL}` (e.g. Sedan + Light → VT-SED-L).
 * Backend appends `-{vehicle_id}` for uniqueness; VIN is the business unique key.
 * Must mirror the backend `generateVehicleCode` util.
 */
export function generateVehicleCodePreview(
  vehicleType: string,
  vehicleWeight?: string | null,
): string {
  const type3 = (vehicleType ?? '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 3)
    .toUpperCase();

  if (!type3) return '';

  const weightInitial = (vehicleWeight ?? '')
    .replace(/[^a-zA-Z]/g, '')
    .charAt(0)
    .toUpperCase();

  return weightInitial ? `VT-${type3}-${weightInitial}` : `VT-${type3}`;
}
