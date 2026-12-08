import React, { useState } from 'react';
import { Bookmark, Briefcase, CheckCircle2, ExternalLink, Plus } from 'lucide-react';
import { useCampus } from '@/app/CampusContext';
import { Badge, EmptyState, PageTransition, SurfaceCard } from '@/components/ui/MotionPrimitives';
import { formatShortDate, hasAnyRole } from '@/lib/utils';
import type { Opportunity } from '@/types/campus';

export const InternshipsPage: React.FC = () => {
  const { currentUser, state, createOpportunity, toggleSaveOpportunity, pushToast } = useCampus();
  const collegeId = currentUser?.collegeId;
  const isVerified = currentUser?.verificationStatus === 'verified';
  const canPublish = currentUser
    ? hasAnyRole(currentUser.roles, ['moderator', 'super_admin', 'faculty'])
    : false;

  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [title, setTitle] = useState('');
  const [organization, setOrganization] = useState('');
  const [oppType, setOppType] = useState<Opportunity['type']>('Internship');
  const [location, setLocation] = useState('Pune');
  const [deadline, setDeadline] = useState('2027-01-15');
  const [applyUrl, setApplyUrl] = useState('https://example.com/apply');

  if (!isVerified || !collegeId) {
    return (
      <EmptyState
        icon={<Briefcase className="h-6 w-6 text-amber" />}
        title="Opportunities Locked"
        description="Verify your college membership to view curated internships, hackathons, scholarships, and placements."
      />
    );
  }

  const opportunities = state.opportunities.filter(
    (o) => o.collegeId === collegeId && (typeFilter === 'All' || o.type === typeFilter),
  );

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Internships & Opportunities</h1>
          <p className="text-sm text-navy-400 dark:text-campusSlate-300">
            Verified internships, placements, hackathons, scholarships, and skill workshops.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['All', 'Internship', 'Placement', 'Hackathon', 'Scholarship', 'Workshop'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                typeFilter === t
                  ? 'bg-navy text-ivory dark:bg-amber dark:text-navy-900'
                  : 'bg-ivory-50 dark:bg-navy-800'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {canPublish && (
        <SurfaceCard className="space-y-3">
          <h2 className="flex items-center gap-1.5 font-display text-sm font-bold">
            <Plus className="h-4 w-4 text-amber" /> Publish Verified Opportunity (Moderator / Faculty / Admin)
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = createOpportunity({
                title,
                organization,
                type: oppType,
                location,
                deadline,
                applyUrl,
              });
              if (!res.ok) {
                pushToast({ type: 'error', title: 'Blocked', description: res.error });
                return;
              }
              setTitle('');
              setOrganization('');
            }}
            className="grid gap-2.5 sm:grid-cols-3"
          >
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Role or Competition Title"
              className="rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
              required
            />
            <input
              type="text"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              placeholder="Organization"
              className="rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
              required
            />
            <select
              value={oppType}
              onChange={(e) => setOppType(e.target.value as Opportunity['type'])}
              className="rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
            >
              <option value="Internship">Internship</option>
              <option value="Placement">Placement</option>
              <option value="Hackathon">Hackathon</option>
              <option value="Competition">Competition</option>
              <option value="Scholarship">Scholarship</option>
              <option value="Workshop">Workshop</option>
            </select>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location"
              className="rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
              required
            />
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
              required
            />
            <input
              type="url"
              value={applyUrl}
              onChange={(e) => setApplyUrl(e.target.value)}
              placeholder="Application URL (https://...)"
              className="rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900 sm:col-span-2"
              required
            />
            <button
              type="submit"
              className="rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-ivory dark:bg-amber dark:text-navy-900"
            >
              Publish Verified Listing
            </button>
          </form>
        </SurfaceCard>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {opportunities.map((opp) => (
          <SurfaceCard key={opp.id} interactive className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge tone="amber">{opp.type}</Badge>
                {opp.verifiedByModerator && (
                  <Badge tone="green">
                    <CheckCircle2 className="h-3 w-3" /> Verified
                  </Badge>
                )}
              </div>
              <button
                type="button"
                onClick={() => toggleSaveOpportunity(opp.id)}
                className={`rounded-lg p-1.5 ${opp.saved ? 'text-amber' : 'text-navy-400'}`}
                aria-label="Save opportunity"
              >
                <Bookmark className="h-4 w-4" fill={opp.saved ? 'currentColor' : 'none'} />
              </button>
            </div>
            <div>
              <h3 className="font-display text-base font-bold">{opp.title}</h3>
              <p className="text-xs text-navy-400">
                {opp.organization} • {opp.location}
              </p>
            </div>
            <div className="flex items-center justify-between border-t border-navy/10 pt-2.5 text-xs dark:border-ivory/10">
              <span>
                Deadline: <strong>{formatShortDate(opp.deadline)}</strong>
                {opp.stipendOrPrize ? ` • ${opp.stipendOrPrize}` : ''}
              </span>
              <a
                href={opp.applyUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-xl bg-navy px-3 py-1.5 font-semibold text-ivory dark:bg-amber dark:text-navy-900"
              >
                Apply <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </SurfaceCard>
        ))}
      </div>
    </PageTransition>
  );
};
