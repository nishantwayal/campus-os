export type BatchNumber = 1 | 2 | 3;

/**
 * Extracts the trailing numeric roll number from formats like:
 * - "FY26CEA01" -> 1
 * - "26" -> 26
 * - "76" -> 76
 */
export function extractRollNumber(rollNo: string | number | null | undefined): number | null {
  if (rollNo === null || rollNo === undefined) return null;
  if (typeof rollNo === 'number') {
    return Number.isInteger(rollNo) && rollNo > 0 ? rollNo : null;
  }
  const match = String(rollNo).trim().match(/(\d+)$/);
  if (!match) return null;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Automatically derives the NMIET lab/practical batch from roll number:
 * - Batch 1: roll 1..25
 * - Batch 2: roll 26..50
 * - Batch 3: roll 51+
 */
export function getBatchFromRollNumber(rollNo: string | number | null | undefined): BatchNumber | null {
  const num = extractRollNumber(rollNo);
  if (num === null) return null;
  if (num <= 25) return 1;
  if (num <= 50) return 2;
  return 3;
}

export function getBatchLabel(rollNo: string | number | null | undefined): string {
  const batch = getBatchFromRollNumber(rollNo);
  return batch === null ? '' : `Batch ${batch}`;
}
