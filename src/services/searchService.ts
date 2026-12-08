import type {
  AcademicResource,
  Assignment,
  CampusEvent,
  CommunityPost,
  FoodItem,
  Opportunity,
  ShareListing,
  Subject,
  UserProfile,
} from '@/types/campus';
import { hasAnyRole } from '@/lib/utils';

export type SearchCategory =
  | 'Students'
  | 'Subjects'
  | 'Notes'
  | 'Assignments'
  | 'Resources'
  | 'Discussions'
  | 'Events'
  | 'Opportunities'
  | 'Food items';

export interface SearchResultItem {
  id: string;
  category: SearchCategory;
  title: string;
  subtitle: string;
  route: string;
}

export interface SearchableDataset {
  viewer: UserProfile;
  profiles: UserProfile[];
  subjects: Subject[];
  resources: AcademicResource[];
  assignments: Assignment[];
  shareListings: ShareListing[];
  posts: CommunityPost[];
  events: CampusEvent[];
  opportunities: Opportunity[];
  foodItems: FoodItem[];
}

/**
 * Executes college-isolated and permission-filtered global search across 9 campus categories.
 */
export function runGlobalSearch(query: string, data: SearchableDataset): SearchResultItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const { viewer } = data;
  const activeCollegeId = viewer.collegeId;
  const isVerified = viewer.verificationStatus === 'verified' || hasAnyRole(viewer.roles, ['super_admin']);

  // Unverified users cannot access college-restricted records
  if (!activeCollegeId || !isVerified) {
    return [];
  }

  const results: SearchResultItem[] = [];

  // 1. Students (only same college, verified profiles)
  data.profiles
    .filter(
      (p) =>
        p.collegeId === activeCollegeId &&
        p.verificationStatus === 'verified' &&
        (p.fullName.toLowerCase().includes(q) || (p.enrollmentNo?.toLowerCase().includes(q) ?? false)),
    )
    .slice(0, 4)
    .forEach((p) => {
      results.push({
        id: `stu-${p.id}`,
        category: 'Students',
        title: p.fullName,
        subtitle: p.enrollmentNo ? `ID: ${p.enrollmentNo}` : 'Verified Campus Member',
        route: '/community',
      });
    });

  // 2. Subjects
  data.subjects
    .filter(
      (s) =>
        s.collegeId === activeCollegeId &&
        (s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)),
    )
    .slice(0, 5)
    .forEach((s) => {
      results.push({
        id: `sub-${s.id}`,
        category: 'Subjects',
        title: `${s.code} — ${s.name}`,
        subtitle: s.department,
        route: `/academics?subject=${s.id}`,
      });
    });

  // 3. Notes & Resources
  data.resources
    .filter(
      (r) =>
        r.collegeId === activeCollegeId &&
        (r.title.toLowerCase().includes(q) || r.description.toLowerCase().includes(q)),
    )
    .slice(0, 5)
    .forEach((r) => {
      results.push({
        id: `res-${r.id}`,
        category: 'Notes',
        title: r.title,
        subtitle: `${r.fileName} • ${r.academicYear}`,
        route: `/academics?tab=resources`,
      });
    });

  // 4. Assignments
  data.assignments
    .filter(
      (a) =>
        a.collegeId === activeCollegeId &&
        (a.title.toLowerCase().includes(q) || a.description.toLowerCase().includes(q)),
    )
    .slice(0, 4)
    .forEach((a) => {
      results.push({
        id: `asg-${a.id}`,
        category: 'Assignments',
        title: a.title,
        subtitle: a.sourceType === 'faculty_posted' ? 'Faculty Posted' : 'Student Shared',
        route: `/academics?tab=assignments`,
      });
    });

  // 5. ShareSpace Resources
  data.shareListings
    .filter(
      (l) =>
        l.collegeId === activeCollegeId &&
        (l.title.toLowerCase().includes(q) || l.category.toLowerCase().includes(q)),
    )
    .slice(0, 4)
    .forEach((l) => {
      results.push({
        id: `shr-${l.id}`,
        category: 'Resources',
        title: l.title,
        subtitle: `${l.category} • ${l.mode.toUpperCase()}`,
        route: '/sharespace',
      });
    });

  // 6. Discussions
  data.posts
    .filter(
      (p) =>
        p.collegeId === activeCollegeId &&
        (p.title.toLowerCase().includes(q) || p.content.toLowerCase().includes(q)),
    )
    .slice(0, 4)
    .forEach((p) => {
      results.push({
        id: `pst-${p.id}`,
        category: 'Discussions',
        title: p.title,
        subtitle: p.isAnonymous ? 'Anonymous Academic Question' : `By ${p.authorDisplayName}`,
        route: '/community',
      });
    });

  // 7. Events
  data.events
    .filter(
      (e) =>
        e.collegeId === activeCollegeId &&
        (e.title.toLowerCase().includes(q) || e.clubName.toLowerCase().includes(q)),
    )
    .slice(0, 4)
    .forEach((e) => {
      results.push({
        id: `evt-${e.id}`,
        category: 'Events',
        title: e.title,
        subtitle: `${e.clubName} • ${e.venue}`,
        route: '/events',
      });
    });

  // 8. Opportunities
  data.opportunities
    .filter(
      (o) =>
        o.collegeId === activeCollegeId &&
        (o.title.toLowerCase().includes(q) || o.organization.toLowerCase().includes(q)),
    )
    .slice(0, 4)
    .forEach((o) => {
      results.push({
        id: `opp-${o.id}`,
        category: 'Opportunities',
        title: o.title,
        subtitle: `${o.organization} • ${o.type}`,
        route: '/internships',
      });
    });

  // 9. Food Items
  data.foodItems
    .filter(
      (f) =>
        f.collegeId === activeCollegeId &&
        (f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q)),
    )
    .slice(0, 4)
    .forEach((f) => {
      results.push({
        id: `fd-${f.id}`,
        category: 'Food items',
        title: f.name,
        subtitle: `${f.category} • ₹${f.priceInr}`,
        route: '/food-express',
      });
    });

  return results;
}
