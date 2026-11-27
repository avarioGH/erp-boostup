/**
 * Utility functions for Timber Unit Dimension conversion and Volume Calculation.
 * Supports units: 'cm' (default standard), 'mm', and 'm'.
 */

export type TimberUnit = 'mm' | 'cm' | 'm';

/**
 * Calculates Sawn Timber volume in m3 based on dimension unit:
 * - cm: (T * L * P * PCS) / 1,000,000
 * - mm: (T * L * P * PCS) / 1,000,000,000
 * - m:  (T * L * P * PCS)
 */
export function calculateSawnTimberVolume(
  t: number,
  w: number,
  l: number,
  pcs: number,
  unit: TimberUnit = 'cm',
  decimals: number = 4
): number {
  const thickness = Number(t) || 0;
  const width = Number(w) || 0;
  const length = Number(l) || 0;
  const quantity = Number(pcs) || 0;

  if (thickness <= 0 || width <= 0 || length <= 0 || quantity <= 0) {
    return 0;
  }

  let vol = 0;
  if (unit === 'mm') {
    vol = (thickness * width * length * quantity) / 1_000_000_000;
  } else if (unit === 'm') {
    vol = thickness * width * length * quantity;
  } else {
    // Standard 'cm'
    vol = (thickness * width * length * quantity) / 1_000_000;
  }

  return Number(vol.toFixed(decimals));
}

/**
 * Calculates Raw Log (DUKB) volume in m3 based on dimension unit:
 * Standard formula based on RT (or pkl D1 and ujung D2):
 * - cm: 0.7854 * lengthCm * RT^2 / 1,000,000 (if length <= 50, treated as m -> length * 100)
 * - mm: 0.7854 * lengthMm * RT^2 / 1,000,000,000
 * - m:  0.7854 * lengthM  * RT^2
 */
export function calculateRawLogVolume(
  length: number,
  d1: number,
  d2: number,
  rtManual?: number,
  unit: TimberUnit = 'cm',
  decimals: number = 4
): number {
  const l = Number(length) || 0;
  const pkl = Number(d1) || 0;
  const ujung = Number(d2) || 0;

  let rt = typeof rtManual === 'number' && rtManual > 0 ? rtManual : 0;
  if (!rt) {
    if (pkl > 0 && ujung > 0) {
      rt = (pkl + ujung) / 2;
    } else {
      rt = pkl || ujung || 0;
    }
  }

  if (l <= 0 || rt <= 0) return 0;

  let vol = 0;
  if (unit === 'mm') {
    vol = (0.7854 * l * rt * rt) / 1_000_000_000;
  } else if (unit === 'm') {
    vol = 0.7854 * l * rt * rt;
  } else {
    // Standard 'cm'
    const lengthCm = l <= 50 ? l * 100 : l;
    vol = (0.7854 * lengthCm * rt * rt) / 1_000_000;
  }

  return Number(vol.toFixed(decimals));
}

/**
 * Converts a dimension value between units:
 * e.g. convertDimension(15, 'cm', 'mm') => 150
 * e.g. convertDimension(150, 'mm', 'cm') => 15
 * e.g. convertDimension(400, 'cm', 'm') => 4
 */
export function convertDimension(value: number, fromUnit: TimberUnit, toUnit: TimberUnit): number {
  if (fromUnit === toUnit || !value) return value;

  // Convert to cm as baseline
  let inCm = value;
  if (fromUnit === 'mm') inCm = value / 10;
  else if (fromUnit === 'm') inCm = value * 100;

  // Convert from baseline cm to toUnit
  if (toUnit === 'mm') return Number((inCm * 10).toFixed(2));
  if (toUnit === 'm') return Number((inCm / 100).toFixed(4));
  return Number(inCm.toFixed(2));
}
