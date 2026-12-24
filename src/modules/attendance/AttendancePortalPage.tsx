import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  MapPin,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useCampus } from '@/app/CampusContext';
import { Badge, EmptyState, PageTransition, SurfaceCard } from '@/components/ui/MotionPrimitives';
import { supabase } from '@/lib/supabase';
import { generateId, hasCampusAccess } from '@/lib/utils';
import {
  distanceBetweenPointsMeters,
  EMPTY_LECTURE_ATTENDANCE_DATA,
  isPostLectureSurveyOpen,
  requestCurrentLocation,
  type LectureAttendanceData,
  type LectureAttendanceSession,
  type LectureCheckIn,
  type LectureSurveyQuestion,
  type LectureSurveyResponse,
} from '@/services/lectureAttendanceService';
import type { Branch, College, Division, Semester, Subject } from '@/types/campus';

const DEMO_ATTENDANCE_STORAGE_KEY = 'campus_os_lecture_attendance_v1';
const DEMO_FENCE_STORAGE_KEY = 'campus_os_attendance_fences_v1';
const MAX_SURVEY_QUESTIONS = 12;

interface JoinedName {
  full_name: string;
  enrollment_no?: string | null;
}

interface LectureSessionRow {
  id: string;
  college_id: string;
  branch_id: string;
  semester_id: string;
  division_id: string;
  subject_id: string;
  faculty_id: string;
  starts_at: string;
  ends_at: string;
  geofence_latitude: number;
  geofence_longitude: number;
  geofence_radius_m: number;
  survey_enabled: boolean;
  survey_required: boolean;
  survey_questions: unknown;
  created_at: string;
  subjects: { name?: string; code?: string } | null;
  profiles: { full_name?: string } | null;
}

interface LectureCheckInRow {
  id: string;
  session_id: string;
  college_id: string;
  student_id: string;
  status: 'pending_feedback' | 'present';
  distance_m: number;
  accuracy_m: number;
  checked_in_at: string;
  profiles: JoinedName | null;
}

interface LectureSurveyResponseRow {
  id: string;
  session_id: string;
  college_id: string;
  student_id: string;
  answers: unknown;
  submitted_at: string;
  profiles: JoinedName | null;
}

interface AttendanceRosterRow {
  session_id: string;
  division_id: string;
  student_id: string;
  student_name: string;
  enrollment_no?: string | null;
}

interface AttendanceRosterEntry {
  sessionId: string;
  divisionId: string;
  studentId: string;
  studentName: string;
  enrollmentNo?: string;
}

function isGeolocationError(error: unknown): error is GeolocationPositionError {
  return Boolean(
    error &&
    typeof error === 'object' &&
    'code' in error &&
    'message' in error,
  );
}

function localDateTimeValue(date: Date): string {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function readDemoAttendance(): LectureAttendanceData {
  try {
    const saved = localStorage.getItem(DEMO_ATTENDANCE_STORAGE_KEY);
    if (!saved) return EMPTY_LECTURE_ATTENDANCE_DATA;
    const parsed = JSON.parse(saved) as Partial<LectureAttendanceData>;
    return {
      sessions: parsed.sessions ?? [],
      checkIns: parsed.checkIns ?? [],
      surveyResponses: parsed.surveyResponses ?? [],
    };
  } catch {
    return EMPTY_LECTURE_ATTENDANCE_DATA;
  }
}

function readDemoFences(colleges: College[]): College[] {
  try {
    const saved = localStorage.getItem(DEMO_FENCE_STORAGE_KEY);
    if (!saved) return colleges;
    const overrides = JSON.parse(saved) as Record<string, Pick<College, 'attendanceLatitude' | 'attendanceLongitude' | 'attendanceRadiusM'>>;
    return colleges.map((college) => ({ ...college, ...overrides[college.id] }));
  } catch {
    return colleges;
  }
}

function mapCollege(row: Record<string, unknown>): College {
  return {
    id: String(row.id),
    name: String(row.name),
    shortName: String(row.short_name),
    slug: String(row.slug),
    city: String(row.city),
    state: String(row.state),
    domain: String(row.domain ?? ''),
    isActive: Boolean(row.is_active),
    attendanceThreshold: Number(row.attendance_threshold ?? 75),
    attendanceLatitude: row.attendance_latitude == null ? null : Number(row.attendance_latitude),
    attendanceLongitude: row.attendance_longitude == null ? null : Number(row.attendance_longitude),
    attendanceRadiusM: Number(row.attendance_radius_m ?? 100),
    logoColor: '#17243A',
  };
}

function mapQuestionRows(value: unknown): LectureSurveyQuestion[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): LectureSurveyQuestion[] => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Record<string, unknown>;
    if (
      typeof row.id !== 'string' ||
      typeof row.prompt !== 'string' ||
      !['text', 'choice', 'rating'].includes(String(row.type))
    ) {
      return [];
    }
    return [{
      id: row.id,
      prompt: row.prompt,
      type: row.type as LectureSurveyQuestion['type'],
      options: Array.isArray(row.options) ? row.options.filter((option): option is string => typeof option === 'string') : undefined,
    }];
  });
}

function mapAnswers(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  );
}

function formatLocationError(error: GeolocationPositionError): string {
  if (error.code === error.PERMISSION_DENIED) return 'Allow location access in your browser, then try again.';
  if (error.code === error.POSITION_UNAVAILABLE) return 'Your current location could not be determined.';
  if (error.code === error.TIMEOUT) return 'Location lookup timed out. Try again in a moment.';
  return 'Could not verify your location.';
}

const QuestionEditor: React.FC<{
  questions: LectureSurveyQuestion[];
  onChange: (questions: LectureSurveyQuestion[]) => void;
}> = ({ questions, onChange }) => {
  const updateQuestion = (id: string, patch: Partial<LectureSurveyQuestion>) => {
    onChange(questions.map((question) => question.id === id ? { ...question, ...patch } : question));
  };

  return (
    <div className="space-y-3">
      {questions.map((question, index) => (
        <div key={question.id} className="grid gap-2 rounded-xl border border-navy/10 p-3 md:grid-cols-[1fr_150px_auto] dark:border-ivory/10">
          <div className="space-y-2">
            <label className="sr-only" htmlFor={`survey-prompt-${question.id}`}>Question {index + 1}</label>
            <input
              id={`survey-prompt-${question.id}`}
              value={question.prompt}
              onChange={(event) => updateQuestion(question.id, { prompt: event.target.value })}
              placeholder={`Question ${index + 1}`}
              maxLength={240}
              className="w-full rounded-lg border border-navy/15 bg-ivory px-3 py-2 text-sm dark:border-ivory/15 dark:bg-navy-900"
            />
            {question.type === 'choice' && (
              <input
                aria-label={`Options for question ${index + 1}`}
                value={(question.options ?? []).join(', ')}
                onChange={(event) => updateQuestion(question.id, {
                  options: event.target.value.split(',').map((option) => option.trim()).filter(Boolean),
                })}
                placeholder="Options, separated by commas"
                className="w-full rounded-lg border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
              />
            )}
          </div>
          <select
            aria-label={`Question type ${index + 1}`}
            value={question.type}
            onChange={(event) => updateQuestion(question.id, {
              type: event.target.value as LectureSurveyQuestion['type'],
              options: event.target.value === 'choice' ? question.options ?? ['Yes', 'No'] : undefined,
            })}
            className="rounded-lg border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
          >
            <option value="text">Short answer</option>
            <option value="choice">Multiple choice</option>
            <option value="rating">1–5 rating</option>
          </select>
          <button
            type="button"
            aria-label={`Remove question ${index + 1}`}
            onClick={() => onChange(questions.filter((candidate) => candidate.id !== question.id))}
            className="inline-flex items-center justify-center rounded-lg px-2 text-red-600 hover:bg-red-500/10"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ))}
      {questions.length < MAX_SURVEY_QUESTIONS && (
        <button
          type="button"
          onClick={() => onChange([...questions, { id: generateId('q'), prompt: '', type: 'text' }])}
          className="inline-flex items-center gap-1.5 rounded-lg border border-navy/15 px-3 py-2 text-xs font-semibold hover:border-amber/60 dark:border-ivory/15"
        >
          <Plus className="h-3.5 w-3.5" /> Add question
        </button>
      )}
    </div>
  );
};

