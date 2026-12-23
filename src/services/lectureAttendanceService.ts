export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface LectureSurveyQuestion {
  id: string;
  prompt: string;
  type: 'text' | 'choice' | 'rating';
  options?: string[];
}

export interface LectureAttendanceSession {
  id: string;
  collegeId: string;
  branchId: string;
  semesterId: string;
  divisionId: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  facultyId: string;
  facultyName: string;
  startsAt: string;
  endsAt: string;
  geofenceLatitude: number;
  geofenceLongitude: number;
  geofenceRadiusM: number;
  surveyEnabled: boolean;
  surveyRequired: boolean;
  surveyQuestions: LectureSurveyQuestion[];
  createdAt: string;
}

export interface LectureCheckIn {
  id: string;
  sessionId: string;
  collegeId: string;
  studentId: string;
  studentName?: string;
  enrollmentNo?: string;
  status: 'pending_feedback' | 'present';
  distanceM: number;
  accuracyM: number;
  checkedInAt: string;
}

export interface LectureSurveyResponse {
  id: string;
  sessionId: string;
  collegeId: string;
  studentId: string;
  studentName?: string;
  answers: Record<string, string>;
  submittedAt: string;
}

export interface LectureAttendanceData {
  sessions: LectureAttendanceSession[];
  checkIns: LectureCheckIn[];
  surveyResponses: LectureSurveyResponse[];
}

export const EMPTY_LECTURE_ATTENDANCE_DATA: LectureAttendanceData = {
  sessions: [],
  checkIns: [],
  surveyResponses: [],
};

export function distanceBetweenPointsMeters(from: GeoPoint, to: GeoPoint): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDelta = toRadians(to.latitude - from.latitude);
  const longitudeDelta = toRadians(to.longitude - from.longitude);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) *
      Math.cos(toRadians(to.latitude)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return Math.round(6_371_000 * 2 * Math.asin(Math.sqrt(haversine)));
}

export function requestCurrentLocation(): Promise<GeolocationPosition> {
  if (!navigator.geolocation) {
    return Promise.reject(new Error('This browser does not support location services.'));
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 15_000,
    });
  });
}

export function isPostLectureSurveyOpen(session: LectureAttendanceSession, now = Date.now()): boolean {
  const end = new Date(session.endsAt).getTime();
  return session.surveyEnabled && now >= end && now <= end + 24 * 60 * 60 * 1000;
}
