import React, { useMemo, useState } from 'react';
import { CalendarClock, CalendarDays, CheckCircle2, FileUp, Image as ImageIcon, Users } from 'lucide-react';
import { useCampus } from '@/app/CampusContext';
import { Badge, EmptyState, PageTransition, SurfaceCard } from '@/components/ui/MotionPrimitives';
import { NMIET_DIVISION_META } from '@/data/nmietFeTimetable';
import { formatShortDate, hasAnyRole, hasCampusAccess } from '@/lib/utils';
import { summarizeOverallAttendance } from '@/services/attendanceService';
import type { DayOfWeek, TimetableEntry } from '@/types/campus';

const DAYS: DayOfWeek[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const IMPORT_TEMPLATE_JSON = JSON.stringify(
  [
    {
      day: 'Mon',
      startTime: '08:20',
      endTime: '09:20',
      subjectCode: 'FE25BS101',
      subjectName: 'Linear Algebra & Multivariable Calculus (LAM)',
      facultyName: 'Faculty Name',
      classroom: '201',
      sessionType: 'Lecture',
      batch: '1',
    },
  ],
  null,
  2,
);

export const TimetablePage: React.FC = () => {
  const { currentUser, activeCollege, state, importTimetableEntries, pushToast } = useCampus();
  const collegeId = currentUser?.collegeId;
  const isVerified = hasCampusAccess(currentUser);
  const canVerifyOfficial = currentUser
    ? hasAnyRole(currentUser.roles, ['faculty', 'class_representative', 'super_admin'])
    : false;
  const canChooseOtherDivision = currentUser
    ? hasAnyRole(currentUser.roles, ['faculty', 'class_representative', 'super_admin'])
    : false;

  const divisions = useMemo(
    () => state.divisions.filter((d) => d.collegeId === collegeId),
    [collegeId, state.divisions],
  );
  const [divisionId, setDivisionId] = useState(currentUser?.divisionId ?? divisions[0]?.id ?? '');
  const [viewMode, setViewMode] = useState<'weekly' | 'daily'>('weekly');
  const [selectedBatch, setSelectedBatch] = useState<'all' | '1' | '2' | '3'>(
    currentUser?.batch ?? 'all',
  );
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>('Mon');
  const [importText, setImportText] = useState(IMPORT_TEMPLATE_JSON);
  const [showImporter, setShowImporter] = useState(false);
  const [showOriginalSheet, setShowOriginalSheet] = useState(false);

  const collegeSubjects = useMemo(
    () => state.subjects.filter((s) => s.collegeId === collegeId),
    [collegeId, state.subjects],
  );
  const userAttendance = useMemo(
    () =>
      currentUser && collegeId
        ? state.attendanceRecords.filter((r) => r.collegeId === collegeId && r.userId === currentUser.id)
        : [],
    [collegeId, currentUser, state.attendanceRecords],
  );
  const summary = useMemo(
    () => summarizeOverallAttendance(collegeSubjects, userAttendance, activeCollege?.attendanceThreshold ?? 75),
    [activeCollege?.attendanceThreshold, collegeSubjects, userAttendance],
  );

  if (!isVerified || !collegeId) {
    return (
      <EmptyState
        icon={<CalendarClock className="h-6 w-6 text-amber" />}
        title="Timetable & Attendance Locked"
        description="Verify your college membership in Profile to view division timetables (A–P) and attendance summaries."
      />
    );
  }

  const divisionEntries = state.timetableEntries.filter(
    (t) =>
      t.collegeId === collegeId &&
      t.divisionId === divisionId &&
      (selectedBatch === 'all' || !t.batch || t.batch === selectedBatch),
  );
  const activeDivision = divisions.find((d) => d.id === divisionId);
  const divMeta = NMIET_DIVISION_META[divisionId];

  const handleImport = () => {
    try {
      const parsed = JSON.parse(importText) as Array<{
        day: DayOfWeek;
        batch?: '1' | '2' | '3';
        startTime: string;
        endTime: string;
        subjectCode: string;
        subjectName: string;
        facultyName: string;
        classroom: string;
        sessionType: TimetableEntry['sessionType'];
      }>;
      if (!Array.isArray(parsed) || parsed.length === 0) {
        pushToast({ type: 'error', title: 'Invalid timetable JSON', description: 'Provide a non-empty array.' });
        return;
      }
      if (parsed.some((row) => row.batch !== undefined && !['1', '2', '3'].includes(row.batch))) {
        pushToast({ type: 'error', title: 'Invalid timetable batch', description: 'Batch must be 1, 2, or 3.' });
        return;
      }
      importTimetableEntries(
        parsed.map((row) => ({
          divisionId,
          batch: row.batch,
          day: row.day,
          startTime: row.startTime,
          endTime: row.endTime,
          subjectId: null,
          subjectCode: row.subjectCode,
          subjectName: row.subjectName,
          facultyName: row.facultyName,
          classroom: row.classroom,
          sessionType: row.sessionType || 'Lecture',
          isVerifiedOfficial: false,
          sourceNote: 'Imported via Timetable Digitizer',
        })),
        canVerifyOfficial,
      );
      setShowImporter(false);
    } catch {
      pushToast({ type: 'error', title: 'JSON parse error', description: 'Check the timetable JSON syntax.' });
    }
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Attendance & Timetable</h1>
          <p className="text-sm text-navy-400 dark:text-campusSlate-300">
            NMIET Department of First Year Engineering — Divisions A–P (AY 2026–27)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={divisionId}
            onChange={(e) => setDivisionId(e.target.value)}
            disabled={!canChooseOtherDivision && Boolean(currentUser?.divisionId)}
            className="rounded-xl border border-navy/15 bg-ivory-50 px-3 py-2 text-xs font-semibold dark:border-ivory/15 dark:bg-navy-800"
          >
            {divisions.map((d) => (
              <option key={d.id} value={d.id}>
                FE Division {d.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter timetable by batch"
            value={selectedBatch}
            onChange={(e) => setSelectedBatch(e.target.value as typeof selectedBatch)}
            className="rounded-xl border border-navy/15 bg-ivory-50 px-3 py-2 text-xs font-semibold dark:border-ivory/15 dark:bg-navy-800"
          >
            <option value="all">All batches</option>
            <option value="1">Batch 1</option>
            <option value="2">Batch 2</option>
            <option value="3">Batch 3</option>
          </select>
          {divMeta && (
            <button
              type="button"
              onClick={() => setShowOriginalSheet((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-navy/15 bg-ivory-50 px-3 py-2 text-xs font-semibold hover:bg-ivory-200 dark:border-ivory/15 dark:bg-navy-800"
            >
              <ImageIcon className="h-4 w-4 text-amber" />{' '}
              {showOriginalSheet ? 'Hide Official Sheet' : 'View Official Sheet'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowImporter((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-3 py-2 text-xs font-semibold text-ivory dark:bg-amber dark:text-navy-900"
          >
            <FileUp className="h-4 w-4" /> Import JSON
          </button>
        </div>
      </div>

      {/* Official Division Metadata Header */}
      {divMeta && (
        <SurfaceCard className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge tone="green">
                <CheckCircle2 className="h-3.5 w-3.5" /> Official NMIET Schedule
              </Badge>
              <span className="font-semibold">FE — DIV {divMeta.letter}</span>
              <span>• Class Teacher: <strong>{divMeta.classTeacher}</strong></span>
              <span>• W.E.F. {divMeta.wefDate}</span>
              <span>• {divMeta.wing}</span>
            </div>
            <span className="text-[11px] text-navy-400">
              Short Break: 10:20–10:40 AM • Lunch: 12:40–1:30 PM
            </span>
          </div>

          {showOriginalSheet && (
            <div className="overflow-hidden rounded-xl border border-navy/15 bg-ivory p-2 dark:border-ivory/15 dark:bg-navy-900">
              <img
                src={divMeta.imagePath}
                alt={`Official NMIET FE Division ${divMeta.letter} Timetable`}
                className="mx-auto max-h-[540px] w-auto rounded-lg object-contain"
              />
            </div>
          )}

          <details className="text-xs">
            <summary className="flex cursor-pointer items-center gap-1.5 font-semibold text-navy-500 hover:text-navy dark:text-campusSlate-200">
              <Users className="h-3.5 w-3.5 text-amber" /> Staff & Course Code Legend ({divMeta.staffLegend.length} courses)
            </summary>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {divMeta.staffLegend.map((st) => (
                <div
                  key={`${st.code}-${st.abbr}`}
                  className="rounded-xl border border-navy/10 bg-ivory p-2.5 dark:border-ivory/10 dark:bg-navy-900/60"
                >
                  <div className="font-mono text-[11px] font-bold text-amber-600 dark:text-amber">
                    {st.code} ({st.abbr})
                  </div>
                  <div className="font-semibold">{st.subject}</div>
                  <div className="text-[11px] text-navy-400">{st.name}</div>
                </div>
              ))}
            </div>
          </details>
        </SurfaceCard>
      )}

      {showImporter && (
        <SurfaceCard className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold">
              Import Rows for Section {activeDivision?.name} {selectedBatch !== 'all' && `• Batch ${selectedBatch}`}
            </h2>
            <Badge tone={canVerifyOfficial ? 'green' : 'amber'}>
              {canVerifyOfficial ? 'Authorized to Verify Official' : 'Imports as Personal Draft'}
            </Badge>
          </div>
          <textarea
            rows={7}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            className="w-full rounded-xl border border-navy/15 bg-ivory p-3 font-mono text-xs dark:border-ivory/15 dark:bg-navy-900"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleImport}
              className="rounded-xl bg-campusGreen px-4 py-2 text-xs font-semibold text-ivory"
            >
              Import Schedule
            </button>
            <button
              type="button"
              onClick={() => setShowImporter(false)}
              className="rounded-xl border border-navy/15 px-4 py-2 text-xs"
            >
              Close
            </button>
          </div>
        </SurfaceCard>
      )}

      {/* View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {(['weekly', 'daily'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewMode(m)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold capitalize ${
                viewMode === m
                  ? 'bg-navy text-ivory dark:bg-amber dark:text-navy-900'
                  : 'border border-navy/10 bg-ivory-50 dark:border-ivory/10 dark:bg-navy-800'
              }`}
            >
              {m} View
            </button>
          ))}
        </div>
        {viewMode === 'daily' && (
          <div className="flex gap-1.5">
            {DAYS.slice(0, 5).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDay(d)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  selectedDay === d ? 'bg-amber text-navy-900' : 'bg-ivory-50 dark:bg-navy-800'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Timetable Grid */}
      {divisionEntries.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-6 w-6 text-amber" />}
          title={`No timetable rows for Division ${activeDivision?.name ?? ''}`}
          description="Choose a different batch or import timetable rows for this section and batch."
        />
      ) : (
        <div className={`grid gap-4 ${viewMode === 'weekly' ? 'md:grid-cols-2 lg:grid-cols-5' : 'grid-cols-1'}`}>
          {(viewMode === 'weekly' ? DAYS.slice(0, 5) : [selectedDay]).map((day) => {
            const entries = divisionEntries.filter((e) => e.day === day);
            return (
              <SurfaceCard key={day} className="space-y-2.5 p-4">
                <div className="font-display text-sm font-bold">{day}</div>
                {entries.length === 0 ? (
                  <p className="text-xs text-navy-400">No lectures scheduled.</p>
                ) : (
                  entries.map((e) => (
                    <div
                      key={e.id}
                      className={`rounded-xl border p-2.5 text-xs ${
                        e.sessionType === 'Lab'
                          ? 'border-amber/30 bg-amber/5 dark:bg-amber/10'
                          : e.sessionType === 'Tutorial'
                            ? 'border-campusGreen/25 bg-campusGreen/5 dark:bg-campusGreen/10'
                            : 'border-navy/10 bg-ivory dark:border-ivory/10 dark:bg-navy-900/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[11px] font-semibold text-amber-600 dark:text-amber">
                          {e.startTime}–{e.endTime}
                        </span>
                        <Badge tone={e.sessionType === 'Lab' ? 'amber' : e.sessionType === 'Tutorial' ? 'green' : 'navy'}>
                          {e.sessionType}
                        </Badge>
                      </div>
                      <div className="mt-1 font-semibold leading-snug">{e.subjectName}</div>
                      <div className="mt-0.5 text-[11px] text-navy-400">
                        {e.facultyName} • Room {e.classroom}
                      </div>
                    </div>
                  ))
                )}
              </SurfaceCard>
            );
          })}
        </div>
      )}

      {/* Attendance Summary + Exams & Holidays */}
      <div className="grid gap-5 lg:grid-cols-2">
        <SurfaceCard className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold">Attendance Summary (Student-Maintained)</h2>
            <Badge tone={summary.isShortage ? 'red' : 'green'}>{summary.percentage}%</Badge>
          </div>
          {summary.subjectSummaries.map((s) => (
            <div key={s.subject.id} className="flex items-center justify-between text-xs">
              <span>{s.subject.name}</span>
              <span className={s.isShortage ? 'font-bold text-red-600' : 'font-semibold text-campusGreen'}>
                {s.attended}/{s.total} ({s.percentage}%)
              </span>
            </div>
          ))}
        </SurfaceCard>

        <SurfaceCard className="space-y-3">
          <h2 className="font-display text-base font-bold">Upcoming Exams, Holidays & Deadlines</h2>
          {state.academicCalendar
            .filter((c) => c.collegeId === collegeId)
            .map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-xl border border-navy/10 bg-ivory px-3 py-2 text-xs dark:border-ivory/10 dark:bg-navy-900/60"
              >
                <span className="font-semibold">{c.title}</span>
                <Badge tone={c.type === 'exam' ? 'amber' : 'green'}>{formatShortDate(c.date)}</Badge>
              </div>
            ))}
        </SurfaceCard>
      </div>
    </PageTransition>
  );
};
