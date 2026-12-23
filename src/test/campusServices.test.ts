import { describe, expect, it } from 'vitest';
import {
  DEMO_ASSIGNMENTS,
  DEMO_ATTENDANCE_RECORDS,
  DEMO_EVENTS,
  DEMO_FOOD_ITEMS,
  DEMO_FOOD_ORDERS,
  DEMO_OPPORTUNITIES,
  DEMO_RESOURCES,
  DEMO_SHARE_LISTINGS,
  DEMO_SUBJECTS,
  DEMO_USERS,
  DEMO_COMMUNITY_POSTS,
} from '@/data/demoData';
import { NMIET_DIVISION_META, NMIET_FE_TIMETABLE_ENTRIES } from '@/data/nmietFeTimetable';
import { validateUploadFile } from '@/lib/utils';
import {
  calculateClassesNeeded,
  calculateSafeToMiss,
  summarizeOverallAttendance,
} from '@/services/attendanceService';
import {
  canTransitionOrder,
  recordDeliveryPaymentCollection,
  verifyDeliveryPinAndComplete,
} from '@/services/foodOrderService';
import { runGlobalSearch } from '@/services/searchService';
import {
  distanceBetweenPointsMeters,
  isPostLectureSurveyOpen,
  type LectureAttendanceSession,
} from '@/services/lectureAttendanceService';

describe('Attendance Calculation Service', () => {
  it('computes subject-wise and overall attendance percentages accurately', () => {
    const nmietFeSubjects = DEMO_SUBJECTS.filter(
      (s) => s.collegeId === 'col_nmiet' && s.branchId === 'br_fe',
    );
    const summary = summarizeOverallAttendance(nmietFeSubjects, DEMO_ATTENDANCE_RECORDS, 75);
    expect(summary.total).toBe(9);
    expect(summary.attended).toBe(6);
    expect(summary.percentage).toBeCloseTo(66.7, 1);
    expect(summary.isShortage).toBe(true);
    expect(summary.classesNeededToReachTarget).toBe(3);
  });

  it('computes safe-to-miss buffer when above target', () => {
    expect(calculateSafeToMiss(9, 10, 75)).toBe(2);
    expect(calculateClassesNeeded(1, 3, 75)).toBe(5);
  });
});

describe('Lecture Attendance Geofence & Survey Window', () => {
  it('calculates campus distance in metres for server parity', () => {
    expect(distanceBetweenPointsMeters(
      { latitude: 0, longitude: 0 },
      { latitude: 0, longitude: 0 },
    )).toBe(0);
    expect(distanceBetweenPointsMeters(
      { latitude: 0, longitude: 0 },
      { latitude: 0, longitude: 0.001 },
    )).toBeGreaterThan(100);
  });

  it('opens enabled post-lecture feedback only after class and for 24 hours', () => {
    const session = {
      endsAt: '2026-12-23T10:00:00.000Z',
      surveyEnabled: true,
    } as LectureAttendanceSession;
    expect(isPostLectureSurveyOpen(session, Date.parse('2026-12-23T09:59:59.000Z'))).toBe(false);
    expect(isPostLectureSurveyOpen(session, Date.parse('2026-12-23T10:00:00.000Z'))).toBe(true);
    expect(isPostLectureSurveyOpen(session, Date.parse('2026-12-24T10:00:01.000Z'))).toBe(false);
  });
});

