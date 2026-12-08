import React, { useState } from 'react';
import { LifeBuoy, Plus } from 'lucide-react';
import { useCampus } from '@/app/CampusContext';
import { Badge, EmptyState, PageTransition, SurfaceCard } from '@/components/ui/MotionPrimitives';
import { formatRelativeTime, hasAnyRole, validateUploadFile } from '@/lib/utils';
import type { HelpdeskTicket, TicketStatus } from '@/types/campus';

const CATEGORIES: HelpdeskTicket['category'][] = [
  'Classroom issues',
  'Laboratory issues',
  'Library issues',
  'Canteen issues',
  'Internet and Wi-Fi',
  'Cleaning and maintenance',
  'Other campus issues',
];

export const HelpdeskPage: React.FC = () => {
  const { currentUser, state, createHelpdeskTicket, updateHelpdeskTicketStatus, pushToast } = useCampus();
  const collegeId = currentUser?.collegeId;
  const isVerified = currentUser?.verificationStatus === 'verified';
  const isStaff = currentUser ? hasAnyRole(currentUser.roles, ['moderator', 'super_admin']) : false;

  const [category, setCategory] = useState<HelpdeskTicket['category']>('Internet and Wi-Fi');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [priority, setPriority] = useState<HelpdeskTicket['priority']>('Medium');
  const [attachmentName, setAttachmentName] = useState('');
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});

  if (!isVerified || !collegeId) {
    return (
      <EmptyState
        icon={<LifeBuoy className="h-6 w-6 text-amber" />}
        title="Campus Helpdesk Locked"
        description="Verify your college affiliation to submit and track campus maintenance, lab, library, or Wi-Fi support tickets."
      />
    );
  }

  const tickets = state.helpdeskTickets.filter(
    (t) => t.collegeId === collegeId && (isStaff || t.reporterId === currentUser?.id),
  );

  return (
    <PageTransition className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Campus Helpdesk</h1>
        <p className="text-sm text-navy-400 dark:text-campusSlate-300">
          Report classroom, laboratory, library, Wi-Fi, canteen, or maintenance issues and track resolution.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <SurfaceCard className="h-fit space-y-3 lg:col-span-5">
          <h2 className="flex items-center gap-2 font-display text-base font-bold">
            <Plus className="h-4 w-4 text-amber" /> Submit Support Ticket
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createHelpdeskTicket({
                category,
                title,
                description,
                location,
                priority,
                attachmentName: attachmentName || undefined,
              });
              setTitle('');
              setDescription('');
              setLocation('');
              setAttachmentName('');
            }}
            className="space-y-3"
          >
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as HelpdeskTicket['category'])}
              className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Issue summary"
              className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
              required
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Building / Room"
                className="rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                required
              />
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as HelpdeskTicket['priority'])}
                className="rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
              >
                <option value="Low">Low Priority</option>
                <option value="Medium">Medium Priority</option>
                <option value="High">High Priority</option>
              </select>
            </div>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the issue clearly..."
              className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
              required
            />
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const val = validateUploadFile(file, { maxMb: 5 });
                if (!val.valid) {
                  pushToast({ type: 'error', title: 'Invalid attachment', description: val.error });
                  return;
                }
                setAttachmentName(file.name);
              }}
              className="block w-full text-xs"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-navy py-2.5 text-xs font-semibold text-ivory dark:bg-amber dark:text-navy-900"
            >
              Submit Ticket
            </button>
          </form>
        </SurfaceCard>

        <div className="space-y-3 lg:col-span-7">
          {tickets.map((t) => (
            <SurfaceCard key={t.id} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold">{t.ticketCode}</span>
                  <Badge tone="navy">{t.category}</Badge>
                  <Badge tone={t.priority === 'High' ? 'red' : 'amber'}>{t.priority}</Badge>
                </div>
                <Badge tone={t.status === 'Resolved' || t.status === 'Closed' ? 'green' : 'amber'}>
                  {t.status}
                </Badge>
              </div>
              <div>
                <h3 className="font-display text-base font-bold">{t.title}</h3>
                <p className="mt-1 text-xs text-navy-500 dark:text-campusSlate-200">{t.description}</p>
                <div className="mt-1 text-[11px] text-navy-400">
                  Location: {t.location} • Dept: {t.assignedDepartment} • {formatRelativeTime(t.createdAt)}
                </div>
              </div>
              <div className="space-y-1 rounded-xl bg-ivory p-2.5 text-[11px] dark:bg-navy-900/60">
                {t.updates.map((u, idx) => (
                  <div key={idx}>
                    <strong>{u.author}:</strong> {u.message}
                  </div>
                ))}
              </div>
              {isStaff && (
                <div className="flex flex-wrap items-center gap-2 border-t border-navy/10 pt-2.5 text-xs dark:border-ivory/10">
                  <input
                    type="text"
                    value={noteMap[t.id] ?? ''}
                    onChange={(e) => setNoteMap((p) => ({ ...p, [t.id]: e.target.value }))}
                    placeholder="Resolution update note..."
                    className="flex-1 rounded-lg border border-navy/15 bg-ivory px-2.5 py-1.5 text-xs dark:bg-navy-900"
                  />
                  {(['Assigned', 'In Progress', 'Resolved', 'Closed'] as TicketStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateHelpdeskTicketStatus(t.id, st, noteMap[t.id])}
                      className="rounded-lg border border-navy/15 px-2.5 py-1 text-[11px] font-semibold hover:bg-navy/5 dark:border-ivory/15"
                    >
                      {st}
                    </button>
                  ))}
                </div>
              )}
            </SurfaceCard>
          ))}
        </div>
      </div>
    </PageTransition>
  );
};
