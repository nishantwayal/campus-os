import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  FileText,
  Flag,
  HelpCircle,
  History,
  Plus,
  Search,
  ThumbsUp,
  Upload,
  X,
} from 'lucide-react';
import { useCampus } from '@/app/CampusContext';
import { Badge, EmptyState, PageTransition, SurfaceCard } from '@/components/ui/MotionPrimitives';
import { formatShortDate, hasAnyRole, hasCampusAccess, validateUploadFile } from '@/lib/utils';
import { summarizeOverallAttendance } from '@/services/attendanceService';
import type { AcademicResourceType, AssignmentStatus } from '@/types/campus';

const RESOURCE_TYPE_LABELS: Record<AcademicResourceType, string> = {
  pdf_notes: 'PDF Notes',
  handwritten_notes: 'Handwritten Notes',
  pyq: 'Previous Year Questions',
  sample_paper: 'Sample Papers',
  solved_assignment: 'Solved Assignments',
  practical_file: 'Practical Files',
  lab_manual: 'Lab Manuals',
  study_guide: 'Study Guides',
};

export const AcademicHubPage: React.FC = () => {
  const {
    currentUser,
    activeCollege,
    state,
    markAttendance,
    editAttendanceRecord,
    createAssignment,
    submitAssignment,
    reviewSubmission,
    uploadAcademicResource,
    voteHelpfulResource,
    requestMissingResource,
    reportItem,
    pushToast,
  } = useCampus();

  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'overview';
  const [activeTab, setActiveTab] = useState<string>(initialTab);

  const collegeId = currentUser?.collegeId;
  const isVerified = hasCampusAccess(currentUser);
  const isFaculty = currentUser ? hasAnyRole(currentUser.roles, ['faculty', 'super_admin']) : false;

  // Hierarchy Filters
  const branches = useMemo(
    () => state.branches.filter((b) => b.collegeId === collegeId),
    [collegeId, state.branches],
  );
  const semesters = useMemo(
    () => state.semesters.filter((s) => s.collegeId === collegeId),
    [collegeId, state.semesters],
  );

  const [selectedBranchId, setSelectedBranchId] = useState(
    currentUser?.branchId ?? branches[0]?.id ?? '',
  );
  const [selectedSemesterId, setSelectedSemesterId] = useState(
    currentUser?.semesterId ?? semesters[0]?.id ?? '',
  );

  const divisions = useMemo(
    () =>
      state.divisions.filter(
        (d) =>
          d.collegeId === collegeId &&
          d.branchId === selectedBranchId &&
          d.semesterId === selectedSemesterId,
      ),
    [collegeId, selectedBranchId, selectedSemesterId, state.divisions],
  );
  const [selectedDivisionId, setSelectedDivisionId] = useState(
    currentUser?.divisionId ?? divisions[0]?.id ?? '',
  );

  const subjects = useMemo(
    () =>
      state.subjects.filter(
        (s) =>
          s.collegeId === collegeId &&
          (!selectedBranchId || s.branchId === selectedBranchId) &&
          (!selectedSemesterId || s.semesterId === selectedSemesterId),
      ),
    [collegeId, selectedBranchId, selectedSemesterId, state.subjects],
  );

  const [selectedSubjectId, setSelectedSubjectId] = useState(
    searchParams.get('subject') || subjects[0]?.id || '',
  );

  const activeSubject = subjects.find((s) => s.id === selectedSubjectId) ?? subjects[0] ?? null;

  // Attendance state
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attSlot, setAttSlot] = useState('Slot 1');
  const [targetThreshold, setTargetThreshold] = useState(activeCollege?.attendanceThreshold ?? 75);

  const userAttendance = useMemo(() => {
    if (!currentUser || !collegeId) return [];
    return state.attendanceRecords.filter(
      (r) => r.collegeId === collegeId && r.userId === currentUser.id,
    );
  }, [collegeId, currentUser, state.attendanceRecords]);

  const attendanceSummary = useMemo(
    () => summarizeOverallAttendance(subjects, userAttendance, targetThreshold),
    [subjects, targetThreshold, userAttendance],
  );

  const subjectAttendanceLogs = useMemo(
    () =>
      userAttendance.filter(
        (r) => !activeSubject || r.subjectId === activeSubject.id,
      ),
    [activeSubject, userAttendance],
  );

  // Assignments state
  const [asgTitle, setAsgTitle] = useState('');
  const [asgDesc, setAsgDesc] = useState('');
  const [asgDeadline, setAsgDeadline] = useState('2026-12-20');
  const [asgSourceType, setAsgSourceType] = useState<'faculty_posted' | 'student_shared'>(
    isFaculty ? 'faculty_posted' : 'student_shared',
  );
  const [submitTargetId, setSubmitTargetId] = useState<string | null>(null);
  const [submitFileName, setSubmitFileName] = useState('');
  const [submitNotes, setSubmitNotes] = useState('');
  const [reviewFeedbackMap, setReviewFeedbackMap] = useState<Record<string, string>>({});

  // Resources state
  const [resSearch, setResSearch] = useState('');
  const [resTypeFilter, setResTypeFilter] = useState<AcademicResourceType | 'all'>('all');
  const [resYearFilter, setResYearFilter] = useState<string>('all');
  const [resTitle, setResTitle] = useState('');
  const [resDesc, setResDesc] = useState('');
  const [resType, setResType] = useState<AcademicResourceType>('pdf_notes');
  const [resYear, setResYear] = useState('2026-27');
  const [resFileName, setResFileName] = useState('');
  const [previewResourceId, setPreviewResourceId] = useState<string | null>(null);
  const [reqTitle, setReqTitle] = useState('');

  if (!isVerified || !collegeId) {
    return (
      <EmptyState
        icon={<BookOpen className="h-6 w-6 text-amber" />}
        title="Academic Hub Locked"
        description="Choose your college, branch, semester and division in Profile to access subjects, attendance, assignments and notes. Student proof is not required."
      />
    );
  }

  const scopedAssignments = state.assignments.filter(
    (a) =>
      a.collegeId === collegeId &&
      (!activeSubject || a.subjectId === activeSubject.id),
  );

  const scopedResources = state.resources.filter((r) => {
    if (r.collegeId !== collegeId) return false;
    if (activeSubject && r.subjectId !== activeSubject.id && activeTab !== 'resources') return false;
    if (resTypeFilter !== 'all' && r.resourceType !== resTypeFilter) return false;
    if (resYearFilter !== 'all' && r.academicYear !== resYearFilter) return false;
    if (
      resSearch.trim() &&
      !r.title.toLowerCase().includes(resSearch.toLowerCase()) &&
      !r.description.toLowerCase().includes(resSearch.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const handleCreateAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubject) return;
    const res = createAssignment({
      branchId: selectedBranchId || activeSubject.branchId,
      semesterId: selectedSemesterId || activeSubject.semesterId,
      divisionId: selectedDivisionId || null,
      subjectId: activeSubject.id,
      title: asgTitle,
      description: asgDesc,
      deadline: new Date(asgDeadline).toISOString(),
      sourceType: isFaculty ? asgSourceType : 'student_shared',
      maxMarks: isFaculty && asgSourceType === 'faculty_posted' ? 20 : undefined,
    });
    if (!res.ok) {
      pushToast({ type: 'error', title: 'Action blocked', description: res.error });
      return;
    }
    setAsgTitle('');
    setAsgDesc('');
  };

  const handleResourceFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validation = validateUploadFile(file, {
      maxMb: 15,
      allowedTypes: ['pdf', 'png', 'jpeg', 'jpg'],
    });
    if (!validation.valid) {
      pushToast({ type: 'error', title: 'Invalid file', description: validation.error });
      return;
    }
    setResFileName(file.name);
  };

  const handleSubmissionFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validation = validateUploadFile(file, {
      maxMb: 15,
      allowedTypes: ['pdf', 'png', 'jpeg', 'jpg'],
    });
    if (!validation.valid) {
      pushToast({ type: 'error', title: 'Invalid submission file', description: validation.error });
      return;
    }
    setSubmitFileName(file.name);
  };

  const getAssignmentStatus = (assignmentId: string, deadline: string): AssignmentStatus => {
    const sub = state.submissions.find(
      (s) => s.assignmentId === assignmentId && s.studentId === currentUser?.id,
    );
    if (sub) return sub.status;
    return new Date(deadline).getTime() < Date.now() ? 'overdue' : 'pending';
  };

  const previewResource = state.resources.find((r) => r.id === previewResourceId);

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Academic Hub</h1>
          <p className="text-sm text-navy-400 dark:text-campusSlate-300">
            {activeCollege?.shortName} → Branch → Semester → Division → Subject Workspace
          </p>
        </div>
        <Badge tone="navy">{activeCollege?.name}</Badge>
      </div>

      {/* Hierarchy Selector */}
      <SurfaceCard className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase text-navy-400">Branch</label>
          <select
            value={selectedBranchId}
            onChange={(e) => {
              setSelectedBranchId(e.target.value);
              setSelectedSubjectId('');
            }}
            className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs font-medium dark:border-ivory/15 dark:bg-navy-900"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} — {b.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase text-navy-400">Semester</label>
          <select
            value={selectedSemesterId}
            onChange={(e) => {
              setSelectedSemesterId(e.target.value);
              setSelectedSubjectId('');
            }}
            className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs font-medium dark:border-ivory/15 dark:bg-navy-900"
          >
            {semesters.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase text-navy-400">Division</label>
          <select
            value={selectedDivisionId}
            onChange={(e) => setSelectedDivisionId(e.target.value)}
            className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs font-medium dark:border-ivory/15 dark:bg-navy-900"
          >
            {divisions.length === 0 ? (
              <option value="">All Divisions</option>
            ) : (
              divisions.map((d) => (
                <option key={d.id} value={d.id}>
                  Division {d.name}
                </option>
              ))
            )}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase text-navy-400">Subject Workspace</label>
          <select
            value={activeSubject?.id ?? ''}
            onChange={(e) => setSelectedSubjectId(e.target.value)}
            className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs font-medium dark:border-ivory/15 dark:bg-navy-900"
          >
            {subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.code} — {sub.name}
              </option>
            ))}
          </select>
        </div>
      </SurfaceCard>

      {/* Workspace Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'attendance', label: 'Attendance' },
          { id: 'assignments', label: 'Assignments' },
          { id: 'resources', label: 'Notes & Library' },
          { id: 'announcements', label: 'Announcements' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === tab.id
                ? 'bg-navy text-ivory shadow-sm dark:bg-amber dark:text-navy-900'
                : 'border border-navy/10 bg-ivory-50 text-navy-500 hover:bg-ivory-200 dark:border-ivory/10 dark:bg-navy-800 dark:text-campusSlate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="grid gap-5 lg:grid-cols-3">
          <SurfaceCard className="lg:col-span-2 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <Badge tone="amber">{activeSubject?.code ?? 'ALL'}</Badge>
                <h2 className="mt-2 font-display text-xl font-bold">
                  {activeSubject?.name ?? 'Select a Subject'}
                </h2>
                <p className="text-xs text-navy-400 dark:text-campusSlate-300">
                  Department: {activeSubject?.department ?? 'Engineering'} • Credits:{' '}
                  {activeSubject?.credits ?? 4}
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-navy/10 bg-ivory p-3 dark:border-ivory/10 dark:bg-navy-900/60">
                <div className="text-[11px] text-navy-400">Overall Attendance</div>
                <div className="mt-1 font-display text-2xl font-bold">{attendanceSummary.percentage}%</div>
                <div className="text-[11px] text-campusGreen">Student-Maintained</div>
              </div>
              <div className="rounded-xl border border-navy/10 bg-ivory p-3 dark:border-ivory/10 dark:bg-navy-900/60">
                <div className="text-[11px] text-navy-400">Subject Assignments</div>
                <div className="mt-1 font-display text-2xl font-bold">{scopedAssignments.length}</div>
                <div className="text-[11px] text-navy-400">Faculty & Student Shared</div>
              </div>
              <div className="rounded-xl border border-navy/10 bg-ivory p-3 dark:border-ivory/10 dark:bg-navy-900/60">
                <div className="text-[11px] text-navy-400">Library Resources</div>
                <div className="mt-1 font-display text-2xl font-bold">{scopedResources.length}</div>
                <div className="text-[11px] text-navy-400">Notes, PYQs & Manuals</div>
              </div>
            </div>
          </SurfaceCard>

          <SurfaceCard className="space-y-3">
            <h3 className="font-display text-sm font-bold">Subject-Wise Attendance</h3>
            {attendanceSummary.subjectSummaries.map((s) => (
              <div key={s.subject.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate font-medium">{s.subject.name}</span>
                  <span className={s.isShortage ? 'font-bold text-red-600' : 'font-bold text-campusGreen'}>
                    {s.percentage}%
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-navy/10 dark:bg-ivory/10">
                  <div
                    className={`h-full rounded-full ${s.isShortage ? 'bg-red-500' : 'bg-campusGreen'}`}
                    style={{ width: `${Math.min(100, s.percentage)}%` }}
                  />
                </div>
              </div>
            ))}
          </SurfaceCard>
        </div>
      )}

      {/* ATTENDANCE */}
      {activeTab === 'attendance' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber/30 bg-amber/10 px-4 py-3 text-xs">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-300" />
              <span>
                <strong>Student-Maintained Records:</strong> Manual logs help you plan attendance targets
                and are <strong>not</strong> official college attendance.
              </span>
            </div>
            <label className="flex items-center gap-2 font-semibold">
              Target %:
              <input
                type="number"
                min={50}
                max={95}
                value={targetThreshold}
                onChange={(e) => setTargetThreshold(Number(e.target.value) || 75)}
                className="w-16 rounded-lg border border-navy/20 bg-ivory px-2 py-1 text-center dark:bg-navy-900"
              />
            </label>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            {/* Mark Attendance Form */}
            <SurfaceCard className="space-y-4 lg:col-span-5">
              <h2 className="font-display text-base font-bold">Log Lecture Attendance</h2>
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Subject</label>
                  <select
                    value={activeSubject?.id ?? ''}
                    onChange={(e) => setSelectedSubjectId(e.target.value)}
                    className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} — {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Date</label>
                    <input
                      type="date"
                      value={attDate}
                      onChange={(e) => setAttDate(e.target.value)}
                      className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Slot</label>
                    <input
                      type="text"
                      value={attSlot}
                      onChange={(e) => setAttSlot(e.target.value)}
                      placeholder="Slot 1 / Lab"
                      className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    disabled={!activeSubject}
                    onClick={() =>
                      activeSubject &&
                      markAttendance({
                        subjectId: activeSubject.id,
                        date: attDate,
                        slotLabel: attSlot,
                        status: 'present',
                      })
                    }
                    className="flex items-center justify-center gap-2 rounded-xl bg-campusGreen px-4 py-2.5 text-xs font-semibold text-ivory hover:bg-campusGreen-600"
                  >
                    <Check className="h-4 w-4" /> Mark Present
                  </button>
                  <button
                    type="button"
                    disabled={!activeSubject}
                    onClick={() =>
                      activeSubject &&
                      markAttendance({
                        subjectId: activeSubject.id,
                        date: attDate,
                        slotLabel: attSlot,
                        status: 'absent',
                      })
                    }
                    className="flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-ivory hover:bg-red-700"
                  >
                    <X className="h-4 w-4" /> Mark Absent
                  </button>
                </div>
              </div>
            </SurfaceCard>

            {/* Subject Cards & Calculator */}
            <SurfaceCard className="space-y-3 lg:col-span-7">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold">Subject Analytics & Target Planner</h2>
                <span className="text-xs font-semibold">
                  Overall: {attendanceSummary.percentage}% ({attendanceSummary.attended}/{attendanceSummary.total})
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {attendanceSummary.subjectSummaries.map((s) => (
                  <div
                    key={s.subject.id}
                    className="rounded-xl border border-navy/10 bg-ivory p-3 dark:border-ivory/10 dark:bg-navy-900/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold">{s.subject.name}</span>
                      <Badge tone={s.isShortage ? 'red' : 'green'}>{s.percentage}%</Badge>
                    </div>
                    <div className="mt-1 text-[11px] text-navy-400">
                      Attended {s.attended} of {s.total} lectures
                    </div>
                    <div className="mt-2 text-[11px] font-medium">
                      {s.isShortage ? (
                        <span className="text-red-600 dark:text-red-300">
                          Shortage alert: Attend next {s.classesNeededToReachTarget} lecture(s) to hit {targetThreshold}%.
                        </span>
                      ) : (
                        <span className="text-campusGreen">
                          Buffer: You can miss {s.safeToMissCount} lecture(s) and stay ≥ {targetThreshold}%.
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </SurfaceCard>
          </div>

          {/* Attendance History + Audit Trail */}
          <SurfaceCard>
            <h2 className="mb-3 flex items-center gap-2 font-display text-base font-bold">
              <History className="h-4 w-4 text-amber" /> Date-Wise Records & Audit History
            </h2>
            <div className="space-y-2">
              {subjectAttendanceLogs.map((rec) => {
                const sub = state.subjects.find((s) => s.id === rec.subjectId);
                return (
                  <div
                    key={rec.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy/10 bg-ivory px-3.5 py-2.5 text-xs dark:border-ivory/10 dark:bg-navy-900/60"
                  >
                    <div>
                      <span className="font-semibold">{sub?.code ?? 'SUB'}</span> •{' '}
                      <span className="font-mono">{rec.date}</span> • {rec.slotLabel}
                      <div className="mt-0.5 text-[11px] text-navy-400">
                        Audit entries: {rec.auditHistory.length} • Source: Student-Maintained
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={rec.status === 'present' ? 'green' : 'red'}>
                        {rec.status.toUpperCase()}
                      </Badge>
                      <button
                        type="button"
                        onClick={() =>
                          editAttendanceRecord(
                            rec.id,
                            rec.status === 'present' ? 'absent' : 'present',
                            'Student correction',
                          )
                        }
                        className="rounded-lg border border-navy/15 px-2.5 py-1 text-[11px] font-semibold hover:bg-navy/5 dark:border-ivory/15"
                      >
                        Toggle
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </SurfaceCard>
        </div>
      )}

      {/* ASSIGNMENTS */}
      {activeTab === 'assignments' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <SurfaceCard className="space-y-4 lg:col-span-4">
            <h2 className="flex items-center gap-2 font-display text-base font-bold">
              <Plus className="h-4 w-4 text-amber" />
              {isFaculty ? 'Post Official / Reference Assignment' : 'Share Student Reference Assignment'}
            </h2>
            <form onSubmit={handleCreateAssignment} className="space-y-3">
              {isFaculty && (
                <div>
                  <label className="mb-1 block text-xs font-semibold">Assignment Type</label>
                  <select
                    value={asgSourceType}
                    onChange={(e) =>
                      setAsgSourceType(e.target.value as 'faculty_posted' | 'student_shared')
                    }
                    className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                  >
                    <option value="faculty_posted">Faculty Posted (Official)</option>
                    <option value="student_shared">Student Shared (Reference)</option>
                  </select>
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold">Title</label>
                <input
                  type="text"
                  value={asgTitle}
                  onChange={(e) => setAsgTitle(e.target.value)}
                  placeholder="e.g. Unit 3 Solved Problems"
                  className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Instructions</label>
                <textarea
                  rows={3}
                  value={asgDesc}
                  onChange={(e) => setAsgDesc(e.target.value)}
                  placeholder="Instructions or reference notes..."
                  className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Target / Deadline Date</label>
                <input
                  type="date"
                  value={asgDeadline}
                  onChange={(e) => setAsgDeadline(e.target.value)}
                  className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                  required
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-ivory hover:bg-navy-600 dark:bg-amber dark:text-navy-900"
              >
                {isFaculty && asgSourceType === 'faculty_posted'
                  ? 'Publish Official Assignment'
                  : 'Share Student Reference'}
              </button>
            </form>
          </SurfaceCard>

          <div className="space-y-4 lg:col-span-8">
            {scopedAssignments.map((asg) => {
              const status = getAssignmentStatus(asg.id, asg.deadline);
              const mySubmission = state.submissions.find(
                (s) => s.assignmentId === asg.id && s.studentId === currentUser?.id,
              );
              const allSubmissions = state.submissions.filter((s) => s.assignmentId === asg.id);

              return (
                <SurfaceCard key={asg.id} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge tone={asg.sourceType === 'faculty_posted' ? 'navy' : 'slate'}>
                        {asg.sourceType === 'faculty_posted' ? 'Faculty Posted' : 'Student Shared'}
                      </Badge>
                      <Badge
                        tone={
                          status === 'reviewed'
                            ? 'green'
                            : status === 'returned' || status === 'overdue'
                              ? 'red'
                              : status === 'submitted'
                                ? 'amber'
                                : 'slate'
                        }
                      >
                        {status.toUpperCase()}
                      </Badge>
                    </div>
                    <span className="text-xs text-navy-400">
                      Due: {formatShortDate(asg.deadline)} • By {asg.authorName}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-base font-bold">{asg.title}</h3>
                    <p className="mt-1 text-xs text-navy-500 dark:text-campusSlate-200">{asg.description}</p>
                  </div>

                  {mySubmission && (
                    <div className="rounded-xl border border-campusGreen/25 bg-campusGreen/5 p-3 text-xs">
                      <div className="font-semibold">
                        Your Submission: <span className="font-mono">{mySubmission.fileName}</span>
                      </div>
                      {mySubmission.feedback && (
                        <p className="mt-1 text-navy-500 dark:text-campusSlate-200">
                          Faculty Feedback: <strong>{mySubmission.feedback}</strong>
                        </p>
                      )}
                    </div>
                  )}

                  {!isFaculty && asg.sourceType === 'faculty_posted' && (
                    <div>
                      {submitTargetId === asg.id ? (
                        <div className="space-y-2 rounded-xl border border-navy/10 bg-ivory p-3 dark:border-ivory/10 dark:bg-navy-900/60">
                          <input
                            type="file"
                            accept=".pdf,.png,.jpg,.jpeg"
                            onChange={handleSubmissionFilePick}
                            className="block w-full text-xs"
                          />
                          <input
                            type="text"
                            value={submitFileName}
                            onChange={(e) => setSubmitFileName(e.target.value)}
                            placeholder="Selected file name (e.g. Lab2_Submission.pdf)"
                            className="w-full rounded-lg border border-navy/15 bg-ivory-50 px-3 py-1.5 text-xs dark:bg-navy-800"
                          />
                          <input
                            type="text"
                            value={submitNotes}
                            onChange={(e) => setSubmitNotes(e.target.value)}
                            placeholder="Submission notes for faculty"
                            className="w-full rounded-lg border border-navy/15 bg-ivory-50 px-3 py-1.5 text-xs dark:bg-navy-800"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                if (!submitFileName.trim()) return;
                                submitAssignment({
                                  assignmentId: asg.id,
                                  fileName: submitFileName,
                                  fileSizeKb: 380,
                                  notes: submitNotes,
                                });
                                setSubmitTargetId(null);
                                setSubmitFileName('');
                                setSubmitNotes('');
                              }}
                              className="rounded-lg bg-campusGreen px-3 py-1.5 text-xs font-semibold text-ivory"
                            >
                              Upload & Submit
                            </button>
                            <button
                              type="button"
                              onClick={() => setSubmitTargetId(null)}
                              className="rounded-lg border border-navy/15 px-3 py-1.5 text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSubmitTargetId(asg.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-3 py-1.5 text-xs font-semibold text-ivory dark:bg-amber dark:text-navy-900"
                        >
                          <Upload className="h-3.5 w-3.5" /> {mySubmission ? 'Resubmit Work' : 'Submit Assignment'}
                        </button>
                      )}
                    </div>
                  )}

                  {isFaculty && allSubmissions.length > 0 && (
                    <div className="space-y-2 border-t border-navy/10 pt-3 dark:border-ivory/10">
                      <div className="text-xs font-bold">Student Submissions ({allSubmissions.length})</div>
                      {allSubmissions.map((sub) => (
                        <div
                          key={sub.id}
                          className="space-y-2 rounded-xl border border-navy/10 bg-ivory p-3 text-xs dark:border-ivory/10 dark:bg-navy-900/60"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold">
                              {sub.studentName} • <span className="font-mono">{sub.fileName}</span>
                            </span>
                            <Badge tone={sub.status === 'reviewed' ? 'green' : 'amber'}>{sub.status}</Badge>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <input
                              type="text"
                              value={reviewFeedbackMap[sub.id] ?? ''}
                              onChange={(e) =>
                                setReviewFeedbackMap((prev) => ({ ...prev, [sub.id]: e.target.value }))
                              }
                              placeholder="Write faculty feedback..."
                              className="min-w-[200px] flex-1 rounded-lg border border-navy/15 bg-ivory-50 px-2.5 py-1.5 text-xs dark:bg-navy-800"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                reviewSubmission(
                                  sub.id,
                                  'reviewed',
                                  reviewFeedbackMap[sub.id] || 'Good work, approved.',
                                  18,
                                )
                              }
                              className="rounded-lg bg-campusGreen px-3 py-1.5 font-semibold text-ivory"
                            >
                              Mark Reviewed
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                reviewSubmission(
                                  sub.id,
                                  'returned',
                                  reviewFeedbackMap[sub.id] || 'Please fix formatting and re-upload.',
                                )
                              }
                              className="rounded-lg bg-amber px-3 py-1.5 font-semibold text-navy-900"
                            >
                              Return for Corrections
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </SurfaceCard>
              );
            })}
          </div>
        </div>
      )}

      {/* NOTES & RESOURCE LIBRARY */}
      {activeTab === 'resources' && (
        <div className="space-y-5">
          <SurfaceCard className="grid gap-3 sm:grid-cols-4">
            <div className="sm:col-span-2 flex items-center gap-2 rounded-xl border border-navy/15 bg-ivory px-3 py-2 dark:border-ivory/15 dark:bg-navy-900">
              <Search className="h-4 w-4 text-navy-400" />
              <input
                type="search"
                value={resSearch}
                onChange={(e) => setResSearch(e.target.value)}
                placeholder="Search notes, PYQs, lab manuals..."
                className="w-full bg-transparent text-xs outline-none"
              />
            </div>
            <select
              value={resTypeFilter}
              onChange={(e) => setResTypeFilter(e.target.value as AcademicResourceType | 'all')}
              className="rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
            >
              <option value="all">All Resource Types</option>
              {Object.entries(RESOURCE_TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
            <select
              value={resYearFilter}
              onChange={(e) => setResYearFilter(e.target.value)}
              className="rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
            >
              <option value="all">All Years</option>
              <option value="2026-27">2026-27</option>
              <option value="2025-26">2025-26</option>
              <option value="2024-25">2024-25</option>
            </select>
          </SurfaceCard>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Upload & Request */}
            <div className="space-y-4 lg:col-span-4">
              <SurfaceCard className="space-y-3">
                <h2 className="flex items-center gap-2 font-display text-base font-bold">
                  <Upload className="h-4 w-4 text-amber" /> Upload Notes / Resource
                </h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!activeSubject) return;
                    uploadAcademicResource({
                      branchId: selectedBranchId || activeSubject.branchId,
                      semesterId: selectedSemesterId || activeSubject.semesterId,
                      subjectId: activeSubject.id,
                      title: resTitle,
                      description: resDesc,
                      resourceType: resType,
                      academicYear: resYear,
                      fileName: resFileName || `${resTitle.slice(0, 18).replace(/\s+/g, '_')}.pdf`,
                      fileSizeLabel: '1.4 MB',
                    });
                    setResTitle('');
                    setResDesc('');
                    setResFileName('');
                  }}
                  className="space-y-2.5"
                >
                  <input
                    type="text"
                    value={resTitle}
                    onChange={(e) => setResTitle(e.target.value)}
                    placeholder="Resource title"
                    className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                    required
                  />
                  <select
                    value={resType}
                    onChange={(e) => setResType(e.target.value as AcademicResourceType)}
                    className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                  >
                    {Object.entries(RESOURCE_TYPE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={resYear}
                    onChange={(e) => setResYear(e.target.value)}
                    placeholder="Academic Year (e.g. 2026-27)"
                    className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                  />
                  <textarea
                    rows={2}
                    value={resDesc}
                    onChange={(e) => setResDesc(e.target.value)}
                    placeholder="Short summary of units covered"
                    className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                    required
                  />
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    onChange={handleResourceFilePick}
                    className="block w-full text-xs"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-ivory dark:bg-amber dark:text-navy-900"
                  >
                    Upload to Library
                  </button>
                </form>
              </SurfaceCard>

              <SurfaceCard className="space-y-3">
                <h3 className="flex items-center gap-2 font-display text-sm font-bold">
                  <HelpCircle className="h-4 w-4 text-campusGreen" /> Request Missing Resource
                </h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={reqTitle}
                    onChange={(e) => setReqTitle(e.target.value)}
                    placeholder="e.g. Unit 5 PYQ solutions"
                    className="flex-1 rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!reqTitle.trim() || !activeSubject) return;
                      requestMissingResource({
                        subjectId: activeSubject.id,
                        title: reqTitle,
                        resourceType: 'pyq',
                      });
                      setReqTitle('');
                    }}
                    className="rounded-xl bg-campusGreen px-3 py-2 text-xs font-semibold text-ivory"
                  >
                    Request
                  </button>
                </div>
                <div className="space-y-1.5">
                  {state.resourceRequests
                    .filter((rq) => rq.collegeId === collegeId)
                    .map((rq) => (
                      <div
                        key={rq.id}
                        className="rounded-lg border border-navy/10 bg-ivory p-2 text-xs dark:border-ivory/10 dark:bg-navy-900/60"
                      >
                        <div className="font-semibold">{rq.title}</div>
                        <div className="text-[11px] text-navy-400">
                          Requested by {rq.requestedByName} • {rq.upvotes} upvotes
                        </div>
                      </div>
                    ))}
                </div>
              </SurfaceCard>
            </div>

            {/* Resource Cards */}
            <div className="space-y-3 lg:col-span-8">
              {scopedResources.length === 0 ? (
                <EmptyState
                  icon={<FileText className="h-6 w-6" />}
                  title="No matching resources yet"
                  description="Try clearing filters or upload the first notes/PYQ pack for this subject."
                />
              ) : (
                scopedResources.map((r) => (
                  <SurfaceCard key={r.id} className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge tone="amber">{RESOURCE_TYPE_LABELS[r.resourceType]}</Badge>
                        <Badge tone="slate">{r.academicYear}</Badge>
                      </div>
                      <span className="text-xs text-navy-400">
                        ★ {r.rating} • {r.fileSizeLabel}
                      </span>
                    </div>
                    <div>
                      <h3 className="font-display text-base font-bold">{r.title}</h3>
                      <p className="mt-1 text-xs text-navy-500 dark:text-campusSlate-200">{r.description}</p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-navy/10 pt-2.5 text-xs dark:border-ivory/10">
                      <span className="text-navy-400">
                        Uploaded by <strong>{r.uploadedByName}</strong> • <span className="font-mono">{r.fileName}</span>
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewResourceId(r.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-navy/15 px-2.5 py-1 hover:bg-navy/5 dark:border-ivory/15"
                        >
                          <Eye className="h-3.5 w-3.5" /> Preview
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            pushToast({
                              type: 'success',
                              title: `Downloading ${r.fileName}`,
                              description: 'Protected signed URL verified for your college.',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-navy px-2.5 py-1 font-semibold text-ivory dark:bg-amber dark:text-navy-900"
                        >
                          <Download className="h-3.5 w-3.5" /> Download
                        </button>
                        <button
                          type="button"
                          onClick={() => voteHelpfulResource(r.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-navy/15 px-2.5 py-1 hover:bg-navy/5 dark:border-ivory/15"
                        >
                          <ThumbsUp className="h-3.5 w-3.5 text-campusGreen" /> {r.helpfulVotes}
                        </button>
                        <button
                          type="button"
                          onClick={() => reportItem('resource', r.id, 'Flagged from Academic Hub')}
                          className="rounded-lg p-1 text-navy-400 hover:text-red-600"
                          aria-label="Report resource"
                        >
                          <Flag className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </SurfaceCard>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ANNOUNCEMENTS */}
      {activeTab === 'announcements' && (
        <SurfaceCard className="space-y-3">
          <h2 className="flex items-center gap-2 font-display text-base font-bold">
            <Calendar className="h-4 w-4 text-amber" /> Subject & Academic Announcements
          </h2>
          <p className="text-xs text-navy-400 dark:text-campusSlate-300">
            Official announcements are posted only by verified Faculty or Campus Administrators.
          </p>
          <div className="rounded-xl border border-navy/10 bg-ivory p-4 text-xs dark:border-ivory/10 dark:bg-navy-900/60">
            <div className="flex items-center gap-2 font-semibold text-campusGreen">
              <CheckCircle2 className="h-4 w-4" /> [Demo] Lab Submission Guidelines
            </div>
            <p className="mt-1 text-navy-500 dark:text-campusSlate-200">
              Ensure all practical PDFs include your Roll Number, Division, and Experiment Output screenshots.
            </p>
          </div>
        </SurfaceCard>
      )}

      {/* Preview Modal */}
      {previewResource && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-sm">
          <SurfaceCard className="w-full max-w-lg space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">{previewResource.title}</h3>
              <button
                type="button"
                onClick={() => setPreviewResourceId(null)}
                className="rounded-lg p-1 hover:bg-navy/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="rounded-xl border border-navy/10 bg-ivory p-6 text-center text-xs dark:border-ivory/10 dark:bg-navy-900">
              <ClipboardList className="mx-auto mb-2 h-8 w-8 text-amber" />
              <div className="font-mono font-semibold">{previewResource.fileName}</div>
              <p className="mt-2 text-navy-400">
                File preview streams via authenticated Supabase Storage signed URLs in production.
                Demo metadata: {previewResource.fileSizeLabel} • {previewResource.academicYear}.
              </p>
            </div>
          </SurfaceCard>
        </div>
      )}
    </PageTransition>
  );
};
