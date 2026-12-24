import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEMO_ACADEMIC_CALENDAR,
  DEMO_ASSIGNMENTS,
  DEMO_ATTENDANCE_RECORDS,
  DEMO_AUDIT_LOGS,
  DEMO_BRANCHES,
  DEMO_CLUBS,
  DEMO_COLLEGES,
  DEMO_COMMUNITY_GROUPS,
  DEMO_COMMUNITY_POSTS,
  DEMO_DELIVERY_LOCATIONS,
  DEMO_DELIVERY_SLOTS,
  DEMO_DIVISIONS,
  DEMO_DM_THREADS,
  DEMO_EVENTS,
  DEMO_FOOD_ITEMS,
  DEMO_FOOD_ORDERS,
  DEMO_HELPDESK_TICKETS,
  DEMO_MENTORS,
  DEMO_MENTORSHIP_REQUESTS,
  DEMO_NOTIFICATIONS,
  DEMO_OPPORTUNITIES,
  DEMO_RESOURCE_REQUESTS,
  DEMO_RESOURCES,
  DEMO_SEMESTERS,
  DEMO_SHARE_BOOKINGS,
  DEMO_SHARE_LISTINGS,
  DEMO_SUBJECTS,
  DEMO_SUBMISSIONS,
  DEMO_TIMETABLE_ENTRIES,
  DEMO_USERS,
  DEMO_VERIFICATION_REQUESTS,
} from '@/data/demoData';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase, supabaseAuthRedirectUrl } from '@/lib/supabase';
import { generateId, hasAnyRole, hasCampusAccess } from '@/lib/utils';
import {
  canTransitionOrder,
  recordDeliveryPaymentCollection,
  verifyDeliveryPinAndComplete,
} from '@/services/foodOrderService';
import { validateLoginAccess } from '@/services/authAccessService';
import type {
  AcademicHoliday,
  AcademicResource,
  AppNotification,
  Assignment,
  AssignmentSubmission,
  AttendanceRecord,
  AttendanceStatus,
  AuditLog,
  Branch,
  CampusEvent,
  Club,
  College,
  CommunityGroup,
  CommunityPost,
  DeliveryLocation,
  DeliverySlot,
  DirectMessageThread,
  Division,
  FoodItem,
  FoodOrder,
  FoodOrderStatus,
  FoodPaymentMethod,
  HelpdeskTicket,
  MentorshipRequest,
  Opportunity,
  ResourceRequest,
  Semester,
  SeniorMentor,
  ShareBookingRequest,
  ShareListing,
  Subject,
  TicketStatus,
  TimetableEntry,
  UserProfile,
  UserRole,
  VerificationRequest,
  VerificationStatus,
} from '@/types/campus';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

interface CampusStoreState {
  colleges: College[];
  branches: Branch[];
  semesters: Semester[];
  divisions: Division[];
  subjects: Subject[];
  users: UserProfile[];
  verificationRequests: VerificationRequest[];
  attendanceRecords: AttendanceRecord[];
  timetableEntries: TimetableEntry[];
  academicCalendar: AcademicHoliday[];
  assignments: Assignment[];
  submissions: AssignmentSubmission[];
  resources: AcademicResource[];
  resourceRequests: ResourceRequest[];
  shareListings: ShareListing[];
  shareBookings: ShareBookingRequest[];
  communityGroups: CommunityGroup[];
  communityPosts: CommunityPost[];
  dmThreads: DirectMessageThread[];
  mentors: SeniorMentor[];
  mentorshipRequests: MentorshipRequest[];
  foodItems: FoodItem[];
  deliverySlots: DeliverySlot[];
  deliveryLocations: DeliveryLocation[];
  foodOrders: FoodOrder[];
  clubs: Club[];
  events: CampusEvent[];
  opportunities: Opportunity[];
  helpdeskTickets: HelpdeskTicket[];
  notifications: AppNotification[];
  auditLogs: AuditLog[];
}

const STORAGE_KEY = 'campus_os_state_v1';
const AUTH_USER_KEY = 'campus_os_active_user_v1';
const ACTIVE_ROLE_KEY = 'campus_os_active_role_v1';
const THEME_KEY = 'campus_os_theme_v1';
const clearAuthContextParams = () => {
  const url = new URL(window.location.href);
  url.searchParams.delete('collegeId');
  url.searchParams.delete('platformAdmin');
  window.history.replaceState({}, document.title, `${url.pathname}${url.search}${url.hash}`);
};
const USER_ROLE_KEYS: UserRole[] = [
  'student',
  'senior',
  'faculty',
  'class_representative',
  'club_coordinator',
  'canteen_owner',
  'canteen_employee',
  'delivery_employee',
  'moderator',
  'hod',
  'principal',
  'super_admin',
];

function isUserRoleKey(value: unknown): value is UserRole {
  return typeof value === 'string' && USER_ROLE_KEYS.includes(value as UserRole);
}

export function mapSupabaseRoleKeys(roleKeys: readonly unknown[]): UserRole[] {
  const roles = Array.from(new Set(roleKeys.filter(isUserRoleKey)));
  return roles.length > 0 ? roles : ['student'];
}

function buildInitialState(): CampusStoreState {
  return {
    colleges: DEMO_COLLEGES,
    branches: DEMO_BRANCHES,
    semesters: DEMO_SEMESTERS,
    divisions: DEMO_DIVISIONS,
    subjects: DEMO_SUBJECTS,
    users: DEMO_USERS,
    verificationRequests: DEMO_VERIFICATION_REQUESTS,
    attendanceRecords: DEMO_ATTENDANCE_RECORDS,
    timetableEntries: DEMO_TIMETABLE_ENTRIES,
    academicCalendar: DEMO_ACADEMIC_CALENDAR,
    assignments: DEMO_ASSIGNMENTS,
    submissions: DEMO_SUBMISSIONS,
    resources: DEMO_RESOURCES,
    resourceRequests: DEMO_RESOURCE_REQUESTS,
    shareListings: DEMO_SHARE_LISTINGS,
    shareBookings: DEMO_SHARE_BOOKINGS,
    communityGroups: DEMO_COMMUNITY_GROUPS,
    communityPosts: DEMO_COMMUNITY_POSTS,
    dmThreads: DEMO_DM_THREADS,
    mentors: DEMO_MENTORS,
    mentorshipRequests: DEMO_MENTORSHIP_REQUESTS,
    foodItems: DEMO_FOOD_ITEMS,
    deliverySlots: DEMO_DELIVERY_SLOTS,
    deliveryLocations: DEMO_DELIVERY_LOCATIONS,
    foodOrders: DEMO_FOOD_ORDERS,
    clubs: DEMO_CLUBS,
    events: DEMO_EVENTS,
    opportunities: DEMO_OPPORTUNITIES,
    helpdeskTickets: DEMO_HELPDESK_TICKETS,
    notifications: DEMO_NOTIFICATIONS,
    auditLogs: DEMO_AUDIT_LOGS,
  };
}

function loadPersistedState(): CampusStoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildInitialState();
    const parsed = JSON.parse(raw) as Partial<CampusStoreState>;
    return { ...buildInitialState(), ...parsed };
  } catch {
    return buildInitialState();
  }
}