export const AttendancePortalPage: React.FC = () => {
  const {
    currentUser,
    activeRole,
    activeCollege,
    state,
    isDemoMode,
    pushToast,
  } = useCampus();
  const [data, setData] = useState<LectureAttendanceData>(readDemoAttendance);
  const [clock, setClock] = useState(() => Date.now());
  const [reportRoster, setReportRoster] = useState<AttendanceRosterEntry[]>([]);
  const [collegeOptions, setCollegeOptions] = useState<College[]>(() => readDemoFences(state.colleges));
  const [portalBranches, setPortalBranches] = useState<Branch[]>(state.branches);
  const [portalSemesters, setPortalSemesters] = useState<Semester[]>(state.semesters);
  const [portalDivisions, setPortalDivisions] = useState<Division[]>(state.divisions);
  const [portalSubjects, setPortalSubjects] = useState<Subject[]>(state.subjects);
  const [selectedCollegeId, setSelectedCollegeId] = useState(currentUser?.collegeId ?? activeCollege?.id ?? '');
  const [selectedBranchId, setSelectedBranchId] = useState(currentUser?.branchId ?? '');
  const [selectedSemesterId, setSelectedSemesterId] = useState(currentUser?.semesterId ?? '');
  const [selectedDivisionId, setSelectedDivisionId] = useState(currentUser?.divisionId ?? '');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [reportDivisionId, setReportDivisionId] = useState('all');
  const [refreshCount, setRefreshCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [checkInBusyId, setCheckInBusyId] = useState<string | null>(null);
  const [surveySessionId, setSurveySessionId] = useState<string | null>(null);
  const [surveyAnswers, setSurveyAnswers] = useState<Record<string, string>>({});
  const [editingSurveyId, setEditingSurveyId] = useState<string | null>(null);
  const [editingQuestions, setEditingQuestions] = useState<LectureSurveyQuestion[]>([]);
  const now = clock;
  const initialStart = new Date(now + 10 * 60_000);
  const initialEnd = new Date(now + 70 * 60_000);
  const [startsAt, setStartsAt] = useState(localDateTimeValue(initialStart));
  const [endsAt, setEndsAt] = useState(localDateTimeValue(initialEnd));
  const [surveyEnabled, setSurveyEnabled] = useState(false);
  const [surveyRequired, setSurveyRequired] = useState(false);
  const [surveyQuestions, setSurveyQuestions] = useState<LectureSurveyQuestion[]>([]);
  const [fenceLatitude, setFenceLatitude] = useState('');
  const [fenceLongitude, setFenceLongitude] = useState('');
  const [fenceRadius, setFenceRadius] = useState('100');
  const [sessionBusy, setSessionBusy] = useState(false);
  const [fenceBusy, setFenceBusy] = useState(false);

  const isStudent = activeRole === 'student';
  const isFaculty = activeRole === 'faculty';
  const isHod = activeRole === 'hod';
  const isSuperAdmin = activeRole === 'super_admin';
  const isInstitutionAdmin = ['hod', 'principal', 'super_admin'].includes(activeRole);
  const hasPortalAccess = Boolean(
    currentUser &&
    (isSuperAdmin || hasCampusAccess(currentUser)) &&
    (isStudent || isFaculty || isInstitutionAdmin),
  );
  const collegeId = isSuperAdmin ? selectedCollegeId : currentUser?.collegeId ?? '';
  const selectedCollege = collegeOptions.find((college) => college.id === collegeId) ?? activeCollege;

  const branches = useMemo(
    () => portalBranches.filter((branch) => branch.collegeId === collegeId),
    [collegeId, portalBranches],
  );
  const semesters = useMemo(
    () => portalSemesters.filter((semester) => semester.collegeId === collegeId),
    [collegeId, portalSemesters],
  );
  const divisions = useMemo(
    () => portalDivisions.filter((division) =>
      division.collegeId === collegeId &&
      (!selectedBranchId || division.branchId === selectedBranchId) &&
      (!selectedSemesterId || division.semesterId === selectedSemesterId),
    ),
    [collegeId, portalDivisions, selectedBranchId, selectedSemesterId],
  );
  const subjects = useMemo(
    () => portalSubjects.filter((subject) =>
      subject.collegeId === collegeId &&
      (!selectedBranchId || subject.branchId === selectedBranchId) &&
      (!selectedSemesterId || subject.semesterId === selectedSemesterId),
    ),
    [collegeId, portalSubjects, selectedBranchId, selectedSemesterId],
  );

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (isDemoMode) {
      const overrides: Record<string, Pick<College, 'attendanceLatitude' | 'attendanceLongitude' | 'attendanceRadiusM'>> = {};
      for (const college of collegeOptions) {
        if (college.attendanceLatitude != null && college.attendanceLongitude != null) {
          overrides[college.id] = {
            attendanceLatitude: college.attendanceLatitude,
            attendanceLongitude: college.attendanceLongitude,
            attendanceRadiusM: college.attendanceRadiusM ?? 100,
          };
        }
      }
      localStorage.setItem(DEMO_FENCE_STORAGE_KEY, JSON.stringify(overrides));
    }
  }, [collegeOptions, isDemoMode]);

  useEffect(() => {
    if (isDemoMode) {
      localStorage.setItem(DEMO_ATTENDANCE_STORAGE_KEY, JSON.stringify(data));
    }
  }, [data, isDemoMode]);

  useEffect(() => {
    const client = supabase;
    if (!client || isDemoMode) return;
    let active = true;
    const load = async () => {
      setLoading(true);
      if (isSuperAdmin) {
        const { data: rows, error } = await client
          .from('colleges')
          .select('id,name,short_name,slug,city,state,domain,is_active,attendance_threshold,attendance_latitude,attendance_longitude,attendance_radius_m')
          .eq('is_active', true)
          .order('name');
        if (!active) return;
        if (error) {
          pushToast({ type: 'error', title: 'Could not load colleges', description: error.message });
        } else {
          const mappedColleges = (rows ?? []).map((row) => mapCollege(row));
          setCollegeOptions(mappedColleges);
          if (
            mappedColleges[0] &&
            (!selectedCollegeId || !mappedColleges.some((college) => college.id === selectedCollegeId))
          ) {
            setSelectedCollegeId(mappedColleges[0].id);
          }
        }
      }

      if (!collegeId) {
        setLoading(false);
        return;
      }
      const rosterPromise = (async () => {
        if (isStudent) return { data: [] as AttendanceRosterRow[], error: null };
        const { data: rows, error } = await client.rpc('get_lecture_attendance_roster', { p_college_id: collegeId });
        return { data: (rows ?? []) as AttendanceRosterRow[], error };
      })();
      const [collegeResult, branchResult, semesterResult, divisionResult, subjectResult, sessionResult, checkInResult, surveyResult, rosterResult] = await Promise.all([
        client.from('colleges').select('id,name,short_name,slug,city,state,domain,is_active,attendance_threshold,attendance_latitude,attendance_longitude,attendance_radius_m').eq('id', collegeId).maybeSingle(),
        client.from('branches').select('id,college_id,code,name').eq('college_id', collegeId),
        client.from('semesters').select('id,college_id,number,label').eq('college_id', collegeId),
        client.from('divisions').select('id,college_id,branch_id,semester_id,name').eq('college_id', collegeId),
        client.from('subjects').select('id,college_id,branch_id,semester_id,code,name,credits,department').eq('college_id', collegeId),
        client
          .from('lecture_attendance_sessions')
          .select('*, subjects(name,code), divisions(name), profiles!lecture_attendance_sessions_faculty_id_fkey(full_name)')
          .eq('college_id', collegeId)
          .order('starts_at', { ascending: false }),
        client
          .from('lecture_check_ins')
          .select('*, profiles!lecture_check_ins_student_id_fkey(full_name,enrollment_no)')
          .eq('college_id', collegeId)
          .order('checked_in_at', { ascending: false }),
        client
          .from('lecture_survey_responses')
          .select('*, profiles!lecture_survey_responses_student_id_fkey(full_name)')
          .eq('college_id', collegeId)
          .order('submitted_at', { ascending: false }),
        rosterPromise,
      ]);
      if (!active) return;
      const firstError = collegeResult.error ?? branchResult.error ?? semesterResult.error ?? divisionResult.error ??
        subjectResult.error ?? sessionResult.error ?? checkInResult.error ?? surveyResult.error ?? rosterResult.error;
      if (firstError) {
        pushToast({ type: 'error', title: 'Could not load attendance reports', description: firstError.message });
      } else {
        const mappedCollege = collegeResult.data ? mapCollege(collegeResult.data) : null;
        if (mappedCollege) {
          setCollegeOptions((previous) => isSuperAdmin
            ? previous.map((college) => college.id === mappedCollege.id ? mappedCollege : college)
            : [mappedCollege]);
        }
        const mappedBranches: Branch[] = (branchResult.data ?? []).map((row) => ({
          id: row.id,
          collegeId: row.college_id,
          code: row.code,
          name: row.name,
        }));
        const mappedSemesters: Semester[] = (semesterResult.data ?? []).map((row) => ({
          id: row.id,
          collegeId: row.college_id,
          number: row.number,
          label: row.label,
        }));
        const mappedDivisions: Division[] = (divisionResult.data ?? []).map((row) => ({
          id: row.id,
          collegeId: row.college_id,
          branchId: row.branch_id,
          semesterId: row.semester_id,
          name: row.name,
        }));
        const mappedSubjects: Subject[] = (subjectResult.data ?? []).map((row) => ({
          id: row.id,
          collegeId: row.college_id,
          branchId: row.branch_id,
          semesterId: row.semester_id,
          code: row.code,
          name: row.name,
          credits: row.credits,
          department: row.department,
        }));
        setPortalBranches(mappedBranches);
        setPortalSemesters(mappedSemesters);
        setPortalDivisions(mappedDivisions);
        setPortalSubjects(mappedSubjects);
        const nextBranch = mappedBranches.some((branch) => branch.id === selectedBranchId)
          ? selectedBranchId
          : mappedBranches[0]?.id ?? '';
        const nextSemester = mappedSemesters.some((semester) => semester.id === selectedSemesterId)
          ? selectedSemesterId
          : mappedSemesters[0]?.id ?? '';
        setSelectedBranchId(nextBranch);
        setSelectedSemesterId(nextSemester);
        if (!mappedDivisions.some((division) => division.id === selectedDivisionId)) {
          setSelectedDivisionId(mappedDivisions.find((division) =>
            division.branchId === nextBranch && division.semesterId === nextSemester,
          )?.id ?? '');
        }
        const sessionRows = (sessionResult.data ?? []) as LectureSessionRow[];
        const checkInRows = (checkInResult.data ?? []) as LectureCheckInRow[];
        const surveyRows = (surveyResult.data ?? []) as LectureSurveyResponseRow[];
        const sessions: LectureAttendanceSession[] = sessionRows.map((row) => {
          return {
            id: String(row.id),
            collegeId: String(row.college_id),
            branchId: String(row.branch_id),
            semesterId: String(row.semester_id),
            divisionId: String(row.division_id),
            subjectId: String(row.subject_id),
            subjectName: row.subjects?.name ?? 'Subject',
            subjectCode: row.subjects?.code ?? '',
            facultyId: String(row.faculty_id),
            facultyName: row.profiles?.full_name ?? 'Faculty',
            startsAt: String(row.starts_at),
            endsAt: String(row.ends_at),
            geofenceLatitude: Number(row.geofence_latitude),
            geofenceLongitude: Number(row.geofence_longitude),
            geofenceRadiusM: Number(row.geofence_radius_m),
            surveyEnabled: Boolean(row.survey_enabled),
            surveyRequired: Boolean(row.survey_required),
            surveyQuestions: mapQuestionRows(row.survey_questions),
            createdAt: String(row.created_at),
          };
        });
        const checkIns: LectureCheckIn[] = checkInRows.map((row) => {
          return {
            id: String(row.id),
            sessionId: String(row.session_id),
            collegeId: String(row.college_id),
            studentId: String(row.student_id),
            studentName: row.profiles?.full_name,
            enrollmentNo: row.profiles?.enrollment_no ?? undefined,
            status: row.status,
            distanceM: Number(row.distance_m),
            accuracyM: Number(row.accuracy_m),
            checkedInAt: String(row.checked_in_at),
          };
        });
        const surveyResponses: LectureSurveyResponse[] = surveyRows.map((row) => {
          return {
            id: String(row.id),
            sessionId: String(row.session_id),
            collegeId: String(row.college_id),
            studentId: String(row.student_id),
            studentName: row.profiles?.full_name,
            answers: mapAnswers(row.answers),
            submittedAt: String(row.submitted_at),
          };
        });
        const mappedRoster = (rosterResult.data ?? []).map((row: AttendanceRosterRow) => ({
          sessionId: row.session_id,
          divisionId: row.division_id,
          studentId: row.student_id,
          studentName: row.student_name,
          enrollmentNo: row.enrollment_no ?? undefined,
        }));
        setData({ sessions, checkIns, surveyResponses });
        setReportRoster(mappedRoster);
      }
      setLoading(false);
    };
    void load();
    return () => {
      active = false;
    };
  }, [activeCollege, collegeId, isDemoMode, isStudent, isSuperAdmin, pushToast, refreshCount, selectedCollegeId]);

  useEffect(() => {
    setFenceLatitude(selectedCollege?.attendanceLatitude == null ? '' : String(selectedCollege.attendanceLatitude));
    setFenceLongitude(selectedCollege?.attendanceLongitude == null ? '' : String(selectedCollege.attendanceLongitude));
    setFenceRadius(String(selectedCollege?.attendanceRadiusM ?? 100));
  }, [selectedCollege]);

  const createSession = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!currentUser || !collegeId || !selectedCollege) return;
    if (selectedCollege.attendanceLatitude == null || selectedCollege.attendanceLongitude == null) {
      pushToast({ type: 'error', title: 'Campus geofence not configured', description: 'A Super Admin must set the campus location first.' });
      return;
    }
    const subject = subjects.find((candidate) => candidate.id === selectedSubjectId) ?? subjects[0];
    const start = new Date(startsAt);
    const end = new Date(endsAt);
    if (!subject || !selectedBranchId || !selectedSemesterId || !selectedDivisionId || end <= start) {
      pushToast({ type: 'error', title: 'Check lecture details', description: 'Choose a subject and section, and set an end time after the start.' });
      return;
    }
    const cleanQuestions = surveyQuestions.map((question) => ({
      ...question,
      prompt: question.prompt.trim(),
      options: question.type === 'choice' ? (question.options ?? []).filter(Boolean) : undefined,
    }));
    if (surveyEnabled && (
      cleanQuestions.length === 0 ||
      cleanQuestions.some((question) => !question.prompt || (question.type === 'choice' && (question.options?.length ?? 0) < 2))
    )) {
      pushToast({ type: 'error', title: 'Complete the survey questions', description: 'Enabled surveys need a prompt for each question and at least two choices for multiple-choice questions.' });
      return;
    }
    setSessionBusy(true);
    if (supabase && !isDemoMode) {
      const { error } = await supabase.rpc('create_lecture_attendance_session', {
        p_college_id: collegeId,
        p_branch_id: selectedBranchId,
        p_semester_id: selectedSemesterId,
        p_division_id: selectedDivisionId,
        p_subject_id: subject.id,
        p_starts_at: start.toISOString(),
        p_ends_at: end.toISOString(),
        p_survey_enabled: surveyEnabled,
        p_survey_required: surveyEnabled && surveyRequired,
        p_survey_questions: cleanQuestions,
      });
      setSessionBusy(false);
      if (error) {
        pushToast({ type: 'error', title: 'Could not create lecture', description: error.message });
        return;
      }
      setRefreshCount((value) => value + 1);
    } else {
      const newSession: LectureAttendanceSession = {
        id: generateId('lecture'),
        collegeId,
        branchId: selectedBranchId,
        semesterId: selectedSemesterId,
        divisionId: selectedDivisionId,
        subjectId: subject.id,
        subjectName: subject.name,
        subjectCode: subject.code,
        facultyId: currentUser.id,
        facultyName: currentUser.fullName,
        startsAt: start.toISOString(),
        endsAt: end.toISOString(),
        geofenceLatitude: selectedCollege.attendanceLatitude,
        geofenceLongitude: selectedCollege.attendanceLongitude,
        geofenceRadiusM: selectedCollege.attendanceRadiusM ?? 100,
        surveyEnabled,
        surveyRequired: surveyEnabled && surveyRequired,
        surveyQuestions: cleanQuestions,
        createdAt: new Date().toISOString(),
      };
      setData((previous) => ({ ...previous, sessions: [newSession, ...previous.sessions] }));
      setSessionBusy(false);
    }
    pushToast({ type: 'success', title: 'Lecture session created', description: 'Students in the selected section can check in during the lecture window.' });
  };

  const updateSurveySettings = async (
    session: LectureAttendanceSession,
    enabled: boolean,
    required: boolean,
    questions: LectureSurveyQuestion[],
  ) => {
    if (enabled && (
      questions.length === 0 ||
      questions.some((question) =>
        !question.prompt.trim() ||
        (question.type === 'choice' && (question.options?.filter(Boolean).length ?? 0) < 2),
      )
    )) {
      pushToast({ type: 'error', title: 'Survey needs valid questions', description: 'Add a prompt to each question and at least two choices to multiple-choice questions.' });
      return;
    }
    if (supabase && !isDemoMode) {
      const { error } = await supabase.rpc('update_lecture_survey_settings', {
        p_session_id: session.id,
        p_survey_enabled: enabled,
        p_survey_required: enabled && required,
        p_survey_questions: questions,
      });
      if (error) {
        pushToast({ type: 'error', title: 'Could not update survey settings', description: error.message });
        return;
      }
      setRefreshCount((value) => value + 1);
    } else {
      setData((previous) => ({
        ...previous,
        sessions: previous.sessions.map((candidate) => candidate.id === session.id
          ? { ...candidate, surveyEnabled: enabled, surveyRequired: enabled && required, surveyQuestions: questions }
          : candidate),
      }));
    }
    pushToast({ type: 'success', title: 'Survey settings updated' });
    setEditingSurveyId(null);
  };

  const checkIn = async (session: LectureAttendanceSession) => {
    if (!currentUser || !selectedCollege) return;
    if (currentUser.verificationStatus !== 'verified') {
      pushToast({ type: 'error', title: 'Verified student account required', description: 'Attendance check-in is available only to verified students.' });
      return;
    }
    setCheckInBusyId(session.id);
    try {
      const position = await requestCurrentLocation();
      const latitude = position.coords.latitude;
      const longitude = position.coords.longitude;
      const accuracy = position.coords.accuracy;
      if (supabase && !isDemoMode) {
        const { error } = await supabase.rpc('submit_lecture_check_in', {
          p_session_id: session.id,
          p_latitude: latitude,
          p_longitude: longitude,
          p_accuracy_m: accuracy,
        });
        if (error) {
          pushToast({ type: 'error', title: 'Attendance check-in denied', description: error.message });
          return;
        }
        setRefreshCount((value) => value + 1);
      } else {
        if (Date.now() < new Date(session.startsAt).getTime() - 15 * 60_000 || Date.now() > new Date(session.endsAt).getTime()) {
          pushToast({ type: 'error', title: 'Check-in window closed', description: 'Check in from 15 minutes before class until the lecture ends.' });
          return;
        }
        if (accuracy > 100) {
          pushToast({ type: 'error', title: 'Location accuracy is too low', description: 'Try again outdoors or enable precise location.' });
          return;
        }
        const distanceM = distanceBetweenPointsMeters(
          { latitude, longitude },
          { latitude: session.geofenceLatitude, longitude: session.geofenceLongitude },
        );
        if (distanceM > session.geofenceRadiusM) {
          pushToast({ type: 'error', title: 'Outside campus geofence', description: `You are approximately ${distanceM} m from the configured campus location.` });
          return;
        }
        const checkInRecord: LectureCheckIn = {
          id: generateId('checkin'),
          sessionId: session.id,
          collegeId: session.collegeId,
          studentId: currentUser.id,
          studentName: currentUser.fullName,
          enrollmentNo: currentUser.enrollmentNo,
          status: session.surveyEnabled && session.surveyRequired ? 'pending_feedback' : 'present',
          distanceM,
          accuracyM: accuracy,
          checkedInAt: new Date().toISOString(),
        };
        setData((previous) => ({ ...previous, checkIns: [checkInRecord, ...previous.checkIns] }));
      }
      pushToast({ type: 'success', title: 'Attendance recorded', description: 'Your check-in is linked to your signed-in student identity.' });
    } catch (error) {
      const message = isGeolocationError(error)
        ? formatLocationError(error)
        : error instanceof Error
          ? error.message
          : 'Could not verify your location.';
      pushToast({ type: 'error', title: 'Location verification failed', description: message });
    } finally {
      setCheckInBusyId(null);
    }
  };

  const submitSurvey = async (session: LectureAttendanceSession) => {
    if (!currentUser) return;
    if (session.surveyRequired && session.surveyQuestions.some((question) => !surveyAnswers[question.id]?.trim())) {
      pushToast({ type: 'error', title: 'Survey completion required', description: 'Answer each question before submitting.' });
      return;
    }
    if (supabase && !isDemoMode) {
      const { error } = await supabase.rpc('submit_lecture_survey', {
        p_session_id: session.id,
        p_answers: surveyAnswers,
      });
      if (error) {
        pushToast({ type: 'error', title: 'Could not submit feedback', description: error.message });
        return;
      }
      setRefreshCount((value) => value + 1);
    } else {
      if (!isPostLectureSurveyOpen(session)) {
        pushToast({ type: 'error', title: 'Survey is not open', description: 'Feedback can be submitted after the lecture ends and within 24 hours.' });
        return;
      }
      const response: LectureSurveyResponse = {
        id: generateId('survey'),
        sessionId: session.id,
        collegeId: session.collegeId,
        studentId: currentUser.id,
        studentName: currentUser.fullName,
        answers: surveyAnswers,
        submittedAt: new Date().toISOString(),
      };
      setData((previous) => ({
        ...previous,
        surveyResponses: [
          response,
          ...previous.surveyResponses.filter((item) =>
            item.sessionId !== session.id || item.studentId !== currentUser.id,
          ),
        ],
      }));
    }
    setSurveySessionId(null);
    setSurveyAnswers({});
    pushToast({ type: 'success', title: 'Feedback submitted', description: 'Your response is recorded against your student account.' });
  };

  const saveFence = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedCollege || !isSuperAdmin) return;
    const latitude = Number(fenceLatitude);
    const longitude = Number(fenceLongitude);
    const radius = Number(fenceRadius);
    if (
      !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
      !Number.isFinite(longitude) || longitude < -180 || longitude > 180 ||
      !Number.isInteger(radius) || radius < 25 || radius > 2000
    ) {
      pushToast({ type: 'error', title: 'Invalid geofence', description: 'Use valid coordinates and a radius between 25 and 2,000 metres.' });
      return;
    }
    setFenceBusy(true);
    if (supabase && !isDemoMode) {
      const { error } = await supabase
        .from('colleges')
        .update({
          attendance_latitude: latitude,
          attendance_longitude: longitude,
          attendance_radius_m: radius,
        })
        .eq('id', selectedCollege.id);
      setFenceBusy(false);
      if (error) {
        pushToast({ type: 'error', title: 'Could not save campus geofence', description: error.message });
        return;
      }
    } else {
      setCollegeOptions((previous) => previous.map((college) => college.id === selectedCollege.id
        ? {
            ...college,
            attendanceLatitude: latitude,
            attendanceLongitude: longitude,
            attendanceRadiusM: radius,
          }
        : college));
      setFenceBusy(false);
    }
    pushToast({ type: 'success', title: 'Campus geofence saved', description: 'New lecture sessions will use this campus location and radius.' });
    setRefreshCount((value) => value + 1);
  };

  const useCurrentLocationForFence = async () => {
    try {
      const position = await requestCurrentLocation();
      setFenceLatitude(position.coords.latitude.toFixed(6));
      setFenceLongitude(position.coords.longitude.toFixed(6));
    } catch (error) {
      const message = isGeolocationError(error)
        ? formatLocationError(error)
        : error instanceof Error
          ? error.message
          : 'Could not read the current location.';
      pushToast({ type: 'error', title: 'Could not read campus location', description: message });
    }
  };

  if (!hasPortalAccess || !currentUser) {
    return (
      <EmptyState
        icon={<ShieldCheck className="h-6 w-6 text-amber" />}
        title="Lecture Attendance Portal"
        description="This portal is for students, faculty, Heads of Department, Principals, and Super Admins with campus access."
      />
    );
  }

  const visibleSessions = data.sessions
    .filter((session) => session.collegeId === collegeId)
    .filter((session) => !isStudent || session.divisionId === currentUser.divisionId)
    .filter((session) => !isFaculty || session.facultyId === currentUser.id)
    .filter((session) => !isHod || session.branchId === (currentUser.departmentBranchId ?? currentUser.branchId))
    .filter((session) => reportDivisionId === 'all' || session.divisionId === reportDivisionId)
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const availableDivisions = portalDivisions.filter((division) => division.collegeId === collegeId);
  const displaySections = isStudent
    ? availableDivisions.filter((division) => division.id === currentUser.divisionId)
    : isHod
      ? availableDivisions.filter((division) =>
          division.branchId === (currentUser.departmentBranchId ?? currentUser.branchId),
        )
      : availableDivisions;
  const rosterForSession = (session: LectureAttendanceSession): AttendanceRosterEntry[] => {
    if (isDemoMode) {
      return state.users
        .filter((user) =>
          user.collegeId === session.collegeId &&
          user.branchId === session.branchId &&
          user.semesterId === session.semesterId &&
          user.divisionId === session.divisionId &&
          user.verificationStatus === 'verified' &&
          user.roles.includes('student'),
        )
        .map((user) => ({
          sessionId: session.id,
          divisionId: session.divisionId,
          studentId: user.id,
          studentName: user.fullName,
          enrollmentNo: user.enrollmentNo,
        }));
    }
    return reportRoster.filter((entry) => entry.sessionId === session.id);
  };
  const selectedSurvey = data.sessions.find((session) => session.id === surveySessionId);
  const userCheckInForSurvey = selectedSurvey
    ? data.checkIns.some((checkInRecord) => checkInRecord.sessionId === selectedSurvey.id && checkInRecord.studentId === currentUser.id)
    : false;
  const hasSubmittedSurvey = selectedSurvey
    ? data.surveyResponses.some((response) => response.sessionId === selectedSurvey.id && response.studentId === currentUser.id)
    : false;

  return (
    <PageTransition className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-bold">
            <ClipboardCheck className="h-6 w-6 text-amber" />
            Lecture Attendance & Feedback
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-navy-400 dark:text-campusSlate-300">
            Lecture-scoped attendance is verified against the campus geofence. Feedback is linked to the signed-in student; raw GPS coordinates are not retained.
          </p>
        </div>
        {isSuperAdmin && (
          <select
            aria-label="Select college for attendance governance"
            value={collegeId}
            onChange={(event) => setSelectedCollegeId(event.target.value)}
            className="rounded-xl border border-navy/15 bg-ivory-50 px-3 py-2 text-sm dark:border-ivory/15 dark:bg-navy-800"
          >
            {collegeOptions.map((college) => <option key={college.id} value={college.id}>{college.shortName}</option>)}
          </select>
        )}
      </header>

      {isSuperAdmin && (
        <SurfaceCard className="space-y-4">
          <div>
            <h2 className="font-display text-base font-bold">Campus geofence</h2>
            <p className="mt-1 text-xs text-navy-400 dark:text-campusSlate-300">
              Configure the attendance center for {selectedCollege?.shortName ?? 'this college'}. Settings are snapshotted when a lecture is created.
            </p>
          </div>
          <form onSubmit={saveFence} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1 text-xs font-medium">
              Latitude
              <input aria-label="Campus latitude" type="number" min="-90" max="90" step="0.000001" value={fenceLatitude} onChange={(event) => setFenceLatitude(event.target.value)} required className="w-full rounded-lg border border-navy/15 bg-ivory px-3 py-2 text-sm dark:border-ivory/15 dark:bg-navy-900" />
            </label>
            <label className="space-y-1 text-xs font-medium">
              Longitude
              <input aria-label="Campus longitude" type="number" min="-180" max="180" step="0.000001" value={fenceLongitude} onChange={(event) => setFenceLongitude(event.target.value)} required className="w-full rounded-lg border border-navy/15 bg-ivory px-3 py-2 text-sm dark:border-ivory/15 dark:bg-navy-900" />
            </label>
            <label className="space-y-1 text-xs font-medium">
              Radius (metres)
              <input aria-label="Geofence radius in metres" type="number" min="25" max="2000" step="1" value={fenceRadius} onChange={(event) => setFenceRadius(event.target.value)} required className="w-full rounded-lg border border-navy/15 bg-ivory px-3 py-2 text-sm dark:border-ivory/15 dark:bg-navy-900" />
            </label>
            <div className="flex items-end gap-2">
              <button type="button" onClick={() => void useCurrentLocationForFence()} className="inline-flex items-center gap-1.5 rounded-lg border border-navy/15 px-3 py-2 text-xs font-semibold dark:border-ivory/15">
                <MapPin className="h-3.5 w-3.5" /> Use this device
              </button>
              <button type="submit" disabled={fenceBusy} className="rounded-lg bg-navy px-3 py-2 text-xs font-semibold text-ivory disabled:opacity-50 dark:bg-amber dark:text-navy-900">
                {fenceBusy ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>
          <p className="flex items-start gap-2 text-xs text-amber-700 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            Browser GPS can deter ordinary proxy check-ins, but cannot guarantee resistance to location spoofing. Use managed devices or additional campus controls for high-assurance exams.
          </p>
        </SurfaceCard>
      )}

      {isFaculty && (
        <SurfaceCard className="space-y-4">
          <div>
            <h2 className="font-display text-base font-bold">Create lecture session</h2>
            <p className="mt-1 text-xs text-navy-400 dark:text-campusSlate-300">
              Attendance opens 15 minutes before class and closes at the scheduled end.
            </p>
          </div>
          <form onSubmit={createSession} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="space-y-1 text-xs font-medium">
                Branch
                <select value={selectedBranchId} onChange={(event) => {
                  const branchId = event.target.value;
                  setSelectedBranchId(branchId);
                  setSelectedDivisionId(portalDivisions.find((division) =>
                    division.collegeId === collegeId &&
                    division.branchId === branchId &&
                    division.semesterId === selectedSemesterId,
                  )?.id ?? '');
                }} required className="w-full rounded-lg border border-navy/15 bg-ivory px-3 py-2 text-sm dark:border-ivory/15 dark:bg-navy-900">
                  {branches.map((branch: Branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                </select>
              </label>
              <label className="space-y-1 text-xs font-medium">
                Semester
                <select value={selectedSemesterId} onChange={(event) => {
                  const semesterId = event.target.value;
                  setSelectedSemesterId(semesterId);
                  setSelectedDivisionId(portalDivisions.find((division) =>
                    division.collegeId === collegeId &&
                    division.branchId === selectedBranchId &&
                    division.semesterId === semesterId,
                  )?.id ?? '');
                }} required className="w-full rounded-lg border border-navy/15 bg-ivory px-3 py-2 text-sm dark:border-ivory/15 dark:bg-navy-900">
                  {semesters.map((semester: Semester) => <option key={semester.id} value={semester.id}>{semester.label}</option>)}
                </select>
              </label>
              <label className="space-y-1 text-xs font-medium">
                Section
                <select value={selectedDivisionId} onChange={(event) => setSelectedDivisionId(event.target.value)} required className="w-full rounded-lg border border-navy/15 bg-ivory px-3 py-2 text-sm dark:border-ivory/15 dark:bg-navy-900">
                  {divisions.map((division: Division) => <option key={division.id} value={division.id}>{division.name}</option>)}
                </select>
              </label>
              <label className="space-y-1 text-xs font-medium">
                Subject
                  <select name="subjectId" value={selectedSubjectId || subjects[0]?.id || ''} onChange={(event) => setSelectedSubjectId(event.target.value)} required className="w-full rounded-lg border border-navy/15 bg-ivory px-3 py-2 text-sm dark:border-ivory/15 dark:bg-navy-900">
                    {subjects.map((subject: Subject) => <option key={subject.id} value={subject.id}>{subject.code} — {subject.name}</option>)}
                </select>
              </label>
              <label className="space-y-1 text-xs font-medium">
                Starts
                <input type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} required className="w-full rounded-lg border border-navy/15 bg-ivory px-3 py-2 text-sm dark:border-ivory/15 dark:bg-navy-900" />
              </label>
              <label className="space-y-1 text-xs font-medium">
                Ends
                <input type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} required className="w-full rounded-lg border border-navy/15 bg-ivory px-3 py-2 text-sm dark:border-ivory/15 dark:bg-navy-900" />
              </label>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-3">
              <label className="inline-flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={surveyEnabled} onChange={(event) => {
                  setSurveyEnabled(event.target.checked);
                  if (!event.target.checked) setSurveyRequired(false);
                }} />
                Enable post-lecture survey
              </label>
              <label className="inline-flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={surveyRequired} disabled={!surveyEnabled} onChange={(event) => setSurveyRequired(event.target.checked)} />
                Make completion mandatory
              </label>
            </div>
            {surveyEnabled && <QuestionEditor questions={surveyQuestions} onChange={setSurveyQuestions} />}
            <button type="submit" disabled={sessionBusy || loading} className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-ivory disabled:opacity-50 dark:bg-amber dark:text-navy-900">
              <Plus className="h-4 w-4" /> {sessionBusy ? 'Creating…' : 'Create lecture'}
            </button>
          </form>
          {selectedCollege?.attendanceLatitude == null && (
            <p className="text-xs font-medium text-amber-700 dark:text-amber-300">A Super Admin must configure the campus geofence before lecture attendance can be enabled.</p>
          )}
        </SurfaceCard>
      )}

      {isStudent && selectedCollege?.attendanceLatitude == null && (
        <SurfaceCard className="flex gap-3 border-amber/30">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber" />
          <p className="text-sm">The campus geofence has not been configured yet, so verified location check-in is unavailable.</p>
        </SurfaceCard>
      )}

      {isInstitutionAdmin && (
        <SurfaceCard className="space-y-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-amber" />
            <h2 className="font-display text-sm font-bold">Administrative attendance visibility</h2>
          </div>
          <p className="text-xs text-navy-400 dark:text-campusSlate-300">
            {activeRole === 'hod' ? 'Department-wide' : activeRole === 'principal' ? 'College-wide' : 'Cross-college'} lecture, check-in, and survey-response reports are available below.
          </p>
        </SurfaceCard>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold">{isStudent ? 'Your lecture check-ins' : 'Section reports'}</h2>
          <p className="text-xs text-navy-400 dark:text-campusSlate-300">
            {isFaculty ? 'Reports are limited to lecture sections you teach.' : isStudent ? 'You can see only your own attendance and feedback status.' : 'Filter by section to review attendance and feedback.'}
          </p>
        </div>
        {!isStudent && (
          <select aria-label="Filter reports by section" value={reportDivisionId} onChange={(event) => setReportDivisionId(event.target.value)} className="rounded-xl border border-navy/15 bg-ivory-50 px-3 py-2 text-xs font-semibold dark:border-ivory/15 dark:bg-navy-800">
            <option value="all">All sections</option>
            {displaySections.map((division) => <option key={division.id} value={division.id}>{division.name}</option>)}
          </select>
        )}
      </div>

      {loading ? (
        <SurfaceCard className="text-sm text-navy-400">Loading attendance reports…</SurfaceCard>
      ) : visibleSessions.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="h-6 w-6 text-amber" />}
          title={isStudent ? 'No lecture sessions yet' : 'No lecture reports yet'}
          description={isStudent ? 'Your faculty will publish lecture sessions for your section here.' : 'Create a lecture as faculty, or choose another section to review its sessions.'}
        />
      ) : (
        <div className="space-y-4">
          {visibleSessions.map((session) => {
            const division = portalDivisions.find((item) => item.id === session.divisionId);
            const sessionCheckIns = data.checkIns.filter((checkInRecord) => checkInRecord.sessionId === session.id);
            const sessionResponses = data.surveyResponses.filter((response) => response.sessionId === session.id);
            const sessionRoster = rosterForSession(session);
            const displayedRoster = sessionRoster.length > 0
              ? sessionRoster
              : sessionCheckIns.map((checkInRecord) => ({
                  sessionId: session.id,
                  divisionId: session.divisionId,
                  studentId: checkInRecord.studentId,
                  studentName: checkInRecord.studentName ?? checkInRecord.studentId,
                  enrollmentNo: checkInRecord.enrollmentNo,
                }));
            const userCheckIn = sessionCheckIns.find((checkInRecord) => checkInRecord.studentId === currentUser.id);
            const userResponse = sessionResponses.find((response) => response.studentId === currentUser.id);
            const canSurveyNow = isPostLectureSurveyOpen(session, clock);
            const sessionStart = new Date(session.startsAt);
            const sessionEnd = new Date(session.endsAt);

            return (
              <SurfaceCard key={session.id} className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-bold">{session.subjectCode} — {session.subjectName}</h3>
                      <Badge tone={sessionCheckIns.length ? 'green' : 'slate'}>{sessionCheckIns.length} check-ins</Badge>
                      {session.surveyEnabled && <Badge tone={session.surveyRequired ? 'amber' : 'navy'}>{session.surveyRequired ? 'Feedback required' : 'Feedback optional'}</Badge>}
                    </div>
                    <p className="mt-1 text-xs text-navy-400 dark:text-campusSlate-300">
                      {division ? `Section ${division.name} · ` : ''}{sessionStart.toLocaleString()} – {sessionEnd.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      {!isStudent && ` · ${session.facultyName}`}
                    </p>
                  </div>
                  {isStudent && (
                    <div className="flex flex-wrap gap-2">
                      {!userCheckIn && (
                        <button type="button" disabled={checkInBusyId === session.id || clock > sessionEnd.getTime() || clock < sessionStart.getTime() - 15 * 60_000} onClick={() => void checkIn(session)} className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-3 py-2 text-xs font-semibold text-ivory disabled:opacity-50 dark:bg-amber dark:text-navy-900">
                          <MapPin className="h-3.5 w-3.5" /> {checkInBusyId === session.id ? 'Verifying…' : 'Check in'}
                        </button>
                      )}
                      {userCheckIn && <Badge tone={userCheckIn.status === 'present' ? 'green' : 'amber'}><CheckCircle2 className="h-3.5 w-3.5" /> {userCheckIn.status === 'present' ? 'Present' : 'Feedback pending'} · {userCheckIn.distanceM} m</Badge>}
                      {canSurveyNow && userCheckIn && !userResponse && (
                        <button type="button" onClick={() => {
                          setSurveySessionId(session.id);
                          setSurveyAnswers({});
                        }} className="rounded-lg border border-amber/40 bg-amber/10 px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200">
                          {session.surveyRequired ? 'Complete required feedback' : 'Give feedback'}
                        </button>
                      )}
                      {userResponse && <Badge tone="green"><Check className="h-3.5 w-3.5" /> Feedback submitted</Badge>}
                    </div>
                  )}
                </div>

                {isStudent && userCheckIn && (
                  <p className="text-xs text-navy-400 dark:text-campusSlate-300">
                    Location accuracy ±{userCheckIn.accuracyM} m · Identity verified by your signed-in account. {session.surveyRequired && !userResponse && 'Complete the post-lecture survey when it opens.'}
                  </p>
                )}

                {isFaculty && (
                  <div className="space-y-3 border-t border-navy/10 pt-3 dark:border-ivory/10">
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold">
                        <input type="checkbox" checked={session.surveyEnabled} onChange={(event) => void updateSurveySettings(
                          session,
                          event.target.checked,
                          event.target.checked && session.surveyRequired,
                          session.surveyQuestions,
                        )} />
                        Survey active
                      </label>
                      <label className="inline-flex items-center gap-2 text-xs font-semibold">
                        <input type="checkbox" checked={session.surveyRequired} disabled={!session.surveyEnabled} onChange={(event) => void updateSurveySettings(
                          session,
                          true,
                          event.target.checked,
                          session.surveyQuestions,
                        )} />
                        Completion mandatory
                      </label>
                      <button type="button" onClick={() => {
                        setEditingSurveyId(editingSurveyId === session.id ? null : session.id);
                        setEditingQuestions(session.surveyQuestions.map((question) => ({ ...question, options: question.options ? [...question.options] : undefined })));
                      }} className="text-xs font-semibold text-amber-700 hover:underline dark:text-amber-300">
                        {editingSurveyId === session.id ? 'Close editor' : 'Customize survey'}
                      </button>
                      {session.surveyEnabled && (
                        <span className="inline-flex items-center gap-1 text-xs text-navy-400"><CheckCircle2 className="h-3.5 w-3.5" /> {sessionResponses.length} responses</span>
                      )}
                    </div>
                    {editingSurveyId === session.id && (
                      <div className="space-y-3">
                        <QuestionEditor questions={editingQuestions} onChange={setEditingQuestions} />
                        <button type="button" onClick={() => void updateSurveySettings(
                          session,
                          session.surveyEnabled,
                          session.surveyRequired,
                          editingQuestions.map((question) => ({ ...question, prompt: question.prompt.trim() })),
                        )} className="rounded-lg bg-navy px-3 py-2 text-xs font-semibold text-ivory dark:bg-amber dark:text-navy-900">
                          Save survey questions
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {!isStudent && displayedRoster.length > 0 && (
                  <details className="border-t border-navy/10 pt-3 dark:border-ivory/10">
                    <summary className="cursor-pointer text-xs font-semibold">Section roster, attendance & feedback</summary>
                    <div className="mt-3 space-y-2">
                      {displayedRoster.map((student) => {
                        const checkInRecord = sessionCheckIns.find((item) => item.studentId === student.studentId);
                        const response = sessionResponses.find((item) => item.studentId === student.studentId);
                        return (
                          <div key={student.studentId} className="rounded-xl bg-navy/5 p-3 text-xs dark:bg-ivory/5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="font-semibold">{student.studentName}{student.enrollmentNo ? ` · ${student.enrollmentNo}` : ''}</span>
                                      <Badge tone={!checkInRecord ? 'red' : checkInRecord.status === 'present' ? 'green' : 'amber'}>
                                        {!checkInRecord ? 'Absent' : checkInRecord.status === 'present' ? 'Present' : 'Feedback pending'}
                                      </Badge>
                                      {checkInRecord && <span className="text-navy-400">{checkInRecord.distanceM} m from campus · ±{checkInRecord.accuracyM} m accuracy</span>}
                            </div>
                            {session.surveyEnabled && (
                              <div className="mt-2 space-y-1 border-t border-navy/10 pt-2 dark:border-ivory/10">
                                        <p className="font-medium">{response ? `Feedback submitted ${new Date(response.submittedAt).toLocaleString()}` : checkInRecord ? 'Feedback pending' : 'No feedback — absent'}</p>
                                {response && session.surveyQuestions.map((question) => (
                                  <p key={question.id}><span className="font-medium">{question.prompt}</span>: {response.answers[question.id] || '—'}</p>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </details>
                )}

                {selectedSurvey?.id === session.id && userCheckInForSurvey && !hasSubmittedSurvey && (
                  <div className="space-y-4 rounded-xl border border-amber/30 bg-amber/5 p-4">
                    <div className="flex items-center gap-2">
                      <Clock3 className="h-4 w-4 text-amber" />
                      <h4 className="font-semibold">Post-lecture feedback</h4>
                    </div>
                    {session.surveyQuestions.map((question) => (
                      <fieldset key={question.id} className="space-y-2">
                        <legend className="text-sm font-medium">{question.prompt}</legend>
                        {question.type === 'text' ? (
                          <textarea value={surveyAnswers[question.id] ?? ''} onChange={(event) => setSurveyAnswers((answers) => ({ ...answers, [question.id]: event.target.value }))} maxLength={2000} rows={3} className="w-full rounded-lg border border-navy/15 bg-ivory p-3 text-sm dark:border-ivory/15 dark:bg-navy-900" />
                        ) : question.type === 'choice' ? (
                          <div className="flex flex-wrap gap-3">
                            {(question.options ?? []).map((option) => (
                              <label key={option} className="inline-flex items-center gap-2 text-sm">
                                <input type="radio" name={`answer-${question.id}`} value={option} checked={surveyAnswers[question.id] === option} onChange={() => setSurveyAnswers((answers) => ({ ...answers, [question.id]: option }))} />
                                {option}
                              </label>
                            ))}
                          </div>
                        ) : (
                          <div className="flex gap-3">
                            {[1, 2, 3, 4, 5].map((rating) => (
                              <label key={rating} className="inline-flex items-center gap-1.5 text-sm">
                                <input type="radio" name={`answer-${question.id}`} value={rating} checked={surveyAnswers[question.id] === String(rating)} onChange={() => setSurveyAnswers((answers) => ({ ...answers, [question.id]: String(rating) }))} />
                                {rating}
                              </label>
                            ))}
                          </div>
                        )}
                      </fieldset>
                    ))}
                    <div className="flex gap-2">
                      <button type="button" onClick={() => void submitSurvey(session)} className="rounded-lg bg-navy px-3 py-2 text-xs font-semibold text-ivory dark:bg-amber dark:text-navy-900">Submit feedback</button>
                      <button type="button" onClick={() => setSurveySessionId(null)} className="rounded-lg border border-navy/15 px-3 py-2 text-xs font-semibold dark:border-ivory/15">Cancel</button>
                    </div>
                  </div>
                )}
              </SurfaceCard>
            );
          })}
        </div>
      )}

      {isStudent && (
        <p className="text-xs text-navy-400 dark:text-campusSlate-300">
          Location is requested only when you check in. The server computes your distance to the session’s campus geofence; the app stores the distance and reported accuracy, not your coordinates. A web browser cannot fully prevent GPS spoofing.
        </p>
      )}
    </PageTransition>
  );
};
