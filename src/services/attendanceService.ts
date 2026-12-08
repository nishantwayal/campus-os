import type { AttendanceRecord, Subject } from '@/types/campus';

export interface SubjectAttendanceSummary {
  subject: Subject;
  attended: number;
  total: number;
  percentage: number;
  threshold: number;
  isShortage: boolean;
  classesNeededToReachTarget: number;
  safeToMissCount: number;
}

export interface OverallAttendanceSummary {
  attended: number;
  total: number;
  percentage: number;
  threshold: number;
  isShortage: boolean;
  classesNeededToReachTarget: number;
  safeToMissCount: number;
  subjectSummaries: SubjectAttendanceSummary[];
}

/**
 * Computes how many consecutive present classes are needed to reach targetPct (0-100).
 * Formula: (attended + x) / (total + x) >= targetRatio  =>  x >= (targetRatio * total - attended) / (1 - targetRatio)
 */
export function calculateClassesNeeded(attended: number, total: number, targetPct: number): number {
  if (targetPct <= 0) return 0;
  if (targetPct >= 100) {
    return attended === total ? 0 : Infinity;
  }
  const r = targetPct / 100;
  if (total === 0) return 0;
  if (attended / total >= r) return 0;
  const needed = Math.ceil((r * total - attended) / (1 - r));
  return Math.max(0, needed);
}

/**
 * Computes how many upcoming classes can be missed while staying >= targetPct.
 * Formula: attended / (total + y) >= r  =>  y <= (attended / r) - total
 */
export function calculateSafeToMiss(attended: number, total: number, targetPct: number): number {
  if (targetPct <= 0 || total === 0) return 0;
  const r = targetPct / 100;
  if (attended / total < r) return 0;
  const buffer = Math.floor(attended / r - total);
  return Math.max(0, buffer);
}

export function summarizeSubjectAttendance(
  subject: Subject,
  records: AttendanceRecord[],
  threshold = 75,
): SubjectAttendanceSummary {
  const subjectRecords = records.filter((r) => r.subjectId === subject.id);
  const total = subjectRecords.length;
  const attended = subjectRecords.filter((r) => r.status === 'present').length;
  const percentage = total === 0 ? 100 : Number(((attended / total) * 100).toFixed(1));
  const isShortage = total > 0 && percentage < threshold;

  return {
    subject,
    attended,
    total,
    percentage,
    threshold,
    isShortage,
    classesNeededToReachTarget: calculateClassesNeeded(attended, total, threshold),
    safeToMissCount: calculateSafeToMiss(attended, total, threshold),
  };
}

export function summarizeOverallAttendance(
  subjects: Subject[],
  records: AttendanceRecord[],
  threshold = 75,
): OverallAttendanceSummary {
  const subjectSummaries = subjects.map((sub) =>
    summarizeSubjectAttendance(sub, records, threshold),
  );
  const attended = subjectSummaries.reduce((acc, s) => acc + s.attended, 0);
  const total = subjectSummaries.reduce((acc, s) => acc + s.total, 0);
  const percentage = total === 0 ? 100 : Number(((attended / total) * 100).toFixed(1));
  const isShortage = total > 0 && percentage < threshold;

  return {
    attended,
    total,
    percentage,
    threshold,
    isShortage,
    classesNeededToReachTarget: calculateClassesNeeded(attended, total, threshold),
    safeToMissCount: calculateSafeToMiss(attended, total, threshold),
    subjectSummaries,
  };
}
