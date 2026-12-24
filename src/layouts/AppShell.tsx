import React, { useMemo, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Briefcase,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  Compass,
  GraduationCap,
  Home,
  LifeBuoy,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  Users,
  UtensilsCrossed,
  Package,
  X,
  AlertTriangle,
} from 'lucide-react';
import { useCampus } from '@/app/CampusContext';
import { Badge, ToastViewport } from '@/components/ui/MotionPrimitives';
import { cn, formatRelativeTime, formatRoleLabel, hasAnyRole, hasCampusAccess } from '@/lib/utils';
import { runGlobalSearch, type SearchCategory } from '@/services/searchService';

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/academics', label: 'Academic Hub', icon: BookOpen },
  { to: '/sharespace', label: 'ShareSpace', icon: Package },
  { to: '/community', label: 'Community', icon: Users },
  { to: '/senior-connect', label: 'Senior Connect', icon: GraduationCap },
  { to: '/food-express', label: 'Food Express', icon: UtensilsCrossed },
  { to: '/timetable', label: 'Attendance & Timetable', icon: CalendarClock },
  { to: '/attendance', label: 'Lecture Attendance', icon: ClipboardCheck },
  { to: '/events', label: 'Events & Clubs', icon: CalendarDays },
  { to: '/internships', label: 'Internships', icon: Briefcase },
  { to: '/helpdesk', label: 'Campus Helpdesk', icon: LifeBuoy },
  { to: '/profile', label: 'Profile', icon: User },
];

