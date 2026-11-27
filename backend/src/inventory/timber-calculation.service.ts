import { Injectable } from '@nestjs/common';

@Injectable()
export class TimberCalculationService {
  /**
   * Calculates the average diameter of a log.
   * Average Diameter = (D1 + D2 + D3 + D4) / 4
   */
  calculateAverageDiameter(
    d1: number,
    d2: number,
    d3: number = 0,
    d4: number = 0,
  ): number {
    const valid = [d1, d2, d3, d4].filter((d) => typeof d === 'number' && d > 0);
    if (valid.length === 0) return 0;
    const sum = valid.reduce((a, b) => a + b, 0);
    return sum / valid.length;
  }

  /**
   * Calculates the rounded diameter of a log.
   * Rounded Diameter = ROUND(Average Diameter, 0)
   */
  calculateRoundedDiameter(averageDiameter: number): number {
    return Math.round(averageDiameter);
  }

  /**
   * Calculates the gross volume of a raw log in m3.
   * Standard volume = (RoundedDiameter^2 * Length * 0.7854) / 10000
   */
  calculateRawLogGrossVolume(roundedDiameter: number, length: number): number {
    const volume = (Math.pow(roundedDiameter, 2) * length * 0.7854) / 10000;
    return Math.round(volume * 100) / 100;
  }

  /**
   * Authoritative calculation for Raw Log volume (m3) according to user business formula:
   * (0.7854 * lengthCm * pkl * ujung * RT) / 1,000,000
   * 
   * Supports unit: 'cm' (default), 'mm', 'm'.
   * - cm: 0.7854 * lengthCm * RT^2 / 1,000,000
   * - mm: 0.7854 * lengthMm * RT^2 / 1,000,000,000
   * - m:  0.7854 * lengthM * RT^2
   */
  calculateRevisedRawLogVolume(
    length: number,
    d1: number,
    d2: number,
    rtManual?: number,
    unit: 'cm' | 'mm' | 'm' = 'cm',
  ): number {
    if (!length || length <= 0) return 0;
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
    if (rt <= 0) return 0;

    if (unit === 'mm') {
      return Number(((0.7854 * length * rt * rt) / 1000000000).toFixed(4));
    } else if (unit === 'm') {
      return Number((0.7854 * length * rt * rt).toFixed(4));
    }

    // Default 'cm'
    const lengthCm = length <= 50 ? length * 100 : length;
    return Number(((0.7854 * lengthCm * rt * rt) / 1000000).toFixed(4));
  }

  /**
   * Calculates the hollow (gerowong) volume in m3.
   * Gerowong Volume = ROUND((GerowongDiameter^2 * (Length - TrimmingLength) * 0.7854) / 10000, 2)
   */
  calculateGerowongVolume(
    gerowongDiameter: number,
    length: number,
    trimmingLength: number = 0,
  ): number {
    const volume =
      (Math.pow(gerowongDiameter, 2) * (length - trimmingLength) * 0.7854) /
      10000;
    return Math.round(volume * 100) / 100;
  }

  /**
   * Calculates the trimming volume in m3.
   * Trimming Volume = ROUND((RoundedDiameter^2 * TrimmingLength * 0.7854) / 10000, 2)
   */
  calculateTrimmingVolume(
    roundedDiameter: number,
    trimmingLength: number,
  ): number {
    const volume =
      (Math.pow(roundedDiameter, 2) * trimmingLength * 0.7854) / 10000;
    return Math.round(volume * 100) / 100;
  }

  /**
   * Calculates the net volume for a Raw Log in m3.
   * Net Volume = GrossVolume - GerowongVolume - TrimmingVolume
   */
  calculateRawLogNetVolume(
    grossVolume: number,
    gerowongVolume: number = 0,
    trimmingVolume: number = 0,
  ): number {
    return (
      Math.round((grossVolume - gerowongVolume - trimmingVolume) * 1000000) /
      1000000
    ); // avoid floating point errors
  }

  /**
   * Calculates the net volume for an Input Log in m3.
   * Input Log Net Volume = GrossVolume - GerowongVolume
   */
  calculateInputLogNetVolume(
    grossVolume: number,
    gerowongVolume: number = 0,
  ): number {
    return Math.round((grossVolume - gerowongVolume) * 1000000) / 1000000;
  }

  /**
   * Calculates the volume for finished dimensional timber in m3.
   * If unit is not passed, autodetects or defaults to 'mm' for legacy compatibility (where dimensions in DB/specs are mm),
   * but also supports explicit 'cm' and 'm'.
   * - mm: (T * L * P * Qty) / 1,000,000,000
   * - cm: (T * L * P * Qty) / 1,000,000
   * - m:  (T * L * P * Qty)
   */
  calculateTimberStockVolume(
    thickness: number,
    width: number,
    length: number,
    quantity: number,
    unit: 'mm' | 'cm' | 'm' = 'mm',
  ): number {
    const t = Number(thickness) || 0;
    const w = Number(width) || 0;
    const l = Number(length) || 0;
    const qty = Number(quantity) || 0;
    if (t <= 0 || w <= 0 || l <= 0 || qty <= 0) return 0;

    if (unit === 'cm') {
      return (t * w * l * qty) / 1000000;
    } else if (unit === 'm') {
      return t * w * l * qty;
    }
    // Default 'mm' (preserves backward compatibility with existing tests and raw dimension schema)
    return (t * w * l * qty) / 1000000000;
  }

  /**
   * Calculates Sawn Timber volume in m3 specifically for party/purchasing/receipt flows:
   * Defaults to 'cm' (user's primary unit where 15cm x 33cm x 400cm / 1,000,000 = 0.198 m3).
   */
  calculateSawnTimberVolumeByUnit(
    thickness: number,
    width: number,
    length: number,
    quantity: number,
    unit: 'cm' | 'mm' | 'm' = 'cm',
  ): number {
    const t = Number(thickness) || 0;
    const w = Number(width) || 0;
    const l = Number(length) || 0;
    const qty = Number(quantity) || 0;
    if (t <= 0 || w <= 0 || l <= 0 || qty <= 0) return 0;

    if (unit === 'mm') {
      return Number(((t * w * l * qty) / 1000000000).toFixed(4));
    } else if (unit === 'm') {
      return Number((t * w * l * qty).toFixed(4));
    }
    return Number(((t * w * l * qty) / 1000000).toFixed(4));
  }

  /**
   * Classify diameter into standard classes.
   */
  classifyDiameter(roundedDiameter: number): string {
    if (roundedDiameter < 40) return '30 - 39 Cm';
    if (roundedDiameter < 50) return '40 - 49 Cm';
    if (roundedDiameter < 60) return '50 - 59 Cm';
    if (roundedDiameter < 70) return '60 - 69 Cm';
    if (roundedDiameter < 80) return '70 - 79 Cm';
    if (roundedDiameter < 90) return '80 - 89 Cm';
    if (roundedDiameter < 100) return '90 - 99 Cm';
    return '100 Cm Up';
  }
}
