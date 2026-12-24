export type UserRole =
  | 'student'
  | 'senior'
  | 'faculty'
  | 'class_representative'
  | 'club_coordinator'
  | 'canteen_owner'
  | 'canteen_employee'
  | 'delivery_employee'
  | 'moderator'
  | 'hod'
  | 'principal'
  | 'super_admin';

export type VerificationStatus =
  | 'unverified'
  | 'verification_pending'
  | 'verified'
  | 'rejected'
  | 'suspended';

export interface College {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  city: string;
  state: string;
  domain: string;
  isActive: boolean;
  attendanceThreshold: number;
  attendanceLatitude?: number | null;
  attendanceLongitude?: number | null;
  attendanceRadiusM?: number;
  logoColor: string;
}

export interface Branch {
  id: string;
  collegeId: string;
  code: string;
  name: string;
}

export interface Semester {
  id: string;
  collegeId: string;
  number: number;
  label: string;
}

export interface Division {
  id: string;
  collegeId: string;
  branchId: string;
  semesterId: string;
  name: string; // e.g., A..P for First Year NMIET
}

export interface Subject {
  id: string;
  collegeId: string;
  branchId: string;
  semesterId: string;
  code: string;
  name: string;
  credits: number;
  facultyName?: string;
  department: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
  collegeId: string | null;
  branchId: string | null;
  semesterId: string | null;
  divisionId: string | null;
  departmentBranchId?: string | null;
  enrollmentNo?: string;
  academicYear?: number;
  batch?: '1' | '2' | '3';
  requestedRole?: UserRole;
  verificationStatus: VerificationStatus;
  roles: UserRole[];
  bio?: string;
  graduationYear?: number;
  isDemoAccount?: boolean;
  createdAt: string;
}

export interface VerificationRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  collegeId: string;
  branchId: string;
  semesterId: string;
  divisionId: string;
  requestedRole: UserRole;
  documentRef: string;
  status: VerificationStatus;
  notes?: string;
  submittedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

// --- Attendance & Timetable ---
export type AttendanceStatus = 'present' | 'absent';

export interface AttendanceRecord {
  id: string;
  collegeId: string;
  userId: string;
  subjectId: string;
  date: string; // YYYY-MM-DD
  slotLabel: string;
  status: AttendanceStatus;
  source: 'student_maintained' | 'faculty_verified';
  note?: string;
  updatedAt: string;
  auditHistory: {
    changedAt: string;
    previousStatus?: AttendanceStatus;
    newStatus: AttendanceStatus;
    reason: string;
  }[];
}

export type DayOfWeek = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';

export interface TimetableEntry {
  id: string;
  collegeId: string;
  divisionId: string;
  batch?: '1' | '2' | '3';
  day: DayOfWeek;
  startTime: string; // HH:mm
  endTime: string;
  subjectId: string | null;
  subjectName: string;
  subjectCode: string;
  facultyName: string;
  classroom: string;
  sessionType: 'Lecture' | 'Lab' | 'Tutorial' | 'Break';
  isVerifiedOfficial: boolean;
  sourceNote: string;
}

export interface AcademicHoliday {
  id: string;
  collegeId: string;
  date: string;
  title: string;
  type: 'holiday' | 'exam';
}

// --- Assignments ---
export type AssignmentStatus = 'pending' | 'submitted' | 'reviewed' | 'returned' | 'overdue';

export interface Assignment {
  id: string;
  collegeId: string;
  branchId: string;
  semesterId: string;
  divisionId: string | null;
  subjectId: string;
  title: string;
  description: string;
  deadline: string;
  authorId: string;
  authorName: string;
  sourceType: 'faculty_posted' | 'student_shared';
  attachmentName?: string;
  maxMarks?: number;
  createdAt: string;
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  collegeId: string;
  studentId: string;
  studentName: string;
  fileName: string;
  fileSizeKb: number;
  notes: string;
  status: AssignmentStatus;
  feedback?: string;
  marksAwarded?: number;
  submittedAt: string;
  reviewedAt?: string;
}

// --- Notes & Resource Library ---
export type AcademicResourceType =
  | 'pdf_notes'
  | 'handwritten_notes'
  | 'pyq'
  | 'sample_paper'
  | 'solved_assignment'
  | 'practical_file'
  | 'lab_manual'
  | 'study_guide';

