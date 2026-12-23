import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CampusProvider, useCampus } from '@/app/CampusContext';
import { SkeletonBlock } from '@/components/ui/MotionPrimitives';
import { AppShell } from '@/layouts/AppShell';
import { AuthPage } from '@/pages/AuthPage';
import { PendingRolePage } from '@/pages/PendingRolePage';

// Lazy-load modules for fast initial load on ordinary student devices & slower connections
const HomeDashboardPage = lazy(() =>
  import('@/modules/dashboard/HomeDashboardPage').then((m) => ({ default: m.HomeDashboardPage })),
);
const RoleDashboardPage = lazy(() =>
  import('@/modules/dashboard/RoleDashboardPage').then((m) => ({ default: m.RoleDashboardPage })),
);
const AcademicHubPage = lazy(() =>
  import('@/modules/academics/AcademicHubPage').then((m) => ({ default: m.AcademicHubPage })),
);
const ShareSpacePage = lazy(() =>
  import('@/modules/sharespace/ShareSpacePage').then((m) => ({ default: m.ShareSpacePage })),
);
const CommunityPage = lazy(() =>
  import('@/modules/community/CommunityPage').then((m) => ({ default: m.CommunityPage })),
);
const SeniorConnectPage = lazy(() =>
  import('@/modules/senior-connect/SeniorConnectPage').then((m) => ({ default: m.SeniorConnectPage })),
);
const FoodExpressPage = lazy(() =>
  import('@/modules/food-express/FoodExpressPage').then((m) => ({ default: m.FoodExpressPage })),
);
const TimetablePage = lazy(() =>
  import('@/modules/timetable/TimetablePage').then((m) => ({ default: m.TimetablePage })),
);
const AttendancePortalPage = lazy(() =>
  import('@/modules/attendance/AttendancePortalPage').then((m) => ({ default: m.AttendancePortalPage })),
);
const EventsClubsPage = lazy(() =>
  import('@/modules/events/EventsClubsPage').then((m) => ({ default: m.EventsClubsPage })),
);
const InternshipsPage = lazy(() =>
  import('@/modules/opportunities/InternshipsPage').then((m) => ({ default: m.InternshipsPage })),
);
const HelpdeskPage = lazy(() =>
  import('@/modules/helpdesk/HelpdeskPage').then((m) => ({ default: m.HelpdeskPage })),
);
const AdministrationPage = lazy(() =>
  import('@/modules/administration/AdministrationPage').then((m) => ({ default: m.AdministrationPage })),
);
const ProfilePage = lazy(() =>
  import('@/pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60_000, refetchOnWindowFocus: false },
  },
});

const PageFallback: React.FC = () => (
  <div className="space-y-4">
    <SkeletonBlock className="h-32 w-full" />
    <div className="grid gap-4 md:grid-cols-3">
      <SkeletonBlock className="h-36" />
      <SkeletonBlock className="h-36" />
      <SkeletonBlock className="h-36" />
    </div>
  </div>
);

const ProtectedShell: React.FC = () => {
  const { currentUser, isAuthReady } = useCampus();
  if (!isAuthReady) {
    return (
      <div className="p-8">
        <PageFallback />
      </div>
    );
  }
  if (!currentUser) {
    return <Navigate to="/auth" replace />;
  }
  if (currentUser.roles.length === 0) {
    return <PendingRolePage />;
  }
  return <AppShell />;
};

const WorkspaceHome: React.FC = () => {
  const { activeRole } = useCampus();
  return activeRole === 'student' ? <HomeDashboardPage /> : <RoleDashboardPage />;
};

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <CampusProvider>
        <BrowserRouter>
          <Suspense fallback={<div className="p-8"><PageFallback /></div>}>
            <Routes>
              <Route path="/auth" element={<AuthPage />} />
              <Route element={<ProtectedShell />}>
                <Route path="/" element={<WorkspaceHome />} />
                <Route path="/academics" element={<AcademicHubPage />} />
                <Route path="/sharespace" element={<ShareSpacePage />} />
                <Route path="/community" element={<CommunityPage />} />
                <Route path="/senior-connect" element={<SeniorConnectPage />} />
                <Route path="/food-express" element={<FoodExpressPage />} />
                <Route path="/timetable" element={<TimetablePage />} />
                <Route path="/attendance" element={<AttendancePortalPage />} />
                <Route path="/events" element={<EventsClubsPage />} />
                <Route path="/internships" element={<InternshipsPage />} />
                <Route path="/helpdesk" element={<HelpdeskPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/admin" element={<AdministrationPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </CampusProvider>
    </QueryClientProvider>
  );
};

export default App;