interface CampusContextValue {
  isDemoMode: boolean;
  isAuthReady: boolean;
  isPasswordRecovery: boolean;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  currentUser: UserProfile | null;
  activeRole: UserRole;
  selectActiveRole: (role: UserRole) => boolean;
  activeCollege: College | null;
  state: CampusStoreState;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Auth & Onboarding
  loginWithEmail: (email: string, password: string, collegeId: string) => Promise<{ ok: boolean; error?: string }>;
  loginWithGoogle: (collegeId: string) => Promise<{ ok: boolean; error?: string }>;
  resendEmailConfirmation: (email: string) => Promise<{ ok: boolean; error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  updatePassword: (password: string) => Promise<{ ok: boolean; error?: string }>;
  registerAccount: (input: {
    fullName: string;
    email: string;
    password: string;
    requestedRole: UserRole;
    enrollmentNo?: string;
    academicYear?: number;
    batch?: '1' | '2' | '3';
    collegeSlug: string;
    branchCode?: string;
    semesterNumber?: number;
    divisionName?: string;
    roleProofRef?: string;
  }) => Promise<{
    ok: boolean;
    error?: string;
    requiresEmailConfirmation?: boolean;
  }>;
  logout: () => Promise<void>;
  switchDemoPersona: (userId: string) => void;
  submitVerificationRequest: (input: {
    collegeId: string;
    branchId: string;
    semesterId: string;
    divisionId: string;
    requestedRole: UserRole;
    documentRef?: string;
    notes?: string;
  }) => void;
  reviewVerificationRequest: (requestId: string, decision: 'verified' | 'rejected', notes?: string) => void;
  resetDemoData: () => void;

  // Academics: Attendance, Assignments, Resources, Timetable
  markAttendance: (input: { subjectId: string; date: string; slotLabel: string; status: AttendanceStatus; note?: string }) => void;
  editAttendanceRecord: (recordId: string, newStatus: AttendanceStatus, reason: string) => void;
  createAssignment: (input: Omit<Assignment, 'id' | 'createdAt' | 'authorId' | 'authorName' | 'collegeId'>) => { ok: boolean; error?: string };
  submitAssignment: (input: { assignmentId: string; fileName: string; fileSizeKb: number; notes: string }) => void;
  reviewSubmission: (submissionId: string, status: 'reviewed' | 'returned', feedback: string, marksAwarded?: number) => void;
  uploadAcademicResource: (input: Omit<AcademicResource, 'id' | 'createdAt' | 'uploadedById' | 'uploadedByName' | 'rating' | 'ratingCount' | 'helpfulVotes' | 'downloads' | 'collegeId'>) => void;
  voteHelpfulResource: (resourceId: string) => void;
  requestMissingResource: (input: { subjectId: string; title: string; resourceType: AcademicResource['resourceType'] }) => void;
  importTimetableEntries: (entries: Omit<TimetableEntry, 'id' | 'collegeId'>[], markOfficial: boolean) => void;

  // ShareSpace
  createShareListing: (input: Omit<ShareListing, 'id' | 'collegeId' | 'ownerId' | 'ownerName' | 'rating' | 'createdAt'>) => void;
  requestShareBooking: (input: { listingId: string; requestType: ShareBookingRequest['requestType']; pickupNote?: string; returnDueDate?: string }) => void;
  updateShareBookingStatus: (bookingId: string, status: ShareBookingRequest['status']) => void;

  // Community
  createCommunityPost: (input: { groupId: string | null; title: string; content: string; tags: string[]; isAnonymous: boolean }) => void;
  toggleLikePost: (postId: string) => void;
  addCommentToPost: (postId: string, content: string) => void;
  reportItem: (targetType: string, targetId: string, reason: string) => void;
  sendDirectMessage: (threadId: string, body: string) => void;
  startDirectConversation: (recipientId: string, topic: string, firstMessage: string) => string;

  // Senior Connect
  requestMentorship: (mentorId: string, topic: string, message: string) => void;
  respondMentorshipRequest: (requestId: string, status: 'accepted' | 'declined' | 'completed') => void;

  // Food Express
  placeFoodOrder: (input: {
    items: { foodItemId: string; name: string; qty: number; unitPriceInr: number }[];
    orderType: 'immediate' | 'scheduled';
    slotId: string;
    deliveryBuilding: string;
    deliveryFloor: string;
    deliveryRoom: string;
    deliveryInstructions?: string;
    paymentMethod: FoodPaymentMethod;
  }) => { ok: boolean; order?: FoodOrder; error?: string };
  transitionFoodOrderStatus: (orderId: string, nextStatus: FoodOrderStatus) => { ok: boolean; error?: string };
  assignDeliveryPartner: (orderId: string, deliveryUserId: string) => void;
  verifyFoodDeliveryPin: (orderId: string, pin: string) => { ok: boolean; error?: string };
  recordFoodPaymentCollection: (orderId: string, method: FoodPaymentMethod) => { ok: boolean; error?: string };
  toggleFoodAvailability: (foodItemId: string) => void;
  addFoodMenuItem: (input: Omit<FoodItem, 'id' | 'collegeId' | 'canteenId'>) => void;
  reportFoodOrderIssue: (orderId: string, issue: string) => void;

  // Events, Clubs, Opportunities, Helpdesk
  toggleEventRegistration: (eventId: string) => void;
  toggleClubMembership: (clubId: string) => void;
  createOpportunity: (input: Omit<Opportunity, 'id' | 'collegeId' | 'verifiedByModerator'>) => { ok: boolean; error?: string };
  toggleSaveOpportunity: (opportunityId: string) => void;
  createHelpdeskTicket: (input: { category: HelpdeskTicket['category']; title: string; description: string; location: string; priority: HelpdeskTicket['priority']; attachmentName?: string }) => void;
  updateHelpdeskTicketStatus: (ticketId: string, status: TicketStatus, resolutionNotes?: string) => void;

  // Notifications & Administration
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
  createCollege: (input: Omit<College, 'id' | 'isActive'>) => void;
  updateCollegeThreshold: (collegeId: string, threshold: number) => void;
  assignUserRole: (userId: string, role: UserRole, branchId?: string) => void;
  revokeUserRole: (userId: string, role: UserRole) => void;
  updateUserVerificationStatus: (userId: string, status: VerificationStatus) => void;
}

const CampusContext = createContext<CampusContextValue | null>(null);

export const CampusProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<CampusStoreState>(() => loadPersistedState());
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    // In live mode the identity must come from a verified Supabase session, never from localStorage.
    if (isSupabaseConfigured) return null;
    return localStorage.getItem(AUTH_USER_KEY);
  });
  const [activeRole, setActiveRole] = useState<UserRole>(() => {
    const savedRole = localStorage.getItem(ACTIVE_ROLE_KEY);
    return isUserRoleKey(savedRole) ? savedRole : 'student';
  });
  const [isAuthReady, setIsAuthReady] = useState(!isSupabaseConfigured);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const isDemoMode = !isSupabaseConfigured;

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  useEffect(() => {
    if (currentUserId) {
      localStorage.setItem(AUTH_USER_KEY, currentUserId);
    } else {
      localStorage.removeItem(AUTH_USER_KEY);
    }
  }, [currentUserId]);

  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme);
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = generateId('tst');
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    [],
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const currentUser = useMemo(() => {
    if (!currentUserId) return null;
    return state.users.find((u) => u.id === currentUserId) ?? null;
  }, [currentUserId, state.users]);

  useEffect(() => {
    if (!currentUser) return;
    const savedRole = localStorage.getItem(ACTIVE_ROLE_KEY);
    const role = isUserRoleKey(savedRole) && currentUser.roles.includes(savedRole)
      ? savedRole
      : currentUser.roles.includes('student')
        ? 'student'
        : currentUser.roles[0];
    if (role) {
      setActiveRole(role);
      localStorage.setItem(ACTIVE_ROLE_KEY, role);
    }
  }, [currentUser]);

  const selectActiveRole = useCallback((role: UserRole): boolean => {
    if (!currentUser?.roles.includes(role)) return false;
    setActiveRole(role);
    localStorage.setItem(ACTIVE_ROLE_KEY, role);
    return true;
  }, [currentUser]);

  const activeCollege = useMemo(() => {
    if (!currentUser?.collegeId) return null;
    return state.colleges.find((c) => c.id === currentUser.collegeId) ?? null;
  }, [currentUser, state.colleges]);

  const appendAuditLog = useCallback(
    (action: string, targetType: string, targetId: string, details: string, actor?: UserProfile | null) => {
      const actingUser = actor ?? currentUser;
      const log: AuditLog = {
        id: generateId('aud'),
        collegeId: actingUser?.collegeId ?? 'col_nmiet',
        actorId: actingUser?.id ?? 'system',
        actorName: actingUser?.fullName ?? 'System',
        action,
        targetType,
        targetId,
        details,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, auditLogs: [log, ...prev.auditLogs] }));
    },
    [currentUser],
  );

  const pushNotification = useCallback(
    (userId: string, collegeId: string, category: AppNotification['category'], title: string, body: string, route: string) => {
      const item: AppNotification = {
        id: generateId('ntf'),
        collegeId,
        userId,
        category,
        title,
        body,
        route,
        read: false,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, notifications: [item, ...prev.notifications] }));
    },
    [],
  );

  // Live-mode profiles are keyed by the Supabase user id and never adopt a seeded demo persona,
  // which could carry privileged roles.
  const syncSupabaseUser = useCallback(async (user: SupabaseUser | null): Promise<UserRole[]> => {
    if (!user) {
      setCurrentUserId(null);
      return [];
    }
    if (!supabase) {
      setCurrentUserId(null);
      return [];
    }

    const { error: completionError } = await supabase.rpc('complete_campus_signup');
    if (completionError) {
      pushToast({
        type: 'error',
        title: 'Could not finish account setup',
        description: completionError.message,
      });
    }

    const { data: roleRows, error: roleError } = await supabase
      .from('user_roles')
      .select('college_id,role_key,branch_id')
      .eq('user_id', user.id);
    const { data: membershipRows } = await supabase
      .from('college_memberships')
      .select('college_id,branch_id,semester_id,division_id,verification_status')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1);
    const { data: requestRows, error: requestError } = await supabase
      .from('verification_requests')
      .select('id,user_id,college_id,branch_id,semester_id,division_id,requested_role,document_ref,status,review_notes,reviewed_at,created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || authData.user?.id !== user.id) return [];

    const roles = roleError
      ? []
      : (roleRows ?? []).map((row) => row.role_key).filter(isUserRoleKey);
    const membership = membershipRows?.[0];
    const userMetadata = user.user_metadata ?? {};
    const requestedRole = isUserRoleKey(userMetadata.requested_role)
      ? userMetadata.requested_role
      : undefined;
    if (requestError) {
      pushToast({ type: 'error', title: 'Could not load role requests', description: requestError.message });
    }
    const mappedRequests: VerificationRequest[] = (requestRows ?? []).map((row) => ({
      id: row.id,
      userId: row.user_id,
      userName: (userMetadata.full_name as string) || user.email?.split('@')[0] || 'Campus member',
      userEmail: (user.email ?? '').toLowerCase(),
      collegeId: row.college_id,
      branchId: row.branch_id ?? '',
      semesterId: row.semester_id ?? '',
      divisionId: row.division_id ?? '',
      requestedRole: row.requested_role as UserRole,
      documentRef: row.document_ref,
      status: row.status as VerificationStatus,
      notes: row.review_notes ?? undefined,
      reviewedAt: row.reviewed_at ?? undefined,
      submittedAt: row.created_at,
    }));
    const email = (user.email ?? '').toLowerCase();
    const savedProfile = loadPersistedState().users.find((existing) => existing.id === user.id);
    const savedStudentAffiliation = Boolean(membership?.college_id) || (
      roles.includes('student') &&
      savedProfile?.verificationStatus === 'unverified' &&
      Boolean(savedProfile.collegeId)
    );
    const profile: UserProfile = {
      id: user.id,
      email,
      fullName: (user.user_metadata?.full_name as string) || email.split('@')[0] || 'New user',
      collegeId: membership?.college_id ?? (savedStudentAffiliation ? savedProfile?.collegeId ?? null : null),
      branchId: membership?.branch_id ?? (savedStudentAffiliation ? savedProfile?.branchId ?? null : null),
      semesterId: membership?.semester_id ?? (savedStudentAffiliation ? savedProfile?.semesterId ?? null : null),
      divisionId: membership?.division_id ?? (savedStudentAffiliation ? savedProfile?.divisionId ?? null : null),
      enrollmentNo: typeof user.user_metadata?.enrollment_no === 'string'
        ? user.user_metadata.enrollment_no
        : undefined,
      academicYear: /^[1-4]$/.test(String(user.user_metadata?.academic_year ?? ''))
        ? Number(user.user_metadata?.academic_year)
        : undefined,
      batch: ['1', '2', '3'].includes(user.user_metadata?.batch)
        ? user.user_metadata.batch as '1' | '2' | '3'
        : undefined,
      requestedRole,
      verificationStatus: (membership?.verification_status as VerificationStatus | undefined)
        ?? (mappedRequests[0]?.status === 'verification_pending' ? 'verification_pending' : 'unverified'),
      roles,
      departmentBranchId: roleRows?.find(
        (row) => row.role_key === 'hod' && row.college_id === membership?.college_id,
      )?.branch_id ?? null,
      createdAt: user.created_at || new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      verificationRequests: [
        ...mappedRequests,
        ...prev.verificationRequests.filter((request) => request.userId !== user.id),
      ],
      users: [profile, ...prev.users.filter((existing) => existing.id !== user.id)],
    }));
    if (roles.includes('super_admin')) {
      const [profileResult, membershipResult, userRoleResult] = await Promise.all([
        supabase
          .from('profiles')
          .select('id,email,full_name,avatar_url,bio,enrollment_no,graduation_year,active_college_id,created_at')
          .order('full_name')
          .limit(1000),
        supabase
          .from('college_memberships')
          .select('user_id,college_id,branch_id,semester_id,division_id,verification_status')
          .limit(1000),
        supabase
          .from('user_roles')
          .select('user_id,college_id,role_key,branch_id')
          .limit(1000),
      ]);
      const adminLoadError = profileResult.error ?? membershipResult.error ?? userRoleResult.error;
      if (adminLoadError) {
        pushToast({ type: 'error', title: 'Could not load campus users', description: adminLoadError.message });
      } else {
        const adminUsers: UserProfile[] = (profileResult.data ?? []).map((row) => {
          const membership = (membershipResult.data ?? []).find(
            (candidate) => candidate.user_id === row.id && candidate.college_id === row.active_college_id,
          );
          const userRoles = (userRoleResult.data ?? [])
            .filter((candidate) => candidate.user_id === row.id)
            .map((candidate) => candidate.role_key)
            .filter(isUserRoleKey);
          return {
            id: row.id,
            email: row.email,
            fullName: row.full_name,
            avatarUrl: row.avatar_url ?? undefined,
            bio: row.bio ?? undefined,
            enrollmentNo: row.enrollment_no ?? undefined,
            graduationYear: row.graduation_year ?? undefined,
            collegeId: row.active_college_id,
            branchId: membership?.branch_id ?? null,
            semesterId: membership?.semester_id ?? null,
            divisionId: membership?.division_id ?? null,
            verificationStatus: (membership?.verification_status as VerificationStatus | undefined) ?? 'unverified',
            roles: userRoles,
            departmentBranchId: userRoleResult.data?.find(
              (candidate) =>
                candidate.user_id === row.id &&
                candidate.college_id === row.active_college_id &&
                candidate.role_key === 'hod',
            )?.branch_id ?? null,
            createdAt: row.created_at,
          };
        });
        setState((prev) => ({ ...prev, users: adminUsers }));
      }

      const { data: pendingRows, error: pendingError } = await supabase
        .from('verification_requests')
        .select('id,user_id,college_id,branch_id,semester_id,division_id,requested_role,document_ref,status,review_notes,reviewed_at,created_at,profiles(full_name,email)')
        .eq('status', 'verification_pending')
        .order('created_at', { ascending: false });
      if (pendingError) {
        pushToast({ type: 'error', title: 'Could not load pending requests', description: pendingError.message });
      } else {
        const adminRequests: VerificationRequest[] = (pendingRows ?? []).map((row) => {
          const requester = row.profiles as unknown as { full_name: string; email: string } | null;
          return {
            id: row.id,
            userId: row.user_id,
            userName: requester?.full_name ?? 'Campus member',
            userEmail: requester?.email ?? '',
            collegeId: row.college_id,
            branchId: row.branch_id ?? '',
            semesterId: row.semester_id ?? '',
            divisionId: row.division_id ?? '',
            requestedRole: row.requested_role as UserRole,
            documentRef: row.document_ref,
            status: row.status as VerificationStatus,
            notes: row.review_notes ?? undefined,
            reviewedAt: row.reviewed_at ?? undefined,
            submittedAt: row.created_at,
          };
        });
        setState((prev) => ({
          ...prev,
          verificationRequests: [
            ...adminRequests,
            ...prev.verificationRequests.filter((request) => request.status !== 'verification_pending'),
          ],
        }));
      }
    }
    setCurrentUserId(user.id);
    return roles;
  }, [pushToast]);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let active = true;
    let validatedSessionId: string | null = null;
    const syncValidatedSession = async (user: SupabaseUser | null) => {
      if (!active) return;
      if (!user) {
        validatedSessionId = null;
        await syncSupabaseUser(null);
        return;
      }
      if (validatedSessionId === user.id) return;

      const params = new URLSearchParams(window.location.search);
      const requestedCollegeId = params.get('collegeId');
      const platformAdminLogin = params.get('platformAdmin') === '1';
      if (requestedCollegeId || platformAdminLogin) {
        const access = await validateLoginAccess(
          client,
          user.id,
          requestedCollegeId,
          platformAdminLogin,
        );
        if (!active) return;

        if (!access.ok) {
          validatedSessionId = null;
          clearAuthContextParams();
          await client.auth.signOut();
          if (active) {
            setCurrentUserId(null);
            pushToast({
              type: 'error',
              title: platformAdminLogin ? 'Super Admin access required' : 'Sign-in verification failed',
              description: access.error,
            });
          }
          return;
        }

        clearAuthContextParams();
        if (access.isSuperAdmin) {
          localStorage.setItem(ACTIVE_ROLE_KEY, 'super_admin');
          setActiveRole('super_admin');
        }
      }
      validatedSessionId = user.id;
      await syncSupabaseUser(user);
    };

    client.auth.getSession().then(async ({ data, error }) => {
      if (!active) return;
      if (!error) await syncValidatedSession(data.session?.user ?? null);
      if (active) setIsAuthReady(true);
    }).catch(() => {
      if (active) setIsAuthReady(true);
    });
    const { data: subscription } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setIsPasswordRecovery(true);
      if (event === 'SIGNED_OUT') setIsPasswordRecovery(false);
      setTimeout(() => {
        void syncValidatedSession(session?.user ?? null);
      }, 0);
    });
    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [pushToast, syncSupabaseUser]);

  // --- Auth & Onboarding ---
  const loginWithEmail = useCallback(
    async (email: string, password: string, collegeId: string): Promise<{ ok: boolean; error?: string }> => {
      if (supabase) {
        const loginUrl = new URL(window.location.href);
        loginUrl.searchParams.delete('collegeId');
        loginUrl.searchParams.delete('platformAdmin');
        if (collegeId) loginUrl.searchParams.set('collegeId', collegeId);
        else loginUrl.searchParams.set('platformAdmin', '1');
        window.history.replaceState({}, document.title, loginUrl.pathname + loginUrl.search + loginUrl.hash);
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) {
          clearAuthContextParams();
          if (error.code === 'email_not_confirmed') {
            return { ok: false, error: 'Confirm your email address using the link in your inbox before signing in.' };
          }
          if (error.code === 'invalid_credentials' || /invalid login credentials/i.test(error.message)) {
            return {
              ok: false,
              error: 'Email or password is incorrect. If you created the account with Google, choose Continue with Google instead.',
            };
          }
          return { ok: false, error: error.message };
        }

        const access = await validateLoginAccess(supabase, data.user.id, collegeId || null, !collegeId);
        if (!access.ok) {
          await supabase.auth.signOut();
          clearAuthContextParams();
          return { ok: false, error: access.error };
        }

        const roles = await syncSupabaseUser(data.user);
        if (access.isSuperAdmin && !roles.includes('super_admin')) {
          await supabase.auth.signOut();
          clearAuthContextParams();
          return { ok: false, error: 'Could not confirm Super Admin access. Contact your platform administrator.' };
        }
        const userRole = access.isSuperAdmin
          ? 'super_admin'
          : roles.includes('student')
            ? 'student'
            : roles.find((assignedRole) => assignedRole !== 'moderator' && assignedRole !== 'super_admin') ??
              roles[0];
        if (userRole) {
          if (access.isSuperAdmin) localStorage.setItem(ACTIVE_ROLE_KEY, 'super_admin');
          selectActiveRole(userRole);
        }
        return { ok: true };
      }

      // Demo Mode Login
      if (!collegeId) return { ok: false, error: 'Select your college before signing in to Demo Mode.' };
      const matched = state.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
      if (!matched) {
        return { ok: false, error: 'Account not found in Demo Mode. Register a new account or pick a demo persona.' };
      }
      if (password.length < 4) {
        return { ok: false, error: 'Password must be at least 4 characters.' };
      }
      if (matched.collegeId !== collegeId) {
        return { ok: false, error: 'This demo account belongs to a different college. Select its college and try again.' };
      }
      setCurrentUserId(matched.id);
      const userRole = matched.roles.includes('student') ? 'student' : matched.roles[0];
      if (userRole) selectActiveRole(userRole);
      pushToast({ type: 'success', title: `Signed in as ${matched.fullName}` });
      return { ok: true };
    },
    [pushToast, selectActiveRole, state.users, syncSupabaseUser],
  );

  const loginWithGoogle = useCallback(async (collegeId: string): Promise<{ ok: boolean; error?: string }> => {
    if (!supabase) {
      return { ok: false, error: 'Google sign-in requires a connected Supabase project.' };
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: (() => {
          const redirect = new URL(supabaseAuthRedirectUrl || `${window.location.origin}/auth`);
          redirect.searchParams.delete('collegeId');
          redirect.searchParams.delete('platformAdmin');
          if (collegeId) redirect.searchParams.set('collegeId', collegeId);
          else redirect.searchParams.set('platformAdmin', '1');
          return redirect.toString();
        })(),
      },
    });
    if (error) return { ok: false, error: 'Google sign-in is unavailable. Try again or use email.' };
    return { ok: true };
  }, []);

  const resendEmailConfirmation = useCallback(async (email: string): Promise<{ ok: boolean; error?: string }> => {
    if (!supabase) {
      return { ok: false, error: 'Email confirmation requires a connected Supabase project.' };
    }

    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase(),
      options: {
        emailRedirectTo: supabaseAuthRedirectUrl || `${window.location.origin}/auth`,
      },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }, []);

  const sendPasswordReset = useCallback(async (email: string): Promise<{ ok: boolean; error?: string }> => {
    if (!supabase) {
      return { ok: false, error: 'Password reset requires a connected Supabase project.' };
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: supabaseAuthRedirectUrl || `${window.location.origin}/auth`,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }, []);

  const updatePassword = useCallback(async (password: string): Promise<{ ok: boolean; error?: string }> => {
    if (!supabase) {
      return { ok: false, error: 'Password updates require a connected Supabase project.' };
    }

    const { error } = await supabase.auth.updateUser({ password });
    if (error) return { ok: false, error: error.message };
    setIsPasswordRecovery(false);
    return { ok: true };
  }, []);

  const registerAccount = useCallback(
    async (input: {
      fullName: string;
      email: string;
      password: string;
      requestedRole: UserRole;
      enrollmentNo?: string;
      academicYear?: number;
      batch?: '1' | '2' | '3';
      collegeSlug: string;
      branchCode?: string;
      semesterNumber?: number;
      divisionName?: string;
      roleProofRef?: string;
    }): Promise<{
      ok: boolean;
      error?: string;
      requiresEmailConfirmation?: boolean;
    }> => {
      const normalizedEmail = input.email.trim().toLowerCase();
      if (supabase) {
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password: input.password,
          options: {
            data: {
              full_name: input.fullName.trim(),
              enrollment_no: input.enrollmentNo?.trim() ?? '',
              academic_year: input.academicYear ? String(input.academicYear) : '',
              batch: input.batch ?? '',
              requested_role: input.requestedRole,
              college_slug: input.collegeSlug,
              branch_code: input.branchCode ?? '',
              semester_number: input.semesterNumber ? String(input.semesterNumber) : '',
              division_name: input.divisionName ?? '',
              role_proof_ref: input.roleProofRef?.trim() ?? '',
            },
            emailRedirectTo: supabaseAuthRedirectUrl || `${window.location.origin}/auth`,
          },
        });
        if (error) return { ok: false, error: error.message };
        if (data.user && !data.session && data.user.identities?.length === 0) {
          return {
            ok: false,
            error: 'An account may already exist for this email. Try Google sign-in or use Forgot password.',
          };
        }
        if (data.session) {
          const { error: setupError } = await supabase.rpc('complete_campus_signup');
          if (setupError) return { ok: false, error: setupError.message };
          await syncSupabaseUser(data.session.user);
        } else {
          return { ok: true, requiresEmailConfirmation: true };
        }
        return { ok: true };
      }

      if (state.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
        return { ok: false, error: 'An account with this email already exists.' };
      }
      // Step 1: Account registration WITHOUT college verification or privileged roles
      const profile: UserProfile = {
        id: generateId('usr'),
        email: normalizedEmail,
        fullName: input.fullName.trim(),
        enrollmentNo: input.enrollmentNo?.trim() || undefined,
        academicYear: input.academicYear,
        batch: input.batch,
        requestedRole: input.requestedRole,
        collegeId: input.collegeSlug === 'nmiet' ? 'col_nmiet' : null,
        branchId: input.branchCode === 'FE' ? 'br_fe' : null,
        semesterId: input.semesterNumber ? `sem_${input.semesterNumber}` : null,
        divisionId: input.collegeSlug === 'nmiet'
          ? input.divisionName ? `div_fe_${input.divisionName.toLowerCase()}` : null
          : null,
        verificationStatus: input.requestedRole === 'student' ? 'unverified' : 'verification_pending',
        roles: input.requestedRole === 'student' ? ['student'] : [],
        createdAt: new Date().toISOString(),
      };
      const request: VerificationRequest | null = input.requestedRole === 'student'
        ? null
        : {
            id: generateId('vr'),
            userId: profile.id,
            userName: profile.fullName,
            userEmail: profile.email,
            collegeId: profile.collegeId ?? 'col_nmiet',
            branchId: profile.branchId ?? '',
            semesterId: profile.semesterId ?? '',
            divisionId: profile.divisionId ?? '',
            requestedRole: input.requestedRole,
            documentRef: input.roleProofRef?.trim() ?? '',
            status: 'verification_pending',
            submittedAt: new Date().toISOString(),
          };
      setState((prev) => ({
        ...prev,
        users: [profile, ...prev.users],
        verificationRequests: request
          ? [request, ...prev.verificationRequests]
          : prev.verificationRequests,
      }));
      setCurrentUserId(profile.id);
      setActiveRole(input.requestedRole);
      localStorage.setItem(ACTIVE_ROLE_KEY, input.requestedRole);
      pushToast(input.requestedRole === 'student'
        ? {
            type: 'info',
            title: 'Student account created',
            description: 'Your student workspace is ready. Complete your campus affiliation to personalize it.',
          }
        : {
            type: 'info',
            title: 'Role request submitted',
            description: `Your ${input.requestedRole.replace(/_/g, ' ')} request is waiting for Super Admin approval.`,
          });
      return { ok: true };
    },
    [pushToast, state.users, syncSupabaseUser],
  );

  const logout = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setCurrentUserId(null);
    localStorage.removeItem(ACTIVE_ROLE_KEY);
    setActiveRole('student');
    pushToast({ type: 'info', title: 'Signed out' });
  }, [pushToast]);

  const switchDemoPersona = useCallback(
    (userId: string) => {
      if (isSupabaseConfigured) return;
      const target = state.users.find((u) => u.id === userId);
      if (!target) return;
      setCurrentUserId(target.id);
      const role = target.roles.includes('student') ? 'student' : target.roles[0];
      if (role) {
        setActiveRole(role);
        localStorage.setItem(ACTIVE_ROLE_KEY, role);
      }
      pushToast({
        type: 'info',
        title: `Switched demo persona: ${target.fullName}`,
        description: `College: ${state.colleges.find((c) => c.id === target.collegeId)?.shortName ?? 'Unverified'}`,
      });
    },
    [pushToast, state.colleges, state.users],
  );

  const submitVerificationRequest = useCallback(
    (input: {
      collegeId: string;
      branchId: string;
      semesterId: string;
      divisionId: string;
      requestedRole: UserRole;
      documentRef?: string;
      notes?: string;
    }) => {
      if (!currentUser) return;
      if (currentUser.verificationStatus === 'suspended') {
        pushToast({ type: 'error', title: 'Account suspended', description: 'Contact a campus administrator for help.' });
        return;
      }

      if (input.requestedRole === 'student') {
        setState((prev) => ({
          ...prev,
          users: prev.users.map((user) =>
            user.id === currentUser.id
              ? {
                  ...user,
                  collegeId: input.collegeId,
                  branchId: input.branchId,
                  semesterId: input.semesterId,
                  divisionId: input.divisionId,
                  verificationStatus: user.verificationStatus === 'verified' ? 'verified' : 'unverified',
                  roles: user.roles.includes('student') ? user.roles : [...user.roles, 'student'],
                }
              : user,
          ),
        }));
        appendAuditLog(
          'STUDENT_AFFILIATION_SET',
          'user',
          currentUser.id,
          `Student affiliation set for ${input.collegeId}`,
        );
        pushToast({
          type: 'success',
          title: 'Student access enabled',
          description: 'Your college affiliation is saved. Students do not need to upload proof.',
        });
        return;
      }

      if (!input.documentRef?.trim()) {
        pushToast({
          type: 'error',
          title: 'Proof required',
          description: 'Provide proof for your requested campus role.',
        });
        return;
      }

      const req: VerificationRequest = {
        id: generateId('vr'),
        userId: currentUser.id,
        userName: currentUser.fullName,
        userEmail: currentUser.email,
        collegeId: input.collegeId,
        branchId: input.branchId,
        semesterId: input.semesterId,
        divisionId: input.divisionId,
        requestedRole: input.requestedRole,
        documentRef: input.documentRef.trim(),
        status: 'verification_pending',
        notes: input.notes,
        submittedAt: new Date().toISOString(),
      };
      if (supabase) {
        void supabase.from('verification_requests').insert({
          user_id: currentUser.id,
          college_id: input.collegeId,
          branch_id: input.branchId || null,
          semester_id: input.semesterId || null,
          division_id: input.divisionId || null,
          requested_role: input.requestedRole,
          document_ref: input.documentRef.trim(),
          status: 'verification_pending',
        }).then(({ error }) => {
          if (error) {
            pushToast({ type: 'error', title: 'Could not submit role request', description: error.message });
          }
        });
      }
      const retainsStudentAccess = hasCampusAccess(currentUser);
      setState((prev) => ({
        ...prev,
        verificationRequests: [req, ...prev.verificationRequests],
        users: prev.users.map((u) =>
          u.id === currentUser.id
            ? {
                ...u,
                verificationStatus: retainsStudentAccess
                  ? currentUser.verificationStatus === 'verified'
                    ? 'verified'
                    : 'unverified'
                  : 'verification_pending',
              }
            : u,
        ),
      }));
      pushToast({
        type: 'success',
        title: 'Role verification request submitted',
        description: 'A Moderator or Super Admin must approve your proof before the requested role is granted.',
      });
    },
    [appendAuditLog, currentUser, pushToast],
  );

  const reviewVerificationRequest = useCallback(
    (requestId: string, decision: 'verified' | 'rejected', notes?: string) => {
      if (!currentUser || !hasAnyRole(currentUser.roles, ['moderator', 'super_admin'])) {
        pushToast({ type: 'error', title: 'Permission denied', description: 'Only Super Admins can review role requests.' });
        return;
      }
      const targetReq = state.verificationRequests.find((r) => r.id === requestId);
      if (!targetReq) return;
      if (decision === 'verified' && !currentUser.roles.includes('super_admin')) {
        pushToast({ type: 'error', title: 'Super Admin approval required', description: 'Only a Super Admin can grant a requested campus role.' });
        return;
      }
      if (supabase) {
        void supabase.rpc('review_role_request', {
          request_id: requestId,
          decision,
          review_note: notes ?? null,
        }).then(({ error }) => {
          if (error) {
            pushToast({ type: 'error', title: 'Could not review role request', description: error.message });
            return;
          }
          setState((prev) => ({
            ...prev,
            verificationRequests: prev.verificationRequests.map((request) =>
              request.id === requestId
                ? {
                    ...request,
                    status: decision,
                    notes: notes ?? request.notes,
                    reviewedBy: currentUser.fullName,
                    reviewedAt: new Date().toISOString(),
                  }
                : request,
            ),
          }));
          appendAuditLog(
            decision === 'verified' ? 'VERIFICATION_APPROVED' : 'VERIFICATION_REJECTED',
            'verification_request',
            requestId,
            `${decision.toUpperCase()} for ${targetReq.userName} (${targetReq.requestedRole})`,
          );
          pushToast({
            type: 'success',
            title: `Verification ${decision}`,
            description: `${targetReq.userName} updated.`,
          });
        });
        return;
      }

      setState((prev) => ({
        ...prev,
        verificationRequests: prev.verificationRequests.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: decision,
                notes: notes ?? r.notes,
                reviewedBy: currentUser.fullName,
                reviewedAt: new Date().toISOString(),
              }
            : r,
        ),
        users: prev.users.map((u) => {
          if (u.id !== targetReq.userId) return u;
          const nextRoles =
            decision === 'verified' && !u.roles.includes(targetReq.requestedRole)
              ? [...u.roles, targetReq.requestedRole]
              : u.roles;
          return {
            ...u,
            collegeId: targetReq.collegeId,
            branchId: targetReq.branchId,
            semesterId: targetReq.semesterId,
            divisionId: targetReq.divisionId,
            requestedRole: decision === 'verified' && u.id === targetReq.userId
              ? targetReq.requestedRole
              : u.requestedRole,
            verificationStatus:
              decision === 'verified'
                ? 'verified'
                : u.roles.includes('student') && Boolean(u.collegeId) && u.verificationStatus !== 'suspended'
                  ? u.verificationStatus === 'verified'
                    ? 'verified'
                    : 'unverified'
                  : 'rejected',
            roles: nextRoles,
          };
        }),
      }));

      appendAuditLog(
        decision === 'verified' ? 'VERIFICATION_APPROVED' : 'VERIFICATION_REJECTED',
        'verification_request',
        requestId,
        `${decision.toUpperCase()} for ${targetReq.userName} (${targetReq.requestedRole})`,
      );
      pushToast({
        type: 'success',
        title: `Verification ${decision}`,
        description: `${targetReq.userName} updated.`,
      });
    },
    [appendAuditLog, currentUser, pushToast, state.verificationRequests],
  );

  const resetDemoData = useCallback(() => {
    const fresh = buildInitialState();
    setState(fresh);
    setCurrentUserId('usr_student');
    localStorage.removeItem(STORAGE_KEY);
    pushToast({ type: 'info', title: 'Demo workspace reset to initial seed state' });
  }, [pushToast]);

  // --- Academics ---
  const markAttendance = useCallback(
    (input: { subjectId: string; date: string; slotLabel: string; status: AttendanceStatus; note?: string }) => {
      if (!currentUser?.collegeId) return;
      const now = new Date().toISOString();
      const rec: AttendanceRecord = {
        id: generateId('att'),
        collegeId: currentUser.collegeId,
        userId: currentUser.id,
        subjectId: input.subjectId,
        date: input.date,
        slotLabel: input.slotLabel,
        status: input.status,
        source: 'student_maintained',
        note: input.note,
        updatedAt: now,
        auditHistory: [
          {
            changedAt: now,
            newStatus: input.status,
            reason: input.note || 'Student-maintained lecture log',
          },
        ],
      };
      setState((prev) => ({ ...prev, attendanceRecords: [rec, ...prev.attendanceRecords] }));
      pushToast({ type: 'success', title: `Marked ${input.status.toUpperCase()}`, description: `${input.date} • ${input.slotLabel}` });
    },
    [currentUser, pushToast],
  );

  const editAttendanceRecord = useCallback(
    (recordId: string, newStatus: AttendanceStatus, reason: string) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        attendanceRecords: prev.attendanceRecords.map((r) => {
          if (r.id !== recordId) return r;
          return {
            ...r,
            status: newStatus,
            updatedAt: now,
            auditHistory: [
              ...r.auditHistory,
              {
                changedAt: now,
                previousStatus: r.status,
                newStatus,
                reason: reason || 'Edited by student',
              },
            ],
          };
        }),
      }));
      pushToast({ type: 'info', title: 'Attendance record updated with audit trail' });
    },
    [pushToast],
  );

  const createAssignment = useCallback(
    (input: Omit<Assignment, 'id' | 'createdAt' | 'authorId' | 'authorName' | 'collegeId'>): { ok: boolean; error?: string } => {
      if (!currentUser?.collegeId) return { ok: false, error: 'College affiliation required.' };
      if (input.sourceType === 'faculty_posted' && !hasAnyRole(currentUser.roles, ['faculty', 'super_admin'])) {
        return { ok: false, error: 'Students cannot post official Faculty assignments.' };
      }
      const created: Assignment = {
        ...input,
        id: generateId('asg'),
        collegeId: currentUser.collegeId,
        authorId: currentUser.id,
        authorName: currentUser.fullName,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, assignments: [created, ...prev.assignments] }));
      pushToast({
        type: 'success',
        title: created.sourceType === 'faculty_posted' ? 'Official assignment published' : 'Student reference assignment shared',
      });
      return { ok: true };
    },
    [currentUser, pushToast],
  );

  const submitAssignment = useCallback(
    (input: { assignmentId: string; fileName: string; fileSizeKb: number; notes: string }) => {
      if (!currentUser?.collegeId) return;
      const sub: AssignmentSubmission = {
        id: generateId('subm'),
        assignmentId: input.assignmentId,
        collegeId: currentUser.collegeId,
        studentId: currentUser.id,
        studentName: currentUser.fullName,
        fileName: input.fileName,
        fileSizeKb: input.fileSizeKb,
        notes: input.notes,
        status: 'submitted',
        submittedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        submissions: [
          sub,
          ...prev.submissions.filter(
            (s) => !(s.assignmentId === input.assignmentId && s.studentId === currentUser.id),
          ),
        ],
      }));
      pushToast({ type: 'success', title: 'Assignment submitted', description: input.fileName });
    },
    [currentUser, pushToast],
  );

  const reviewSubmission = useCallback(
    (submissionId: string, status: 'reviewed' | 'returned', feedback: string, marksAwarded?: number) => {
      if (!currentUser || !hasAnyRole(currentUser.roles, ['faculty', 'super_admin'])) {
        pushToast({ type: 'error', title: 'Only faculty can review submissions.' });
        return;
      }
      const target = state.submissions.find((s) => s.id === submissionId);
      setState((prev) => ({
        ...prev,
        submissions: prev.submissions.map((s) =>
          s.id === submissionId
            ? { ...s, status, feedback, marksAwarded, reviewedAt: new Date().toISOString() }
            : s,
        ),
      }));
      if (target && currentUser.collegeId) {
        pushNotification(
          target.studentId,
          currentUser.collegeId,
          'assignment',
          `Assignment ${status === 'reviewed' ? 'Reviewed' : 'Returned for Corrections'}`,
          feedback,
          '/academics',
        );
      }
      pushToast({ type: 'success', title: `Submission marked ${status}` });
    },
    [currentUser, pushNotification, pushToast, state.submissions],
  );

  const uploadAcademicResource = useCallback(
    (input: Omit<AcademicResource, 'id' | 'createdAt' | 'uploadedById' | 'uploadedByName' | 'rating' | 'ratingCount' | 'helpfulVotes' | 'downloads' | 'collegeId'>) => {
      if (!currentUser?.collegeId) return;
      const res: AcademicResource = {
        ...input,
        id: generateId('res'),
        collegeId: currentUser.collegeId,
        uploadedById: currentUser.id,
        uploadedByName: currentUser.fullName,
        rating: 5.0,
        ratingCount: 1,
        helpfulVotes: 1,
        downloads: 0,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, resources: [res, ...prev.resources] }));
      pushToast({ type: 'success', title: 'Academic resource uploaded', description: res.title });
    },
    [currentUser, pushToast],
  );

  const voteHelpfulResource = useCallback((resourceId: string) => {
    setState((prev) => ({
      ...prev,
      resources: prev.resources.map((r) =>
        r.id === resourceId ? { ...r, helpfulVotes: r.helpfulVotes + 1 } : r,
      ),
    }));
  }, []);

  const requestMissingResource = useCallback(
    (input: { subjectId: string; title: string; resourceType: AcademicResource['resourceType'] }) => {
      if (!currentUser?.collegeId) return;
      const req: ResourceRequest = {
        id: generateId('rreq'),
        collegeId: currentUser.collegeId,
        subjectId: input.subjectId,
        title: input.title,
        resourceType: input.resourceType,
        requestedByName: currentUser.fullName,
        upvotes: 1,
        status: 'open',
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, resourceRequests: [req, ...prev.resourceRequests] }));
      pushToast({ type: 'success', title: 'Resource request posted' });
    },
    [currentUser, pushToast],
  );

  const importTimetableEntries = useCallback(
    (entries: Omit<TimetableEntry, 'id' | 'collegeId'>[], markOfficial: boolean) => {
      if (!currentUser?.collegeId) return;
      const canVerifyOfficial = hasAnyRole(currentUser.roles, ['faculty', 'super_admin', 'class_representative']);
      const verified = markOfficial && canVerifyOfficial;
      const mapped: TimetableEntry[] = entries.map((e) => ({
        ...e,
        id: generateId('tt'),
        collegeId: currentUser.collegeId!,
        isVerifiedOfficial: verified,
      }));
      setState((prev) => ({ ...prev, timetableEntries: [...mapped, ...prev.timetableEntries] }));
      pushToast({
        type: 'success',
        title: `Imported ${mapped.length} timetable rows`,
        description: verified ? 'Marked as verified campus timetable.' : 'Saved as user-imported draft.',
      });
    },
    [currentUser, pushToast],
  );

  // --- ShareSpace ---
  const createShareListing = useCallback(
    (input: Omit<ShareListing, 'id' | 'collegeId' | 'ownerId' | 'ownerName' | 'rating' | 'createdAt'>) => {
      if (!currentUser?.collegeId) return;
      const listing: ShareListing = {
        ...input,
        id: generateId('shr'),
        collegeId: currentUser.collegeId,
        ownerId: currentUser.id,
        ownerName: currentUser.fullName,
        rating: 5.0,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, shareListings: [listing, ...prev.shareListings] }));
      pushToast({ type: 'success', title: 'ShareSpace listing published' });
    },
    [currentUser, pushToast],
  );

  const requestShareBooking = useCallback(
    (input: { listingId: string; requestType: ShareBookingRequest['requestType']; pickupNote?: string; returnDueDate?: string }) => {
      if (!currentUser?.collegeId) return;
      const listing = state.shareListings.find((l) => l.id === input.listingId);
      if (!listing) return;
      const booking: ShareBookingRequest = {
        id: generateId('sbk'),
        listingId: listing.id,
        collegeId: currentUser.collegeId,
        requesterId: currentUser.id,
        requesterName: currentUser.fullName,
        ownerId: listing.ownerId,
        requestType: input.requestType,
        status: 'pending',
        paymentStatus: listing.priceInr > 0 ? 'pending_settlement' : 'not_required',
        pickupNote: input.pickupNote,
        returnDueDate: input.returnDueDate,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, shareBookings: [booking, ...prev.shareBookings] }));
      pushNotification(
        listing.ownerId,
        currentUser.collegeId,
        'sharespace',
        `New ${input.requestType} request for ${listing.title}`,
        `${currentUser.fullName} requested this item.`,
        '/sharespace',
      );
      pushToast({ type: 'success', title: 'Request sent to owner' });
    },
    [currentUser, pushNotification, pushToast, state.shareListings],
  );

  const updateShareBookingStatus = useCallback(
    (bookingId: string, status: ShareBookingRequest['status']) => {
      setState((prev) => ({
        ...prev,
        shareBookings: prev.shareBookings.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                status,
                paymentStatus:
                  status === 'completed' && b.paymentStatus === 'pending_settlement'
                    ? 'settled_offline'
                    : b.paymentStatus,
              }
            : b,
        ),
      }));
      pushToast({ type: 'success', title: `Booking marked ${status.replace('_', ' ')}` });
    },
    [pushToast],
  );

  // --- Community ---
  const createCommunityPost = useCallback(
    (input: { groupId: string | null; title: string; content: string; tags: string[]; isAnonymous: boolean }) => {
      if (!currentUser?.collegeId) return;
      const post: CommunityPost = {
        id: generateId('pst'),
        collegeId: currentUser.collegeId,
        groupId: input.groupId,
        authorId: currentUser.id, // Always linked internally for moderation
        authorDisplayName: input.isAnonymous ? 'Anonymous Student' : currentUser.fullName,
        authorRoleLabel: input.isAnonymous ? 'Student (Identity Protected)' : currentUser.roles[0],
        isAnonymous: input.isAnonymous,
        title: input.title,
        content: input.content,
        tags: input.tags,
        likes: 0,
        comments: [],
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, communityPosts: [post, ...prev.communityPosts] }));
      pushToast({ type: 'success', title: 'Discussion posted' });
    },
    [currentUser, pushToast],
  );

  const toggleLikePost = useCallback((postId: string) => {
    setState((prev) => ({
      ...prev,
      communityPosts: prev.communityPosts.map((p) =>
        p.id === postId
          ? {
              ...p,
              likedByMe: !p.likedByMe,
              likes: p.likedByMe ? Math.max(0, p.likes - 1) : p.likes + 1,
            }
          : p,
      ),
    }));
  }, []);

  const addCommentToPost = useCallback(
    (postId: string, content: string) => {
      if (!currentUser) return;
      setState((prev) => ({
        ...prev,
        communityPosts: prev.communityPosts.map((p) =>
          p.id === postId
            ? {
                ...p,
                comments: [
                  ...p.comments,
                  {
                    id: generateId('cmt'),
                    authorId: currentUser.id,
                    authorName: currentUser.fullName,
                    content,
                    createdAt: new Date().toISOString(),
                  },
                ],
              }
            : p,
        ),
      }));
    },
    [currentUser],
  );

  const reportItem = useCallback(
    (targetType: string, targetId: string, reason: string) => {
      appendAuditLog('CONTENT_REPORTED', targetType, targetId, reason);
      setState((prev) => ({
        ...prev,
        communityPosts: prev.communityPosts.map((p) => (p.id === targetId ? { ...p, isReported: true } : p)),
        shareListings: prev.shareListings.map((l) => (l.id === targetId ? { ...l, isReported: true } : l)),
        resources: prev.resources.map((r) => (r.id === targetId ? { ...r, isReported: true } : r)),
      }));
      pushToast({ type: 'info', title: 'Report logged for moderators' });
    },
    [appendAuditLog, pushToast],
  );

  const sendDirectMessage = useCallback(
    (threadId: string, body: string) => {
      if (!currentUser) return;
      setState((prev) => ({
        ...prev,
        dmThreads: prev.dmThreads.map((t) =>
          t.id === threadId
            ? {
                ...t,
                messages: [
                  ...t.messages,
                  {
                    id: generateId('msg'),
                    senderId: currentUser.id,
                    senderName: currentUser.fullName,
                    body,
                    sentAt: new Date().toISOString(),
                  },
                ],
              }
            : t,
        ),
      }));
    },
    [currentUser],
  );

  const startDirectConversation = useCallback(
    (recipientId: string, topic: string, firstMessage: string): string => {
      if (!currentUser?.collegeId) return '';
      const recipient = state.users.find((u) => u.id === recipientId);
      const id = generateId('dm');
      const thread: DirectMessageThread = {
        id,
        collegeId: currentUser.collegeId,
        participantIds: [currentUser.id, recipientId],
        participantNames: [currentUser.fullName, recipient?.fullName ?? 'Campus Member'],
        topic,
        messages: [
          {
            id: generateId('msg'),
            senderId: currentUser.id,
            senderName: currentUser.fullName,
            body: firstMessage,
            sentAt: new Date().toISOString(),
          },
        ],
      };
      setState((prev) => ({ ...prev, dmThreads: [thread, ...prev.dmThreads] }));
      pushToast({ type: 'success', title: `Started conversation with ${recipient?.fullName ?? 'Member'}` });
      return id;
    },
    [currentUser, pushToast, state.users],
  );

  // --- Senior Connect ---
  const requestMentorship = useCallback(
    (mentorId: string, topic: string, message: string) => {
      if (!currentUser?.collegeId) return;
      const mentor = state.mentors.find((m) => m.id === mentorId);
      if (!mentor) return;
      const req: MentorshipRequest = {
        id: generateId('mreq'),
        collegeId: currentUser.collegeId,
        mentorId: mentor.id,
        mentorName: mentor.name,
        studentId: currentUser.id,
        studentName: currentUser.fullName,
        topic,
        message,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, mentorshipRequests: [req, ...prev.mentorshipRequests] }));
      pushNotification(
        mentor.userId,
        currentUser.collegeId,
        'mentorship',
        'New mentorship request',
        `${currentUser.fullName}: ${topic}`,
        '/senior-connect',
      );
      pushToast({ type: 'success', title: 'Mentorship request sent' });
    },
    [currentUser, pushNotification, pushToast, state.mentors],
  );

  const respondMentorshipRequest = useCallback(
    (requestId: string, status: 'accepted' | 'declined' | 'completed') => {
      setState((prev) => ({
        ...prev,
        mentorshipRequests: prev.mentorshipRequests.map((r) =>
          r.id === requestId ? { ...r, status } : r,
        ),
      }));
      pushToast({ type: 'success', title: `Mentorship request ${status}` });
    },
    [pushToast],
  );

  // --- Food Express ---
  const placeFoodOrder = useCallback(
    (input: {
      items: { foodItemId: string; name: string; qty: number; unitPriceInr: number }[];
      orderType: 'immediate' | 'scheduled';
      slotId: string;
      deliveryBuilding: string;
      deliveryFloor: string;
      deliveryRoom: string;
      deliveryInstructions?: string;
      paymentMethod: FoodPaymentMethod;
    }): { ok: boolean; order?: FoodOrder; error?: string } => {
      if (!currentUser?.collegeId) return { ok: false, error: 'College verification required.' };
      if (input.items.length === 0) return { ok: false, error: 'Cart is empty.' };

      const slot = state.deliverySlots.find((s) => s.id === input.slotId);
      if (!slot) return { ok: false, error: 'Selected delivery slot was not found.' };
      if (slot.currentOrders >= slot.maxCapacity) {
        return { ok: false, error: `Slot "${slot.label}" is at full capacity. Please select the next available slot.` };
      }

      const totalInr = input.items.reduce((sum, item) => sum + item.qty * item.unitPriceInr, 0);
      const pin = String(Math.floor(1000 + Math.random() * 9000));
      const now = new Date().toISOString();
      const order: FoodOrder = {
        id: generateId('ord'),
        orderNumber: `COS-${Math.floor(1000 + Math.random() * 9000)}`,
        collegeId: currentUser.collegeId,
        canteenId: 'cnt_nmiet_main',
        studentId: currentUser.id,
        studentName: currentUser.fullName,
        items: input.items,
        totalInr,
        orderType: input.orderType,
        scheduledSlotLabel: slot.label,
        deliveryBuilding: input.deliveryBuilding,
        deliveryFloor: input.deliveryFloor,
        deliveryRoom: input.deliveryRoom,
        deliveryInstructions: input.deliveryInstructions,
        deliveryPin: pin,
        status: 'placed',
        paymentMethod: input.paymentMethod,
        // Never mark online payment paid_verified on the frontend!
        paymentStatus: input.paymentMethod === 'online_gateway' ? 'pending_verification' : 'unpaid',
        statusHistory: [{ status: 'placed', at: now, actor: currentUser.fullName }],
        createdAt: now,
      };

      setState((prev) => ({
        ...prev,
        foodOrders: [order, ...prev.foodOrders],
        deliverySlots: prev.deliverySlots.map((s) =>
          s.id === slot.id ? { ...s, currentOrders: s.currentOrders + 1 } : s,
        ),
      }));

      pushToast({
        type: 'success',
        title: `Order ${order.orderNumber} placed!`,
        description: `Delivery PIN: ${order.deliveryPin} • Share only at handover.`,
      });
      return { ok: true, order };
    },
    [currentUser, pushToast, state.deliverySlots],
  );

  const transitionFoodOrderStatus = useCallback(
    (orderId: string, nextStatus: FoodOrderStatus): { ok: boolean; error?: string } => {
      if (!currentUser) return { ok: false, error: 'Authentication required.' };
      const order = state.foodOrders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: 'Order not found.' };

      const check = canTransitionOrder(
        order.status,
        nextStatus,
        currentUser.roles,
        order.studentId === currentUser.id,
      );
      if (!check.allowed) {
        pushToast({ type: 'error', title: 'Transition blocked', description: check.reason });
        return { ok: false, error: check.reason };
      }

      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        foodOrders: prev.foodOrders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: nextStatus,
                statusHistory: [...o.statusHistory, { status: nextStatus, at: now, actor: currentUser.fullName }],
              }
            : o,
        ),
      }));

      pushNotification(
        order.studentId,
        order.collegeId,
        'food',
        `Order ${order.orderNumber}: ${nextStatus.replace(/_/g, ' ')}`,
        `Updated by ${currentUser.fullName}`,
        '/food-express',
      );
      pushToast({ type: 'success', title: `Order ${order.orderNumber} → ${nextStatus.replace(/_/g, ' ')}` });
      return { ok: true };
    },
    [currentUser, pushNotification, pushToast, state.foodOrders],
  );

  const assignDeliveryPartner = useCallback(
    (orderId: string, deliveryUserId: string) => {
      if (!currentUser || !hasAnyRole(currentUser.roles, ['canteen_owner', 'canteen_employee', 'super_admin'])) {
        pushToast({ type: 'error', title: 'Only canteen staff can assign deliveries.' });
        return;
      }
      const staff = state.users.find((u) => u.id === deliveryUserId);
      if (!staff) return;
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        foodOrders: prev.foodOrders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: 'assigned',
                assignedDeliveryId: staff.id,
                assignedDeliveryName: staff.fullName,
                statusHistory: [
                  ...o.statusHistory,
                  { status: 'assigned', at: now, actor: `${currentUser.fullName} → ${staff.fullName}` },
                ],
              }
            : o,
        ),
      }));
      pushToast({ type: 'success', title: `Assigned to ${staff.fullName}` });
    },
    [currentUser, pushToast, state.users],
  );

  const verifyFoodDeliveryPin = useCallback(
    (orderId: string, pin: string): { ok: boolean; error?: string } => {
      if (!currentUser) return { ok: false, error: 'Sign in required.' };
      const order = state.foodOrders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: 'Order not found.' };

      const res = verifyDeliveryPinAndComplete(order, pin, currentUser.roles, currentUser.fullName);
      if (!res.ok || !res.updatedOrder) {
        pushToast({ type: 'error', title: 'PIN verification failed', description: res.error });
        return { ok: false, error: res.error };
      }
      setState((prev) => ({
        ...prev,
        foodOrders: prev.foodOrders.map((o) => (o.id === orderId ? res.updatedOrder! : o)),
      }));
      pushToast({ type: 'success', title: `Order ${order.orderNumber} delivered!` });
      return { ok: true };
    },
    [currentUser, pushToast, state.foodOrders],
  );

  const recordFoodPaymentCollection = useCallback(
    (orderId: string, method: FoodPaymentMethod): { ok: boolean; error?: string } => {
      if (!currentUser) return { ok: false, error: 'Sign in required.' };
      const order = state.foodOrders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: 'Order not found.' };

      const res = recordDeliveryPaymentCollection(order, method, currentUser.roles);
      if (!res.ok || !res.paymentStatus) {
        pushToast({ type: 'error', title: 'Payment update blocked', description: res.error });
        return { ok: false, error: res.error };
      }
      setState((prev) => ({
        ...prev,
        foodOrders: prev.foodOrders.map((o) =>
          o.id === orderId ? { ...o, paymentStatus: res.paymentStatus! } : o,
        ),
      }));
      pushToast({ type: 'success', title: `Payment collected (${method.replace(/_/g, ' ')})` });
      return { ok: true };
    },
    [currentUser, pushToast, state.foodOrders],
  );

  const toggleFoodAvailability = useCallback((foodItemId: string) => {
    setState((prev) => ({
      ...prev,
      foodItems: prev.foodItems.map((f) =>
        f.id === foodItemId ? { ...f, available: !f.available } : f,
      ),
    }));
  }, []);

  const addFoodMenuItem = useCallback(
    (input: Omit<FoodItem, 'id' | 'collegeId' | 'canteenId'>) => {
      if (!currentUser?.collegeId) return;
      const item: FoodItem = {
        ...input,
        id: generateId('fd'),
        collegeId: currentUser.collegeId,
        canteenId: 'cnt_nmiet_main',
      };
      setState((prev) => ({ ...prev, foodItems: [item, ...prev.foodItems] }));
      pushToast({ type: 'success', title: `Added "${item.name}" to canteen menu` });
    },
    [currentUser, pushToast],
  );

  const reportFoodOrderIssue = useCallback(
    (orderId: string, issue: string) => {
      setState((prev) => ({
        ...prev,
        foodOrders: prev.foodOrders.map((o) =>
          o.id === orderId ? { ...o, issueReported: issue } : o,
        ),
      }));
      pushToast({ type: 'info', title: 'Order issue sent to canteen manager' });
    },
    [pushToast],
  );

  // --- Events, Clubs, Opportunities, Helpdesk ---
  const toggleEventRegistration = useCallback(
    (eventId: string) => {
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) => {
          if (e.id !== eventId) return e;
          const nextReg = !e.isRegistered;
          return {
            ...e,
            isRegistered: nextReg,
            registeredCount: nextReg ? e.registeredCount + 1 : Math.max(0, e.registeredCount - 1),
          };
        }),
      }));
      pushToast({ type: 'success', title: 'Event registration updated' });
    },
    [pushToast],
  );

  const toggleClubMembership = useCallback(
    (clubId: string) => {
      setState((prev) => ({
        ...prev,
        clubs: prev.clubs.map((c) => {
          if (c.id !== clubId) return c;
          const nextJoined = !c.joined;
          return {
            ...c,
            joined: nextJoined,
            memberCount: nextJoined ? c.memberCount + 1 : Math.max(0, c.memberCount - 1),
          };
        }),
      }));
      pushToast({ type: 'success', title: 'Club membership updated' });
    },
    [pushToast],
  );

  const createOpportunity = useCallback(
    (input: Omit<Opportunity, 'id' | 'collegeId' | 'verifiedByModerator'>): { ok: boolean; error?: string } => {
      if (!currentUser?.collegeId) return { ok: false, error: 'College required.' };
      if (!hasAnyRole(currentUser.roles, ['moderator', 'super_admin', 'faculty'])) {
        return { ok: false, error: 'Only authorized moderators, faculty, or admins can publish verified opportunities.' };
      }
      const opp: Opportunity = {
        ...input,
        id: generateId('opp'),
        collegeId: currentUser.collegeId,
        verifiedByModerator: true,
      };
      setState((prev) => ({ ...prev, opportunities: [opp, ...prev.opportunities] }));
      pushToast({ type: 'success', title: 'Verified opportunity published' });
      return { ok: true };
    },
    [currentUser, pushToast],
  );

  const toggleSaveOpportunity = useCallback((opportunityId: string) => {
    setState((prev) => ({
      ...prev,
      opportunities: prev.opportunities.map((o) =>
        o.id === opportunityId ? { ...o, saved: !o.saved } : o,
      ),
    }));
  }, []);

  const createHelpdeskTicket = useCallback(
    (input: {
      category: HelpdeskTicket['category'];
      title: string;
      description: string;
      location: string;
      priority: HelpdeskTicket['priority'];
      attachmentName?: string;
    }) => {
      if (!currentUser?.collegeId) return;
      const now = new Date().toISOString();
      const deptMap: Record<HelpdeskTicket['category'], string> = {
        'Classroom issues': 'Academic Facilities',
        'Laboratory issues': 'Lab Maintenance',
        'Library issues': 'Central Library Desk',
        'Canteen issues': 'Canteen & Food Committee',
        'Internet and Wi-Fi': 'Campus IT & Network',
        'Cleaning and maintenance': 'Housekeeping & Maintenance',
        'Other campus issues': 'Campus Operations',
      };
      const ticket: HelpdeskTicket = {
        id: generateId('tkt'),
        ticketCode: `HLP-${Math.floor(300 + Math.random() * 699)}`,
        collegeId: currentUser.collegeId,
        reporterId: currentUser.id,
        reporterName: currentUser.fullName,
        category: input.category,
        title: input.title,
        description: input.description,
        location: input.location,
        priority: input.priority,
        status: 'Open',
        assignedDepartment: deptMap[input.category],
        attachmentName: input.attachmentName,
        updates: [{ at: now, author: currentUser.fullName, message: 'Ticket submitted.' }],
        createdAt: now,
      };
      setState((prev) => ({ ...prev, helpdeskTickets: [ticket, ...prev.helpdeskTickets] }));
      pushToast({ type: 'success', title: `Ticket ${ticket.ticketCode} submitted` });
    },
    [currentUser, pushToast],
  );

  const updateHelpdeskTicketStatus = useCallback(
    (ticketId: string, status: TicketStatus, resolutionNotes?: string) => {
      if (!currentUser) return;
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        helpdeskTickets: prev.helpdeskTickets.map((t) =>
          t.id === ticketId
            ? {
                ...t,
                status,
                resolutionNotes: resolutionNotes ?? t.resolutionNotes,
                updates: [
                  ...t.updates,
                  {
                    at: now,
                    author: currentUser.fullName,
                    message: resolutionNotes ? `Status → ${status}: ${resolutionNotes}` : `Status updated to ${status}`,
                  },
                ],
              }
            : t,
        ),
      }));
      pushToast({ type: 'success', title: `Ticket updated to ${status}` });
    },
    [currentUser, pushToast],
  );

  // --- Notifications & Admin ---
  const markNotificationRead = useCallback((notificationId: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === notificationId ? { ...n, read: true } : n,
      ),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const createCollege = useCallback(
    (input: Omit<College, 'id' | 'isActive'>) => {
      if (!currentUser || !hasAnyRole(currentUser.roles, ['super_admin'])) {
        pushToast({ type: 'error', title: 'Super Admin access required.' });
        return;
      }
      const college: College = { ...input, id: generateId('col'), isActive: true };
      setState((prev) => ({ ...prev, colleges: [...prev.colleges, college] }));
      appendAuditLog('COLLEGE_CREATED', 'college', college.id, `Created college ${college.shortName}`);
      pushToast({ type: 'success', title: `College ${college.shortName} created` });
    },
    [appendAuditLog, currentUser, pushToast],
  );

  const updateCollegeThreshold = useCallback(
    (collegeId: string, threshold: number) => {
      setState((prev) => ({
        ...prev,
        colleges: prev.colleges.map((c) =>
          c.id === collegeId ? { ...c, attendanceThreshold: threshold } : c,
        ),
      }));
      pushToast({ type: 'success', title: `Attendance threshold set to ${threshold}%` });
    },
    [pushToast],
  );

  const assignUserRole = useCallback(
    (userId: string, role: UserRole, branchId?: string) => {
      if (!currentUser || !hasAnyRole(currentUser.roles, ['super_admin'])) {
        pushToast({ type: 'error', title: 'Only Super Admin can assign roles.' });
        return;
      }
      const targetUser = state.users.find((user) => user.id === userId);
      if (supabase && targetUser?.collegeId) {
        void supabase.rpc('manage_college_role', {
          p_user_id: userId,
          p_college_id: targetUser.collegeId,
          p_role_key: role,
          p_grant: true,
          p_branch_id: branchId ?? targetUser.departmentBranchId ?? targetUser.branchId ?? null,
        }).then(({ error }) => {
          if (error) {
            pushToast({ type: 'error', title: 'Could not grant role', description: error.message });
            return;
          }
          setState((prev) => ({
            ...prev,
            users: prev.users.map((user) =>
              user.id === userId && !user.roles.includes(role)
                ? {
                    ...user,
                    roles: [...user.roles, role],
                    departmentBranchId: role === 'hod'
                      ? branchId ?? targetUser.departmentBranchId ?? targetUser.branchId
                      : user.departmentBranchId,
                  }
                : user,
            ),
          }));
          appendAuditLog('ROLE_GRANTED', 'user', userId, `Granted role ${role}`);
          pushToast({ type: 'success', title: `Role ${role} granted` });
        });
        return;
      }
      if (supabase) {
        pushToast({ type: 'error', title: 'Could not grant role', description: 'The target user must belong to a college before a role can be assigned.' });
        return;
      }
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId && !u.roles.includes(role)
            ? { ...u, roles: [...u.roles, role], departmentBranchId: role === 'hod' ? branchId ?? u.departmentBranchId : u.departmentBranchId }
            : u,
        ),
      }));
      appendAuditLog('ROLE_GRANTED', 'user', userId, `Granted role ${role}`);
      pushToast({ type: 'success', title: `Role ${role} granted` });
    },
    [appendAuditLog, currentUser, pushToast, state.users],
  );

  const revokeUserRole = useCallback(
    (userId: string, role: UserRole) => {
      if (!currentUser || !hasAnyRole(currentUser.roles, ['super_admin'])) return;
      const targetUser = state.users.find((user) => user.id === userId);
      if (supabase && targetUser?.collegeId) {
        void supabase.rpc('manage_college_role', {
          p_user_id: userId,
          p_college_id: targetUser.collegeId,
          p_role_key: role,
          p_grant: false,
        }).then(({ error }) => {
          if (error) {
            pushToast({ type: 'error', title: 'Could not revoke role', description: error.message });
            return;
          }
          setState((prev) => ({
            ...prev,
            users: prev.users.map((user) =>
              user.id === userId ? { ...user, roles: user.roles.filter((item) => item !== role) } : user,
            ),
          }));
          appendAuditLog('ROLE_REVOKED', 'user', userId, `Revoked role ${role}`);
          pushToast({ type: 'info', title: `Role ${role} revoked` });
        });
        return;
      }
      if (supabase) return;
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId ? { ...u, roles: u.roles.filter((r) => r !== role) } : u,
        ),
      }));
      appendAuditLog('ROLE_REVOKED', 'user', userId, `Revoked role ${role}`);
      pushToast({ type: 'info', title: `Role ${role} revoked` });
    },
    [appendAuditLog, currentUser, pushToast, state.users],
  );

  const updateUserVerificationStatus = useCallback(
    (userId: string, status: VerificationStatus) => {
      if (!currentUser || !hasAnyRole(currentUser.roles, ['moderator', 'super_admin'])) return;
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, verificationStatus: status } : u)),
      }));
      appendAuditLog('VERIFICATION_STATUS_UPDATED', 'user', userId, `Set status to ${status}`);
      pushToast({ type: 'success', title: `User status updated to ${status}` });
    },
    [appendAuditLog, currentUser, pushToast],
  );

  const value: CampusContextValue = {
    isDemoMode,
    isAuthReady,
    isPasswordRecovery,
    theme,
    toggleTheme,
    currentUser,
    activeRole,
    selectActiveRole,
    activeCollege,
    state,
    toasts,
    pushToast,
    dismissToast,
  loginWithEmail,
  loginWithGoogle,
  resendEmailConfirmation,
  sendPasswordReset,
  updatePassword,
  registerAccount,
  logout,
    switchDemoPersona,
    submitVerificationRequest,
    reviewVerificationRequest,
    resetDemoData,
    markAttendance,
    editAttendanceRecord,
    createAssignment,
    submitAssignment,
    reviewSubmission,
    uploadAcademicResource,
    voteHelpfulResource,
    requestMissingResource,
    importTimetableEntries,
    createShareListing,
    requestShareBooking,
    updateShareBookingStatus,
    createCommunityPost,
    toggleLikePost,
    addCommentToPost,
    reportItem,
    sendDirectMessage,
    startDirectConversation,
    requestMentorship,
    respondMentorshipRequest,
    placeFoodOrder,
    transitionFoodOrderStatus,
    assignDeliveryPartner,
    verifyFoodDeliveryPin,
    recordFoodPaymentCollection,
    toggleFoodAvailability,
    addFoodMenuItem,
    reportFoodOrderIssue,
    toggleEventRegistration,
    toggleClubMembership,
    createOpportunity,
    toggleSaveOpportunity,
    createHelpdeskTicket,
    updateHelpdeskTicketStatus,
    markNotificationRead,
    markAllNotificationsRead,
    createCollege,
    updateCollegeThreshold,
    assignUserRole,
    revokeUserRole,
    updateUserVerificationStatus,
  };

  return <CampusContext.Provider value={value}>{children}</CampusContext.Provider>;
};

export function useCampus(): CampusContextValue {
  const ctx = useContext(CampusContext);
  if (!ctx) {
    throw new Error('useCampus must be used inside CampusProvider');
  }
  return ctx;
}