export interface AcademicResource {
  id: string;
  collegeId: string;
  branchId: string;
  semesterId: string;
  subjectId: string;
  title: string;
  description: string;
  resourceType: AcademicResourceType;
  academicYear: string;
  fileName: string;
  fileSizeLabel: string;
  uploadedById: string;
  uploadedByName: string;
  rating: number;
  ratingCount: number;
  helpfulVotes: number;
  downloads: number;
  createdAt: string;
  isReported?: boolean;
}

export interface ResourceRequest {
  id: string;
  collegeId: string;
  subjectId: string;
  title: string;
  resourceType: AcademicResourceType;
  requestedByName: string;
  upvotes: number;
  status: 'open' | 'fulfilled';
  createdAt: string;
}

// --- ShareSpace ---
export type ShareCategory =
  | 'Books'
  | 'Engineering calculators'
  | 'Tools'
  | 'Lab equipment'
  | 'Project components'
  | 'Electronics'
  | 'Stationery'
  | 'Sports equipment'
  | 'Other useful resources';

export type ShareListingMode = 'free' | 'borrow' | 'rent' | 'sell' | 'wanted';

export interface ShareListing {
  id: string;
  collegeId: string;
  ownerId: string;
  ownerName: string;
  title: string;
  description: string;
  category: ShareCategory;
  mode: ShareListingMode;
  condition: 'New' | 'Like New' | 'Good' | 'Fair';
  priceInr: number; // 0 for free/borrow
  rentPeriod?: 'day' | 'week' | 'semester';
  available: boolean;
  imageUrls: string[];
  rating: number;
  createdAt: string;
  isReported?: boolean;
}

export interface ShareBookingRequest {
  id: string;
  listingId: string;
  collegeId: string;
  requesterId: string;
  requesterName: string;
  ownerId: string;
  requestType: 'borrow' | 'rent' | 'purchase' | 'offer';
  status: 'pending' | 'accepted' | 'rejected' | 'picked_up' | 'returned' | 'completed';
  paymentStatus: 'not_required' | 'pending_settlement' | 'settled_offline';
  pickupNote?: string;
  returnDueDate?: string;
  createdAt: string;
}

// --- Community ---
export type CommunityGroupType = 'branch' | 'semester' | 'interest' | 'study' | 'hackathon';

export interface CommunityGroup {
  id: string;
  collegeId: string;
  name: string;
  description: string;
  type: CommunityGroupType;
  memberCount: number;
}

export interface CommunityPost {
  id: string;
  collegeId: string;
  groupId: string | null;
  authorId: string; // Always linked internally even when isAnonymous is true
  authorDisplayName: string; // 'Anonymous Student' when isAnonymous is true (except for moderators)
  authorRoleLabel: string;
  isAnonymous: boolean;
  title: string;
  content: string;
  tags: string[];
  attachmentLabel?: string;
  likes: number;
  likedByMe?: boolean;
  comments: {
    id: string;
    authorId: string;
    authorName: string;
    content: string;
    createdAt: string;
  }[];
  isReported?: boolean;
  createdAt: string;
}

export interface DirectMessageThread {
  id: string;
  collegeId: string;
  participantIds: string[];
  participantNames: string[];
  topic: string;
  messages: {
    id: string;
    senderId: string;
    senderName: string;
    body: string;
    sentAt: string;
  }[];
}

// --- Senior Connect ---
export interface SeniorMentor {
  id: string;
  collegeId: string;
  userId: string;
  name: string;
  branchName: string;
  graduationYear: number;
  verifiedSenior: boolean;
  specialties: string[];
  availability: 'Available' | 'Limited' | 'Busy';
  rating: number;
  sessionsCompleted: number;
  bio: string;
}

export interface MentorshipRequest {
  id: string;
  collegeId: string;
  mentorId: string;
  mentorName: string;
  studentId: string;
  studentName: string;
  topic: string;
  message: string;
  status: 'pending' | 'accepted' | 'declined' | 'completed';
  createdAt: string;
}

