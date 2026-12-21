import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  EyeOff,
  Flag,
  Heart,
  MessageCircle,
  MessageSquare,
  Send,
  Shield,
  Users,
} from 'lucide-react';
import { useCampus } from '@/app/CampusContext';
import { Badge, EmptyState, PageTransition, SurfaceCard } from '@/components/ui/MotionPrimitives';
import { formatRelativeTime, hasAnyRole, hasCampusAccess } from '@/lib/utils';

export const CommunityPage: React.FC = () => {
  const {
    currentUser,
    state,
    createCommunityPost,
    toggleLikePost,
    addCommentToPost,
    reportItem,
    sendDirectMessage,
    startDirectConversation,
  } = useCampus();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<'feed' | 'groups' | 'messages'>(
    searchParams.get('tab') === 'messages' ? 'messages' : 'feed',
  );
  const [selectedGroupId, setSelectedGroupId] = useState<string>('all');

  // Create Post
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tagsText, setTagsText] = useState('Doubt, FE');
  const [isAnonymous, setIsAnonymous] = useState(false);

  // Comment & DM inputs
  const [commentMap, setCommentMap] = useState<Record<string, string>>({});
  const [activeThreadId, setActiveThreadId] = useState(state.dmThreads[0]?.id ?? '');
  const [dmText, setDmText] = useState('');
  const [newRecipientId, setNewRecipientId] = useState('');

  const collegeId = currentUser?.collegeId;
  const isVerified = hasCampusAccess(currentUser);
  const isModerator = currentUser ? hasAnyRole(currentUser.roles, ['moderator', 'super_admin']) : false;

  const groups = useMemo(
    () => state.communityGroups.filter((g) => g.collegeId === collegeId),
    [collegeId, state.communityGroups],
  );

  const posts = useMemo(
    () =>
      state.communityPosts.filter(
        (p) =>
          p.collegeId === collegeId &&
          (selectedGroupId === 'all' || p.groupId === selectedGroupId),
      ),
    [collegeId, selectedGroupId, state.communityPosts],
  );

  const threads = useMemo(
    () =>
      state.dmThreads.filter(
        (t) =>
          t.collegeId === collegeId &&
          currentUser &&
          t.participantIds.includes(currentUser.id),
      ),
    [collegeId, currentUser, state.dmThreads],
  );

  const activeThread = threads.find((t) => t.id === activeThreadId) ?? threads[0];

  const collegePeers = useMemo(
    () =>
      state.users.filter(
        (u) => u.collegeId === collegeId && u.id !== currentUser?.id && hasCampusAccess(u),
      ),
    [collegeId, currentUser?.id, state.users],
  );

  if (!isVerified || !collegeId) {
    return (
      <EmptyState
        icon={<Users className="h-6 w-6 text-amber" />}
        title="Campus Community Locked"
        description="Choose your college affiliation to join branch/semester study groups, ask anonymous academic questions, or message peers. Student proof is not required."
      />
    );
  }

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Student Community</h1>
          <p className="text-sm text-navy-400 dark:text-campusSlate-300">
            Branch groups, hackathon teammate finder, anonymous academic doubts, and peer chats.
          </p>
        </div>
        <div className="flex gap-2">
          {(['feed', 'groups', 'messages'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold capitalize ${
                tab === t
                  ? 'bg-navy text-ivory dark:bg-amber dark:text-navy-900'
                  : 'border border-navy/10 bg-ivory-50 dark:border-ivory/10 dark:bg-navy-800'
              }`}
            >
              {t === 'messages' ? `Messages (${threads.length})` : t}
            </button>
          ))}
        </div>
      </div>

      {tab === 'feed' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Post Composer */}
          <SurfaceCard className="space-y-3 lg:col-span-4 h-fit">
            <h2 className="font-display text-base font-bold">Start a Discussion</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createCommunityPost({
                  groupId: selectedGroupId === 'all' ? groups[0]?.id ?? null : selectedGroupId,
                  title,
                  content,
                  tags: tagsText
                    .split(',')
                    .map((t) => t.trim())
                    .filter(Boolean),
                  isAnonymous,
                });
                setTitle('');
                setContent('');
              }}
              className="space-y-3"
            >
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Question or topic headline"
                className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                required
              />
              <textarea
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Share your doubt, study tip, or hackathon pitch..."
                className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                required
              />
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="Tags (comma separated)"
                className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
              />
              <label className="flex items-start gap-2 rounded-xl border border-navy/10 bg-ivory p-2.5 text-xs dark:border-ivory/10 dark:bg-navy-900/60">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  <strong>Post anonymously</strong> — hides your name from peers while staying linked
                  internally for abuse prevention.
                </span>
              </label>
              <button
                type="submit"
                className="w-full rounded-xl bg-navy py-2.5 text-xs font-semibold text-ivory dark:bg-amber dark:text-navy-900"
              >
                Publish Post
              </button>
            </form>
          </SurfaceCard>

          {/* Feed */}
          <div className="space-y-4 lg:col-span-8">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedGroupId('all')}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                  selectedGroupId === 'all' ? 'bg-amber text-navy-900' : 'bg-ivory-50 dark:bg-navy-800'
                }`}
              >
                All Groups
              </button>
              {groups.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedGroupId(g.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                    selectedGroupId === g.id ? 'bg-amber text-navy-900' : 'bg-ivory-50 dark:bg-navy-800'
                  }`}
                >
                  {g.name}
                </button>
              ))}
            </div>

            {posts.map((post) => {
              const internalAuthor = state.users.find((u) => u.id === post.authorId);
              return (
                <SurfaceCard key={post.id} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      {post.isAnonymous && <EyeOff className="h-3.5 w-3.5 text-amber" />}
                      <span className="font-bold">{post.authorDisplayName}</span>
                      <Badge tone="slate">{post.authorRoleLabel}</Badge>
                      {post.isAnonymous && isModerator && (
                        <Badge tone="amber">
                          <Shield className="h-3 w-3" /> Mod View: {internalAuthor?.fullName}
                        </Badge>
                      )}
                    </div>
                    <span className="text-[11px] text-navy-400">{formatRelativeTime(post.createdAt)}</span>
                  </div>

                  <div>
                    <h3 className="font-display text-base font-bold">{post.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-navy-500 dark:text-campusSlate-200">
                      {post.content}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {post.tags.map((tag) => (
                      <Badge key={tag} tone="navy">
                        #{tag}
                      </Badge>
                    ))}
                  </div>

                  <div className="flex items-center gap-4 border-t border-navy/10 pt-2.5 text-xs dark:border-ivory/10">
                    <button
                      type="button"
                      onClick={() => toggleLikePost(post.id)}
                      className={`inline-flex items-center gap-1 font-semibold ${
                        post.likedByMe ? 'text-amber-600 dark:text-amber' : 'text-navy-400'
                      }`}
                    >
                      <Heart className="h-4 w-4" /> {post.likes}
                    </button>
                    <span className="inline-flex items-center gap-1 text-navy-400">
                      <MessageCircle className="h-4 w-4" /> {post.comments.length} replies
                    </span>
                    <button
                      type="button"
                      onClick={() => reportItem('post', post.id, 'Reported community post')}
                      className="ml-auto inline-flex items-center gap-1 text-navy-400 hover:text-red-600"
                    >
                      <Flag className="h-3.5 w-3.5" /> Report
                    </button>
                  </div>

                  {/* Replies */}
                  {post.comments.length > 0 && (
                    <div className="space-y-2 rounded-xl bg-ivory p-3 dark:bg-navy-900/60">
                      {post.comments.map((c) => (
                        <div key={c.id} className="text-xs">
                          <span className="font-semibold">{c.authorName}: </span>
                          <span className="text-navy-500 dark:text-campusSlate-200">{c.content}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={commentMap[post.id] ?? ''}
                      onChange={(e) =>
                        setCommentMap((prev) => ({ ...prev, [post.id]: e.target.value }))
                      }
                      placeholder="Write a helpful reply..."
                      className="flex-1 rounded-xl border border-navy/15 bg-ivory px-3 py-1.5 text-xs dark:border-ivory/15 dark:bg-navy-900"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const text = commentMap[post.id]?.trim();
                        if (!text) return;
                        addCommentToPost(post.id, text);
                        setCommentMap((prev) => ({ ...prev, [post.id]: '' }));
                      }}
                      className="rounded-xl bg-navy px-3 py-1.5 text-xs font-semibold text-ivory dark:bg-amber dark:text-navy-900"
                    >
                      Reply
                    </button>
                  </div>
                </SurfaceCard>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'groups' && (
        <div className="grid gap-4 sm:grid-cols-2">
          {groups.map((g) => (
            <SurfaceCard key={g.id} interactive className="space-y-2">
              <div className="flex items-center justify-between">
                <Badge tone="green">{g.type.toUpperCase()}</Badge>
                <span className="text-xs text-navy-400">{g.memberCount} members</span>
              </div>
              <h3 className="font-display text-base font-bold">{g.name}</h3>
              <p className="text-xs text-navy-500 dark:text-campusSlate-200">{g.description}</p>
              <button
                type="button"
                onClick={() => {
                  setSelectedGroupId(g.id);
                  setTab('feed');
                }}
                className="mt-2 rounded-xl bg-navy px-3 py-1.5 text-xs font-semibold text-ivory dark:bg-amber dark:text-navy-900"
              >
                Open Group Feed
              </button>
            </SurfaceCard>
          ))}
        </div>
      )}

      {tab === 'messages' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <SurfaceCard className="space-y-3 lg:col-span-4">
            <h2 className="flex items-center gap-2 font-display text-sm font-bold">
              <MessageSquare className="h-4 w-4 text-amber" /> Direct Conversations
            </h2>
            <div className="flex gap-2">
              <select
                value={newRecipientId}
                onChange={(e) => setNewRecipientId(e.target.value)}
                className="flex-1 rounded-xl border border-navy/15 bg-ivory px-2.5 py-1.5 text-xs dark:border-ivory/15 dark:bg-navy-900"
              >
                <option value="">Message a campus peer...</option>
                {collegePeers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!newRecipientId}
                onClick={() => {
                  const id = startDirectConversation(newRecipientId, 'Campus Direct Chat', 'Hi! Connecting on Campus OS.');
                  if (id) setActiveThreadId(id);
                  setNewRecipientId('');
                }}
                className="rounded-xl bg-navy px-3 py-1.5 text-xs font-semibold text-ivory disabled:opacity-50 dark:bg-amber dark:text-navy-900"
              >
                Chat
              </button>
            </div>
            <div className="space-y-1.5">
              {threads.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveThreadId(t.id)}
                  className={`w-full rounded-xl p-2.5 text-left text-xs ${
                    activeThread?.id === t.id ? 'bg-amber/15 font-semibold' : 'hover:bg-navy/5 dark:hover:bg-ivory/5'
                  }`}
                >
                  <div className="truncate">{t.participantNames.filter((n) => n !== currentUser?.fullName).join(', ') || t.topic}</div>
                  <div className="truncate text-[11px] text-navy-400">{t.topic}</div>
                </button>
              ))}
            </div>
          </SurfaceCard>

          <SurfaceCard className="flex flex-col justify-between lg:col-span-8 min-h-[340px]">
            {!activeThread ? (
              <EmptyState
                icon={<MessageSquare className="h-6 w-6" />}
                title="No conversation selected"
                description="Select a thread or start a direct chat with a verified campus peer."
              />
            ) : (
              <>
                <div className="border-b border-navy/10 pb-2.5 dark:border-ivory/10">
                  <div className="font-display text-sm font-bold">{activeThread.topic}</div>
                  <div className="text-[11px] text-navy-400">{activeThread.participantNames.join(' • ')}</div>
                </div>
                <div className="my-4 flex-1 space-y-2.5 overflow-y-auto max-h-72">
                  {activeThread.messages.map((m) => {
                    const isMe = m.senderId === currentUser?.id;
                    return (
                      <div key={m.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs ${
                            isMe
                              ? 'bg-navy text-ivory dark:bg-amber dark:text-navy-900'
                              : 'bg-ivory dark:bg-navy-900'
                          }`}
                        >
                          <div className="text-[10px] opacity-75">{m.senderName}</div>
                          <div className="mt-0.5">{m.body}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!dmText.trim()) return;
                    sendDirectMessage(activeThread.id, dmText.trim());
                    setDmText('');
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={dmText}
                    onChange={(e) => setDmText(e.target.value)}
                    placeholder="Write a message..."
                    className="flex-1 rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-ivory dark:bg-amber dark:text-navy-900"
                  >
                    <Send className="h-3.5 w-3.5" /> Send
                  </button>
                </form>
              </>
            )}
          </SurfaceCard>
        </div>
      )}
    </PageTransition>
  );
};