export const AppShell: React.FC = () => {
  const {
    isDemoMode,
    theme,
    toggleTheme,
    currentUser,
    activeRole,
    selectActiveRole,
    activeCollege,
    state,
    toasts,
    dismissToast,
    logout,
    switchDemoPersona,
    markNotificationRead,
    markAllNotificationsRead,
  } = useCampus();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [discoverOpen, setDiscoverOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const canSeeAdmin = currentUser
    ? hasAnyRole(currentUser.roles, ['super_admin', 'moderator']) &&
      hasAnyRole([activeRole], ['super_admin', 'moderator'])
    : false;
  const roleRoutes: Record<string, string[]> = {
    senior: ['/', '/senior-connect', '/community', '/events', '/internships', '/helpdesk', '/profile'],
    faculty: ['/', '/academics', '/timetable', '/attendance', '/events', '/helpdesk', '/profile'],
    class_representative: ['/', '/academics', '/timetable', '/community', '/helpdesk', '/profile'],
    club_coordinator: ['/', '/events', '/community', '/helpdesk', '/profile'],
    canteen_owner: ['/', '/food-express', '/helpdesk', '/profile'],
    canteen_employee: ['/', '/food-express', '/helpdesk', '/profile'],
    delivery_employee: ['/', '/food-express', '/helpdesk', '/profile'],
    hod: ['/', '/academics', '/timetable', '/attendance', '/events', '/helpdesk', '/profile'],
    principal: ['/', '/academics', '/timetable', '/attendance', '/events', '/helpdesk', '/profile'],
    moderator: ['/', '/community', '/helpdesk', '/profile'],
    super_admin: ['/', '/academics', '/attendance', '/helpdesk', '/profile'],
  };
  const visibleNavItems = activeRole === 'student'
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => roleRoutes[activeRole]?.includes(item.to));

  const userNotifications = useMemo(() => {
    if (!currentUser) return [];
    return state.notifications.filter(
      (n) => n.userId === currentUser.id && (!currentUser.collegeId || n.collegeId === currentUser.collegeId),
    );
  }, [currentUser, state.notifications]);

  const unreadCount = userNotifications.filter((n) => !n.read).length;

  const searchResults = useMemo(() => {
    if (!currentUser || !searchQuery.trim()) return [];
    return runGlobalSearch(searchQuery, {
      viewer: currentUser,
      profiles: state.users,
      subjects: state.subjects,
      resources: state.resources,
      assignments: state.assignments,
      shareListings: state.shareListings,
      posts: state.communityPosts,
      events: state.events,
      opportunities: state.opportunities,
      foodItems: state.foodItems,
    });
  }, [currentUser, searchQuery, state]);

  const groupedSearch = useMemo(() => {
    const groups = new Map<SearchCategory, typeof searchResults>();
    for (const item of searchResults) {
      const list = groups.get(item.category) ?? [];
      list.push(item);
      groups.set(item.category, list);
    }
    return Array.from(groups.entries());
  }, [searchResults]);

  const statusTone =
    hasCampusAccess(currentUser)
      ? 'green'
      : currentUser?.verificationStatus === 'verification_pending'
        ? 'amber'
        : currentUser?.verificationStatus === 'rejected' || currentUser?.verificationStatus === 'suspended'
          ? 'red'
          : 'slate';

  return (
    <div className="min-h-screen bg-ivory text-navy dark:bg-[#0D1523] dark:text-ivory">
      {/* Explicit Demo Mode Banner */}
      {isDemoMode && (
        <div className="border-b border-amber/30 bg-amber/15 px-4 py-1.5 text-center text-xs font-medium text-navy dark:bg-amber/10 dark:text-amber-200">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" />
            <strong>Demo Mode Active</strong> — Running with local sample data (Supabase credentials not configured in{' '}
            <code className="rounded bg-navy/10 px-1 py-0.5 font-mono text-[11px] dark:bg-ivory/10">.env</code>).
          </span>
        </div>
      )}

      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col border-r border-navy/10 bg-ivory-50 px-3 py-4 dark:border-ivory/10 dark:bg-navy-900 lg:flex">
          <div className="mb-5 flex items-center gap-3 px-2">
            <img src="/icons/campus-os-mark.svg" alt="Campus OS" className="h-9 w-9 rounded-xl shadow-sm" />
            <div className="min-w-0">
              <div className="font-display text-base font-bold tracking-tight">Campus OS</div>
              <div className="truncate text-[11px] text-navy-400 dark:text-campusSlate-300">
                {activeCollege
                  ? `${activeCollege.shortName} • ${activeCollege.city.split(',')[0]}`
                  : currentUser?.roles.includes('super_admin')
                    ? 'Platform Super Admin'
                    : 'Unverified Account'}
              </div>
            </div>
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto pr-1" aria-label="Primary Navigation">
            {visibleNavItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-navy text-ivory shadow-sm dark:bg-amber dark:text-navy-900'
                      : 'text-navy-500 hover:bg-navy/5 hover:text-navy dark:text-campusSlate-200 dark:hover:bg-ivory/5 dark:hover:text-ivory',
                  )
                }
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            ))}

            {canSeeAdmin && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  cn(
                    'mt-2 flex items-center gap-3 rounded-xl border border-amber/30 px-3 py-2 text-sm font-semibold transition-colors',
                    isActive
                      ? 'bg-amber text-navy-900'
                      : 'bg-amber/10 text-amber-600 hover:bg-amber/20 dark:text-amber-300',
                  )
                }
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>Administration</span>
              </NavLink>
            )}
          </nav>

          {currentUser && (
            <div className="mt-4 rounded-2xl border border-navy/10 bg-ivory p-3 dark:border-ivory/10 dark:bg-navy-800">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold">{currentUser.fullName}</span>
                <Badge tone={statusTone}>
                  {hasCampusAccess(currentUser) && currentUser.verificationStatus !== 'verified'
                    ? 'Student access'
                    : currentUser.verificationStatus.replace('_', ' ')}
                </Badge>
              </div>
              <p className="mt-1 truncate text-[11px] text-navy-400 dark:text-campusSlate-300">
                {currentUser.roles.map(formatRoleLabel).join(', ')}
              </p>
            </div>
          )}
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Navigation Bar */}
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-navy/10 bg-ivory-50/90 px-4 py-2.5 backdrop-blur-md dark:border-ivory/10 dark:bg-navy-900/90 md:px-6">
            <div className="flex items-center gap-2 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="rounded-xl p-2 text-navy hover:bg-navy/5 dark:text-ivory dark:hover:bg-ivory/10"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <span className="font-display text-base font-bold">Campus OS</span>
            </div>

            {/* Global Search */}
            <div className="relative flex-1 max-w-xl">
              <div className="flex items-center gap-2 rounded-xl border border-navy/15 bg-ivory px-3 py-1.5 focus-within:border-amber focus-within:ring-2 focus-within:ring-amber/20 dark:border-ivory/15 dark:bg-navy-800">
                <Search className="h-4 w-4 shrink-0 text-navy-400 dark:text-campusSlate-300" />
                <input
                  type="search"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  placeholder="Search subjects, notes, ShareSpace, events, food..."
                  className="w-full bg-transparent text-sm outline-none placeholder:text-navy-300 dark:placeholder:text-campusSlate-400"
                  aria-label="Global Campus Search"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="rounded p-0.5 text-navy-400 hover:bg-navy/10"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {searchOpen && searchQuery.trim() && (
                <div className="absolute left-0 right-0 top-11 z-40 max-h-96 overflow-y-auto rounded-2xl border border-navy/15 bg-ivory-50 p-3 shadow-card-hover dark:border-ivory/15 dark:bg-navy-800">
                  <div className="mb-2 flex items-center justify-between text-xs text-navy-400 dark:text-campusSlate-300">
                    <span>
                      College-scoped results ({activeCollege?.shortName ?? 'Unverified'})
                    </span>
                    <button type="button" onClick={() => setSearchOpen(false)} className="hover:underline">
                      Close
                    </button>
                  </div>
                  {!hasCampusAccess(currentUser) ? (
                    <p className="py-4 text-center text-xs text-amber-600 dark:text-amber-300">
                      Complete college verification to search restricted campus records.
                    </p>
                  ) : groupedSearch.length === 0 ? (
                    <p className="py-4 text-center text-xs text-navy-400">No matching records found.</p>
                  ) : (
                    <div className="space-y-3">
                      {groupedSearch.map(([category, items]) => (
                        <div key={category}>
                          <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-navy-400 dark:text-campusSlate-300">
                            {category}
                          </div>
                          <div className="space-y-1">
                            {items.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                  setSearchOpen(false);
                                  setSearchQuery('');
                                  navigate(item.route);
                                }}
                                className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-sm hover:bg-navy/5 dark:hover:bg-ivory/5"
                              >
                                <span className="truncate font-medium">{item.title}</span>
                                <span className="ml-2 shrink-0 text-xs text-navy-400 dark:text-campusSlate-300">
                                  {item.subtitle}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Top Controls */}
            <div className="flex items-center gap-1.5">
              {/* Notifications */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setProfileOpen(false);
                  }}
                  className="relative rounded-xl p-2 text-navy-500 hover:bg-navy/5 dark:text-campusSlate-200 dark:hover:bg-ivory/10"
                  aria-label="Notifications"
                >
                  <Bell className="h-5 w-5" />
                  {unreadCount > 0 && (
                    <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber px-1 text-[10px] font-bold text-navy-900">
                      {unreadCount}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 top-11 z-40 w-80 rounded-2xl border border-navy/15 bg-ivory-50 p-3 shadow-card-hover dark:border-ivory/15 dark:bg-navy-800">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-display text-sm font-bold">Notifications</span>
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-xs font-medium text-amber-600 hover:underline dark:text-amber-300"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="max-h-72 space-y-1.5 overflow-y-auto">
                      {userNotifications.length === 0 ? (
                        <p className="py-6 text-center text-xs text-navy-400">You are all caught up.</p>
                      ) : (
                        userNotifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              markNotificationRead(n.id);
                              setNotifOpen(false);
                              navigate(n.route);
                            }}
                            className={cn(
                              'w-full rounded-xl p-2.5 text-left transition-colors hover:bg-navy/5 dark:hover:bg-ivory/5',
                              !n.read && 'bg-amber/10 dark:bg-amber/10',
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold">{n.title}</span>
                              <span className="text-[10px] text-navy-400">{formatRelativeTime(n.createdAt)}</span>
                            </div>
                            <p className="mt-0.5 text-xs text-navy-400 dark:text-campusSlate-300">{n.body}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Messages */}
              <button
                type="button"
                onClick={() => navigate('/community?tab=messages')}
                className="rounded-xl p-2 text-navy-500 hover:bg-navy/5 dark:text-campusSlate-200 dark:hover:bg-ivory/10"
                aria-label="Messages"
              >
                <MessageSquare className="h-5 w-5" />
              </button>

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                className="rounded-xl p-2 text-navy-500 hover:bg-navy/5 dark:text-campusSlate-200 dark:hover:bg-ivory/10"
                aria-label="Toggle light or dark mode"
              >
                {theme === 'dark' ? <Sun className="h-5 w-5 text-amber" /> : <Moon className="h-5 w-5" />}
              </button>

              {/* Profile Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                  className="flex items-center gap-2 rounded-xl border border-navy/10 bg-ivory px-2.5 py-1.5 text-xs font-semibold hover:bg-ivory-200 dark:border-ivory/10 dark:bg-navy-800 dark:hover:bg-navy-700"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-navy text-[11px] font-bold text-ivory dark:bg-amber dark:text-navy-900">
                    {currentUser?.fullName.charAt(0) ?? 'U'}
                  </span>
                  <span className="hidden max-w-[110px] truncate sm:inline">
                    {currentUser?.fullName.split(' ')[0] ?? 'Guest'}
                  </span>
                </button>

                {profileOpen && (
                  <div className="absolute right-0 top-11 z-40 w-72 rounded-2xl border border-navy/15 bg-ivory-50 p-3 shadow-card-hover dark:border-ivory/15 dark:bg-navy-800">
                    {currentUser && (
                      <div className="border-b border-navy/10 pb-2.5 dark:border-ivory/10">
                        <div className="text-sm font-semibold">{currentUser.fullName}</div>
                        <div className="text-xs text-navy-400 dark:text-campusSlate-300">{currentUser.email}</div>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {currentUser.roles.map((r) => (
                            <Badge key={r} tone="navy">
                              {formatRoleLabel(r)}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {currentUser && currentUser.roles.length > 1 && (
                      <div className="mt-2.5 border-b border-navy/10 pb-2.5 dark:border-ivory/10">
                        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-navy-400">
                          Switch workspace
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {currentUser.roles.map((role) => (
                            <button
                              key={role}
                              type="button"
                              onClick={() => {
                                if (selectActiveRole(role)) navigate('/');
                                setProfileOpen(false);
                              }}
                              className={cn(
                                'rounded-lg px-2 py-1 text-[11px] font-medium hover:bg-navy/5 dark:hover:bg-ivory/5',
                                activeRole === role && 'bg-amber/15 font-bold',
                              )}
                            >
                              {formatRoleLabel(role)}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {isDemoMode && (
                      <div className="mt-2.5 border-b border-navy/10 pb-2.5 dark:border-ivory/10">
                        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-navy-400">
                          Switch Demo Persona
                        </div>
                        <div className="max-h-44 space-y-1 overflow-y-auto">
                          {state.users.map((u) => (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => {
                                switchDemoPersona(u.id);
                                setProfileOpen(false);
                              }}
                              className={cn(
                                'flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs hover:bg-navy/5 dark:hover:bg-ivory/5',
                                currentUser?.id === u.id && 'bg-amber/15 font-semibold',
                              )}
                            >
                              <span className="truncate">{u.fullName}</span>
                              <span className="ml-1 shrink-0 text-[10px] text-navy-400">
                                {u.collegeId === 'col_pied' ? 'PIED' : formatRoleLabel(u.roles[0])}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="mt-2 space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          navigate('/profile');
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium hover:bg-navy/5 dark:hover:bg-ivory/5"
                      >
                        <User className="h-4 w-4" /> Profile & Verification
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          void logout();
                          navigate('/auth');
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400"
                      >
                        <LogOut className="h-4 w-4" /> Sign out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Verification Status Alert Banner (if unverified / pending / rejected) */}
          {currentUser && !hasCampusAccess(currentUser) && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber/30 bg-amber/10 px-4 py-2.5 text-xs md:px-6">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                <span>
                  {currentUser.verificationStatus === 'verification_pending'
                    ? 'Your requested campus role is awaiting moderator review.'
                    : 'Set your college affiliation to enable student access. Students do not need proof.'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate('/profile')}
                className="rounded-lg bg-navy px-3 py-1 font-semibold text-ivory hover:bg-navy-600 dark:bg-amber dark:text-navy-900"
              >
                Set Up Campus Access
              </button>
            </div>
          )}

          {/* Mobile Slide-down Menu */}
          {mobileMenuOpen && (
            <div className="border-b border-navy/10 bg-ivory-50 p-3 dark:border-ivory/10 dark:bg-navy-900 lg:hidden">
              <div className="grid grid-cols-2 gap-1.5">
                {visibleNavItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium',
                        isActive ? 'bg-navy text-ivory dark:bg-amber dark:text-navy-900' : 'hover:bg-navy/5',
                      )
                    }
                  >
                    <item.icon className="h-4 w-4" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                ))}
                {canSeeAdmin && (
                  <NavLink
                    to="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl bg-amber/15 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300"
                  >
                    <ShieldCheck className="h-4 w-4" /> Administration
                  </NavLink>
                )}
              </div>
            </div>
          )}

          {/* Page Content */}
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 md:px-6 lg:pb-8">
            <Outlet />
          </main>
        </div>
      </div>

      {/* Mobile Fixed Bottom Navigation: 1. Home 2. Discover 3. Create 4. Chats 5. Profile */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-navy/10 bg-ivory-50/95 px-2 py-1.5 backdrop-blur-md dark:border-ivory/10 dark:bg-navy-900/95 lg:hidden"
        aria-label="Mobile Navigation"
      >
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-medium',
              isActive ? 'text-amber-600 dark:text-amber' : 'text-navy-400 dark:text-campusSlate-300',
            )
          }
        >
          <Home className="h-5 w-5" />
          Home
        </NavLink>

        <button
          type="button"
          onClick={() => setDiscoverOpen(true)}
          className="flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-medium text-navy-400 dark:text-campusSlate-300"
        >
          <Compass className="h-5 w-5" />
          Discover
        </button>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="flex -translate-y-2 flex-col items-center justify-center rounded-2xl bg-navy px-4 py-2 text-[11px] font-semibold text-ivory shadow-card dark:bg-amber dark:text-navy-900"
        >
          <Plus className="h-5 w-5" />
          Create
        </button>

        <NavLink
          to="/community?tab=messages"
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-medium',
              isActive ? 'text-amber-600 dark:text-amber' : 'text-navy-400 dark:text-campusSlate-300',
            )
          }
        >
          <MessageSquare className="h-5 w-5" />
          Chats
        </NavLink>

        <NavLink
          to="/profile"
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-medium',
              isActive ? 'text-amber-600 dark:text-amber' : 'text-navy-400 dark:text-campusSlate-300',
            )
          }
        >
          <User className="h-5 w-5" />
          Profile
        </NavLink>
      </nav>

      {/* Mobile Discover Sheet */}
      {discoverOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-navy/50 backdrop-blur-sm lg:hidden">
          <div className="w-full rounded-t-3xl bg-ivory-50 p-5 dark:bg-navy-900">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-base font-bold">Discover Campus OS</h2>
              <button
                type="button"
                onClick={() => setDiscoverOpen(false)}
                className="rounded-xl p-1.5 hover:bg-navy/10"
                aria-label="Close discover sheet"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => {
                    setDiscoverOpen(false);
                    navigate(item.to);
                  }}
                  className="flex flex-col items-center gap-1.5 rounded-2xl border border-navy/10 bg-ivory p-3 text-center text-xs font-medium dark:border-ivory/10 dark:bg-navy-800"
                >
                  <item.icon className="h-5 w-5 text-amber-600 dark:text-amber" />
                  <span className="line-clamp-1">{item.label}</span>
                </button>
              ))}
              {canSeeAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setDiscoverOpen(false);
                    navigate('/admin');
                  }}
                  className="flex flex-col items-center gap-1.5 rounded-2xl border border-amber/30 bg-amber/10 p-3 text-center text-xs font-semibold text-amber-700 dark:text-amber-300"
                >
                  <ShieldCheck className="h-5 w-5" />
                  <span>Admin</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Contextual Create Action Sheet */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-navy/50 backdrop-blur-sm lg:hidden">
          <div className="w-full rounded-t-3xl bg-ivory-50 p-5 dark:bg-navy-900">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-base font-bold">Quick Create</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-xl p-1.5 hover:bg-navy/10"
                aria-label="Close create sheet"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { label: 'Upload Notes', route: '/academics?tab=resources' },
                { label: 'Mark Attendance', route: '/academics?tab=attendance' },
                { label: 'Share Resource', route: '/sharespace' },
                { label: 'Ask Community', route: '/community' },
                { label: 'Order Canteen Food', route: '/food-express' },
                { label: 'Raise Helpdesk Ticket', route: '/helpdesk' },
              ].map((act) => (
                <button
                  key={act.label}
                  type="button"
                  onClick={() => {
                    setCreateOpen(false);
                    navigate(act.route);
                  }}
                  className="rounded-2xl border border-navy/10 bg-ivory p-3.5 text-left text-xs font-semibold hover:border-amber dark:border-ivory/10 dark:bg-navy-800"
                >
                  {act.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};