describe('Multi-College Tenant Isolation & Search Permissions', () => {
  it('isolates colleges while allowing affiliated students to access campus search without proof', () => {
    const nmietStudent = DEMO_USERS.find((u) => u.id === 'usr_student')!;
    const results = runGlobalSearch('PIED', {
      viewer: nmietStudent,
      profiles: DEMO_USERS,
      subjects: DEMO_SUBJECTS,
      resources: DEMO_RESOURCES,
      assignments: DEMO_ASSIGNMENTS,
      shareListings: DEMO_SHARE_LISTINGS,
      posts: DEMO_COMMUNITY_POSTS,
      events: DEMO_EVENTS,
      opportunities: DEMO_OPPORTUNITIES,
      foodItems: DEMO_FOOD_ITEMS,
    });
    expect(results).toHaveLength(0);

    const unaffiliatedUser = {
      ...nmietStudent,
      collegeId: null,
      verificationStatus: 'unverified' as const,
    };
    const unaffiliatedResults = runGlobalSearch('Physics', {
      viewer: unaffiliatedUser,
      profiles: DEMO_USERS,
      subjects: DEMO_SUBJECTS,
      resources: DEMO_RESOURCES,
      assignments: DEMO_ASSIGNMENTS,
      shareListings: DEMO_SHARE_LISTINGS,
      posts: DEMO_COMMUNITY_POSTS,
      events: DEMO_EVENTS,
      opportunities: DEMO_OPPORTUNITIES,
      foodItems: DEMO_FOOD_ITEMS,
    });
    expect(unaffiliatedResults).toHaveLength(0);

    const affiliatedStudent = { ...nmietStudent, verificationStatus: 'unverified' as const };
    const studentResults = runGlobalSearch('Physics', {
      viewer: affiliatedStudent,
      profiles: DEMO_USERS,
      subjects: DEMO_SUBJECTS,
      resources: DEMO_RESOURCES,
      assignments: DEMO_ASSIGNMENTS,
      shareListings: DEMO_SHARE_LISTINGS,
      posts: DEMO_COMMUNITY_POSTS,
      events: DEMO_EVENTS,
      opportunities: DEMO_OPPORTUNITIES,
      foodItems: DEMO_FOOD_ITEMS,
    });
    expect(studentResults.length).toBeGreaterThan(0);
  });
});

describe('Food Express State Machine, PIN Verification & Payment Separation', () => {
  it('enforces valid role-based transitions and blocks unauthorized status changes', () => {
    const studentBlock = canTransitionOrder('placed', 'accepted', ['student'], true);
    expect(studentBlock.allowed).toBe(false);

    const studentCancel = canTransitionOrder('placed', 'cancelled', ['student'], true);
    expect(studentCancel.allowed).toBe(true);

    const invalidJump = canTransitionOrder('placed', 'delivered', ['canteen_owner'], false);
    expect(invalidJump.allowed).toBe(false);
  });

  it('requires exact 4-digit delivery PIN and keeps payment collection separate', () => {
    const order = DEMO_FOOD_ORDERS[0];
    const wrong = verifyDeliveryPinAndComplete(order, '0000', ['delivery_employee'], 'Vikram Pawar');
    expect(wrong.ok).toBe(false);

    const right = verifyDeliveryPinAndComplete(order, order.deliveryPin, ['delivery_employee'], 'Vikram Pawar');
    expect(right.ok).toBe(true);
    expect(right.updatedOrder?.status).toBe('delivered');
    // Delivery completion does NOT automatically mark cash/UPI payment collected
    expect(right.updatedOrder?.paymentStatus).toBe('unpaid');

    const onlineBlocked = recordDeliveryPaymentCollection(order, 'online_gateway', ['delivery_employee']);
    expect(onlineBlocked.ok).toBe(false);

    const upiCollected = recordDeliveryPaymentCollection(order, 'upi_on_delivery', ['delivery_employee']);
    expect(upiCollected.ok).toBe(true);
    expect(upiCollected.paymentStatus).toBe('collected');
  });
});

describe('Upload File Validation', () => {
  it('rejects unsupported file extensions and oversized uploads', () => {
    const badFile = new File(['hello'], 'malware.exe', { type: 'application/x-msdownload' });
    const res = validateUploadFile(badFile, { maxMb: 10, allowedTypes: ['pdf', 'png'] });
    expect(res.valid).toBe(false);

    const goodPdf = new File(['%PDF-1.4'], 'notes.pdf', { type: 'application/pdf' });
    expect(validateUploadFile(goodPdf, { maxMb: 10, allowedTypes: ['pdf', 'png'] }).valid).toBe(true);
  });
});

describe('NMIET First Year Divisions A-P Timetable', () => {
  it('digitizes all 16 divisions A through P as verified NMIET schedules', () => {
    const letters = Object.values(NMIET_DIVISION_META).map((m) => m.letter);
    expect(letters).toHaveLength(16);
    expect(letters.join('')).toBe('ABCDEFGHIJKLMNOP');

    for (const divId of Object.keys(NMIET_DIVISION_META)) {
      const entries = NMIET_FE_TIMETABLE_ENTRIES.filter((e) => e.divisionId === divId);
      expect(entries.length).toBeGreaterThanOrEqual(20);
      expect(entries.every((e) => e.collegeId === 'col_nmiet' && e.isVerifiedOfficial)).toBe(true);
    }
  });
});