// --- Food Express ---
export type FoodOrderStatus =
  | 'placed'
  | 'accepted'
  | 'rejected'
  | 'preparing'
  | 'ready'
  | 'assigned'
  | 'picked_up'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'
  | 'delivery_failed'
  | 'refund_pending'
  | 'refunded';

export type FoodPaymentMethod = 'cash_on_delivery' | 'upi_on_delivery' | 'online_gateway';
export type FoodPaymentStatus = 'unpaid' | 'pending_verification' | 'collected' | 'paid_verified' | 'refunded';

export interface FoodItem {
  id: string;
  collegeId: string;
  canteenId: string;
  name: string;
  category: 'Breakfast' | 'Meals & Thali' | 'Snacks' | 'Beverages' | 'Desserts';
  description: string;
  priceInr: number;
  available: boolean;
  prepMinutes: number;
  isVeg: boolean;
  imageUrl: string;
}

export interface DeliverySlot {
  id: string;
  collegeId: string;
  label: string;
  maxCapacity: number;
  currentOrders: number;
}

export interface DeliveryLocation {
  id: string;
  collegeId: string;
  building: string;
  floor: string;
  room: string;
  approved: boolean;
}

export interface FoodOrder {
  id: string;
  orderNumber: string;
  collegeId: string;
  canteenId: string;
  studentId: string;
  studentName: string;
  items: {
    foodItemId: string;
    name: string;
    qty: number;
    unitPriceInr: number;
  }[];
  totalInr: number;
  orderType: 'immediate' | 'scheduled';
  scheduledSlotLabel: string;
  deliveryBuilding: string;
  deliveryFloor: string;
  deliveryRoom: string;
  deliveryInstructions?: string;
  deliveryPin: string;
  status: FoodOrderStatus;
  paymentMethod: FoodPaymentMethod;
  paymentStatus: FoodPaymentStatus;
  assignedDeliveryId?: string;
  assignedDeliveryName?: string;
  issueReported?: string;
  statusHistory: {
    status: FoodOrderStatus;
    at: string;
    actor: string;
  }[];
  createdAt: string;
}

// --- Events, Clubs, Opportunities ---
export interface Club {
  id: string;
  collegeId: string;
  name: string;
  category: string;
  description: string;
  coordinatorName: string;
  memberCount: number;
  joined?: boolean;
}

export interface CampusEvent {
  id: string;
  collegeId: string;
  clubId: string;
  clubName: string;
  title: string;
  description: string;
  dateTime: string;
  venue: string;
  capacity: number;
  registeredCount: number;
  isRegistered?: boolean;
  certificateAvailable: boolean;
}

export interface Opportunity {
  id: string;
  collegeId: string;
  title: string;
  organization: string;
  type: 'Internship' | 'Placement' | 'Hackathon' | 'Competition' | 'Scholarship' | 'Workshop';
  location: string;
  deadline: string;
  stipendOrPrize?: string;
  applyUrl: string;
  verifiedByModerator: boolean;
  saved?: boolean;
}

// --- Helpdesk ---
export type TicketCategory =
  | 'Classroom issues'
  | 'Laboratory issues'
  | 'Library issues'
  | 'Canteen issues'
  | 'Internet and Wi-Fi'
  | 'Cleaning and maintenance'
  | 'Other campus issues';

export type TicketStatus = 'Open' | 'Assigned' | 'In Progress' | 'Resolved' | 'Closed';

export interface HelpdeskTicket {
  id: string;
  ticketCode: string;
  collegeId: string;
  reporterId: string;
  reporterName: string;
  category: TicketCategory;
  title: string;
  description: string;
  location: string;
  priority: 'Low' | 'Medium' | 'High';
  status: TicketStatus;
  assignedDepartment: string;
  attachmentName?: string;
  resolutionNotes?: string;
  updates: {
    at: string;
    author: string;
    message: string;
  }[];
  createdAt: string;
}

// --- Notifications & Audit ---
export interface AppNotification {
  id: string;
  collegeId: string;
  userId: string;
  category:
    | 'assignment'
    | 'attendance'
    | 'notes'
    | 'sharespace'
    | 'food'
    | 'message'
    | 'event'
    | 'mentorship'
    | 'helpdesk';
  title: string;
  body: string;
  route: string;
  read: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  collegeId: string;
  actorId: string;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}
