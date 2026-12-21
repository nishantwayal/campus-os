import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BadgeCheck, GraduationCap, MessageSquare, Send, Star } from 'lucide-react';
import { useCampus } from '@/app/CampusContext';
import { Badge, EmptyState, PageTransition, SurfaceCard } from '@/components/ui/MotionPrimitives';
import { hasAnyRole, hasCampusAccess } from '@/lib/utils';

export const SeniorConnectPage: React.FC = () => {
  const {
    currentUser,
    state,
    requestMentorship,
    respondMentorshipRequest,
    startDirectConversation,
  } = useCampus();
  const navigate = useNavigate();

  const collegeId = currentUser?.collegeId;
  const isVerified = hasCampusAccess(currentUser);
  const isSenior = currentUser ? hasAnyRole(currentUser.roles, ['senior', 'super_admin']) : false;

  const [selectedMentorId, setSelectedMentorId] = useState<string | null>(null);
  const [topic, setTopic] = useState('');
  const [message, setMessage] = useState('');

  const mentors = useMemo(
    () => state.mentors.filter((m) => m.collegeId === collegeId),
    [collegeId, state.mentors],
  );
  const requests = useMemo(
    () =>
      state.mentorshipRequests.filter(
        (r) =>
          r.collegeId === collegeId &&
          (r.studentId === currentUser?.id || isSenior),
      ),
    [collegeId, currentUser?.id, isSenior, state.mentorshipRequests],
  );

  if (!isVerified || !collegeId) {
    return (
      <EmptyState
        icon={<GraduationCap className="h-6 w-6 text-amber" />}
        title="Senior Connect Locked"
        description="Choose your college affiliation to connect with verified seniors for subject, exam, and career guidance. Student proof is not required."
      />
    );
  }

  return (
    <PageTransition className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Senior Connect</h1>
        <p className="text-sm text-navy-400 dark:text-campusSlate-300">
          Verified senior mentors for branch-wise guidance, exam prep, projects, and placements.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {mentors.map((m) => (
          <SurfaceCard key={m.id} interactive className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5">
                  <h2 className="font-display text-base font-bold">{m.name}</h2>
                  {m.verifiedSenior && (
                    <Badge tone="green">
                      <BadgeCheck className="h-3.5 w-3.5" /> Verified Senior
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-navy-400">
                  {m.branchName} • Batch of {m.graduationYear}
                </p>
              </div>
              <Badge tone={m.availability === 'Available' ? 'green' : 'amber'}>
                {m.availability}
              </Badge>
            </div>

            <p className="text-xs text-navy-500 dark:text-campusSlate-200">{m.bio}</p>

            <div className="flex flex-wrap gap-1.5">
              {m.specialties.map((s) => (
                <Badge key={s} tone="navy">
                  {s}
                </Badge>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-navy/10 pt-3 text-xs dark:border-ivory/10">
              <span className="inline-flex items-center gap-1 font-semibold">
                <Star className="h-3.5 w-3.5 text-amber" /> {m.rating} ({m.sessionsCompleted} sessions)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedMentorId(m.id)}
                  className="rounded-xl bg-navy px-3 py-1.5 font-semibold text-ivory dark:bg-amber dark:text-navy-900"
                >
                  Request Mentorship
                </button>
                <button
                  type="button"
                  onClick={() => {
                    startDirectConversation(
                      m.userId,
                      `Mentorship with ${m.name}`,
                      `Hi ${m.name.split(' ')[0]}, I'd love to ask a quick question on ${m.specialties[0]}.`,
                    );
                    navigate('/community?tab=messages');
                  }}
                  className="rounded-xl border border-navy/15 p-1.5 hover:bg-navy/5 dark:border-ivory/15"
                  aria-label="Message mentor"
                >
                  <MessageSquare className="h-4 w-4" />
                </button>
              </div>
            </div>

            {selectedMentorId === m.id && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  requestMentorship(m.id, topic, message);
                  setSelectedMentorId(null);
                  setTopic('');
                  setMessage('');
                }}
                className="space-y-2 rounded-xl border border-navy/10 bg-ivory p-3 dark:border-ivory/10 dark:bg-navy-900/60"
              >
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Mentorship topic (e.g. DSA prep / Lab viva)"
                  className="w-full rounded-lg border border-navy/15 bg-ivory-50 px-3 py-1.5 text-xs dark:bg-navy-800"
                  required
                />
                <textarea
                  rows={2}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Brief question or context..."
                  className="w-full rounded-lg border border-navy/15 bg-ivory-50 px-3 py-1.5 text-xs dark:bg-navy-800"
                  required
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-lg bg-campusGreen px-3 py-1.5 text-xs font-semibold text-ivory"
                  >
                    <Send className="h-3.5 w-3.5" /> Send Request
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedMentorId(null)}
                    className="rounded-lg border border-navy/15 px-3 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </SurfaceCard>
        ))}
      </div>

      <SurfaceCard className="space-y-3">
        <h2 className="font-display text-base font-bold">Mentorship Requests</h2>
        {requests.length === 0 ? (
          <p className="text-xs text-navy-400">No mentorship requests yet.</p>
        ) : (
          requests.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy/10 bg-ivory p-3 text-xs dark:border-ivory/10 dark:bg-navy-900/60"
            >
              <div>
                <div className="font-semibold">
                  {r.topic} <span className="text-navy-400">• {r.studentName} → {r.mentorName}</span>
                </div>
                <p className="mt-0.5 text-navy-500 dark:text-campusSlate-200">{r.message}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge
                  tone={
                    r.status === 'accepted' || r.status === 'completed'
                      ? 'green'
                      : r.status === 'declined'
                        ? 'red'
                        : 'amber'
                  }
                >
                  {r.status}
                </Badge>
                {isSenior && r.status === 'pending' && (
                  <>
                    <button
                      type="button"
                      onClick={() => respondMentorshipRequest(r.id, 'accepted')}
                      className="rounded-lg bg-campusGreen px-2.5 py-1 font-semibold text-ivory"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => respondMentorshipRequest(r.id, 'declined')}
                      className="rounded-lg bg-red-600 px-2.5 py-1 font-semibold text-ivory"
                    >
                      Decline
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </SurfaceCard>
    </PageTransition>
  );
};
