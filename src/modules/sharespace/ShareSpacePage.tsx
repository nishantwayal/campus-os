import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  Flag,
  MessageSquare,
  Package,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useCampus } from '@/app/CampusContext';
import { Badge, EmptyState, PageTransition, SurfaceCard } from '@/components/ui/MotionPrimitives';
import { formatCurrencyInr, validateUploadFile } from '@/lib/utils';
import type { ShareCategory, ShareListingMode } from '@/types/campus';

const CATEGORIES: ShareCategory[] = [
  'Books',
  'Engineering calculators',
  'Tools',
  'Lab equipment',
  'Project components',
  'Electronics',
  'Stationery',
  'Sports equipment',
  'Other useful resources',
];

export const ShareSpacePage: React.FC = () => {
  const {
    currentUser,
    state,
    createShareListing,
    requestShareBooking,
    updateShareBookingStatus,
    startDirectConversation,
    reportItem,
    pushToast,
  } = useCampus();
  const navigate = useNavigate();

  const collegeId = currentUser?.collegeId;
  const isVerified = currentUser?.verificationStatus === 'verified';

  const [tab, setTab] = useState<'browse' | 'bookings' | 'create'>('browse');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [modeFilter, setModeFilter] = useState<string>('all');

  // Create form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ShareCategory>('Books');
  const [mode, setMode] = useState<ShareListingMode>('borrow');
  const [condition, setCondition] = useState<'New' | 'Like New' | 'Good' | 'Fair'>('Good');
  const [priceInr, setPriceInr] = useState(0);
  const [rentPeriod, setRentPeriod] = useState<'day' | 'week' | 'semester'>('week');
  const [imageUrl, setImageUrl] = useState(
    'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=800&q=80',
  );

  // Request modal
  const [requestListingId, setRequestListingId] = useState<string | null>(null);
  const [pickupNote, setPickupNote] = useState('');
  const [returnDueDate, setReturnDueDate] = useState('2026-12-18');

  const listings = useMemo(() => {
    if (!collegeId) return [];
    return state.shareListings.filter((l) => {
      if (l.collegeId !== collegeId) return false;
      if (categoryFilter !== 'all' && l.category !== categoryFilter) return false;
      if (modeFilter !== 'all' && l.mode !== modeFilter) return false;
      if (
        search.trim() &&
        !l.title.toLowerCase().includes(search.toLowerCase()) &&
        !l.description.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [categoryFilter, collegeId, modeFilter, search, state.shareListings]);

  const myBookings = useMemo(() => {
    if (!currentUser || !collegeId) return [];
    return state.shareBookings.filter(
      (b) =>
        b.collegeId === collegeId &&
        (b.requesterId === currentUser.id || b.ownerId === currentUser.id),
    );
  }, [collegeId, currentUser, state.shareBookings]);

  if (!isVerified || !collegeId) {
    return (
      <EmptyState
        icon={<Package className="h-6 w-6 text-amber" />}
        title="ShareSpace Locked"
        description="Complete college verification to borrow, rent, share, or buy books and gear within your campus."
      />
    );
  }

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validation = validateUploadFile(file, {
      maxMb: 5,
      allowedTypes: ['png', 'jpeg', 'jpg', 'webp'],
    });
    if (!validation.valid) {
      pushToast({ type: 'error', title: 'Invalid image', description: validation.error });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createShareListing({
      title,
      description,
      category,
      mode,
      condition,
      priceInr: mode === 'free' || mode === 'borrow' || mode === 'wanted' ? 0 : priceInr,
      rentPeriod: mode === 'rent' ? rentPeriod : undefined,
      available: true,
      imageUrls: [imageUrl],
    });
    setTitle('');
    setDescription('');
    setPriceInr(0);
    setTab('browse');
  };

  const targetListing = state.shareListings.find((l) => l.id === requestListingId);

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">ShareSpace Marketplace</h1>
          <p className="text-sm text-navy-400 dark:text-campusSlate-300">
            Borrow calculators, rent mini-drafters, exchange books, or post wanted gear across campus.
          </p>
        </div>
        <div className="flex gap-2">
          {(['browse', 'bookings', 'create'] as const).map((t) => (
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
              {t === 'create' ? '+ New Listing' : t === 'bookings' ? `My Bookings (${myBookings.length})` : 'Browse'}
            </button>
          ))}
        </div>
      </div>

      {tab === 'browse' && (
        <>
          <SurfaceCard className="grid gap-3 sm:grid-cols-4">
            <div className="sm:col-span-2 flex items-center gap-2 rounded-xl border border-navy/15 bg-ivory px-3 py-2 dark:border-ivory/15 dark:bg-navy-900">
              <Search className="h-4 w-4 text-navy-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search calculators, books, ESP32, drafters..."
                className="w-full bg-transparent text-xs outline-none"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
            >
              <option value="all">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              className="rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
            >
              <option value="all">All Modes</option>
              <option value="free">Free Sharing</option>
              <option value="borrow">Borrow / Lend</option>
              <option value="rent">Paid Rent</option>
              <option value="sell">Buy / Sell Used</option>
              <option value="wanted">Wanted</option>
            </select>
          </SurfaceCard>

          {listings.length === 0 ? (
            <EmptyState
              icon={<Package className="h-6 w-6" />}
              title="No ShareSpace items match your filters"
              description="Try clearing filters or post a new listing or wanted request."
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {listings.map((item) => (
                <SurfaceCard key={item.id} interactive className="flex flex-col justify-between p-0 overflow-hidden">
                  <div>
                    <div className="relative h-44 w-full overflow-hidden bg-navy/5">
                      <img
                        src={item.imageUrls[0]}
                        alt={item.title}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                      <div className="absolute left-3 top-3 flex gap-1.5">
                        <Badge tone={item.mode === 'wanted' ? 'amber' : 'green'}>
                          {item.mode.toUpperCase()}
                        </Badge>
                        <Badge tone="navy">{item.condition}</Badge>
                      </div>
                    </div>
                    <div className="p-4 space-y-2">
                      <div className="text-[11px] font-semibold text-navy-400">{item.category}</div>
                      <h3 className="font-display text-base font-bold leading-snug">{item.title}</h3>
                      <p className="text-xs text-navy-500 line-clamp-2 dark:text-campusSlate-200">
                        {item.description}
                      </p>
                    </div>
                  </div>
                  <div className="border-t border-navy/10 p-4 space-y-3 dark:border-ivory/10">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-navy dark:text-ivory">
                        {item.priceInr === 0
                          ? item.mode === 'wanted'
                            ? 'Peer Offer'
                            : 'Free'
                          : `${formatCurrencyInr(item.priceInr)}${item.rentPeriod ? ` / ${item.rentPeriod}` : ''}`}
                      </span>
                      <span className="text-navy-400">Owner: {item.ownerName}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {item.ownerId !== currentUser?.id && (
                        <button
                          type="button"
                          onClick={() => setRequestListingId(item.id)}
                          className="flex-1 rounded-xl bg-navy px-3 py-2 text-xs font-semibold text-ivory hover:bg-navy-600 dark:bg-amber dark:text-navy-900"
                        >
                          {item.mode === 'sell'
                            ? 'Request to Buy'
                            : item.mode === 'wanted'
                              ? 'Offer Item'
                              : 'Request to Borrow'}
                        </button>
                      )}
                      {item.ownerId !== currentUser?.id && (
                        <button
                          type="button"
                          onClick={() => {
                            startDirectConversation(
                              item.ownerId,
                              `ShareSpace: ${item.title}`,
                              `Hi ${item.ownerName.split(' ')[0]}, is "${item.title}" still available?`,
                            );
                            navigate('/community?tab=messages');
                          }}
                          className="rounded-xl border border-navy/15 p-2 hover:bg-navy/5 dark:border-ivory/15"
                          aria-label="Chat with owner"
                        >
                          <MessageSquare className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => reportItem('listing', item.id, 'Reported suspicious ShareSpace listing')}
                        className="rounded-xl border border-navy/15 p-2 text-navy-400 hover:text-red-600 dark:border-ivory/15"
                        aria-label="Report listing"
                      >
                        <Flag className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </SurfaceCard>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'bookings' && (
        <div className="space-y-3">
          {myBookings.length === 0 ? (
            <EmptyState
              icon={<Sparkles className="h-6 w-6" />}
              title="No bookings yet"
              description="Borrow or rent an item from ShareSpace to track pickup, return reminders, and offline payment status."
            />
          ) : (
            myBookings.map((b) => {
              const listing = state.shareListings.find((l) => l.id === b.listingId);
              const isOwner = b.ownerId === currentUser?.id;
              return (
                <SurfaceCard key={b.id} className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-bold">{listing?.title ?? 'Item'}</span>
                      <Badge tone={b.status === 'completed' || b.status === 'returned' ? 'green' : 'amber'}>
                        {b.status.replace('_', ' ')}
                      </Badge>
                    </div>
                    <div className="text-xs text-navy-400">
                      Requester: {b.requesterName} • Payment: {b.paymentStatus.replace('_', ' ')}
                      {b.returnDueDate ? ` • Return reminder: ${b.returnDueDate}` : ''}
                    </div>
                    {b.pickupNote && <p className="text-xs text-navy-500">Note: {b.pickupNote}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {isOwner && b.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => updateShareBookingStatus(b.id, 'accepted')}
                          className="inline-flex items-center gap-1 rounded-xl bg-campusGreen px-3 py-1.5 text-xs font-semibold text-ivory"
                        >
                          <Check className="h-3.5 w-3.5" /> Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => updateShareBookingStatus(b.id, 'rejected')}
                          className="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-ivory"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {isOwner && b.status === 'accepted' && (
                      <button
                        type="button"
                        onClick={() => updateShareBookingStatus(b.id, 'picked_up')}
                        className="rounded-xl bg-navy px-3 py-1.5 text-xs font-semibold text-ivory dark:bg-amber dark:text-navy-900"
                      >
                        Record Pickup
                      </button>
                    )}
                    {isOwner && b.status === 'picked_up' && (
                      <button
                        type="button"
                        onClick={() => updateShareBookingStatus(b.id, 'returned')}
                        className="rounded-xl bg-campusGreen px-3 py-1.5 text-xs font-semibold text-ivory"
                      >
                        Record Return
                      </button>
                    )}
                    {isOwner && b.status === 'returned' && (
                      <button
                        type="button"
                        onClick={() => updateShareBookingStatus(b.id, 'completed')}
                        className="rounded-xl bg-navy px-3 py-1.5 text-xs font-semibold text-ivory"
                      >
                        Mark Completed
                      </button>
                    )}
                  </div>
                </SurfaceCard>
              );
            })
          )}
        </div>
      )}

      {tab === 'create' && (
        <SurfaceCard className="max-w-2xl">
          <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold">
            <Plus className="h-4 w-4 text-amber" /> Create ShareSpace Listing
          </h2>
          <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">Item Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Arduino Uno Kit + Ultrasonic Sensors"
                className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ShareCategory)}
                className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Listing Mode</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as ShareListingMode)}
                className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
              >
                <option value="free">Free Sharing</option>
                <option value="borrow">Borrow / Lend</option>
                <option value="rent">Paid Rent</option>
                <option value="sell">Sell Used Item</option>
                <option value="wanted">Wanted Listing</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Condition</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as 'New' | 'Like New' | 'Good' | 'Fair')}
                className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
              >
                <option value="New">New</option>
                <option value="Like New">Like New</option>
                <option value="Good">Good</option>
                <option value="Fair">Fair</option>
              </select>
            </div>
            {(mode === 'rent' || mode === 'sell') && (
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="mb-1 block text-xs font-semibold">Price (₹)</label>
                  <input
                    type="number"
                    min={1}
                    value={priceInr}
                    onChange={(e) => setPriceInr(Number(e.target.value))}
                    className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                    required
                  />
                </div>
                {mode === 'rent' && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Period</label>
                    <select
                      value={rentPeriod}
                      onChange={(e) => setRentPeriod(e.target.value as 'day' | 'week' | 'semester')}
                      className="rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                    >
                      <option value="day">/ day</option>
                      <option value="week">/ week</option>
                      <option value="semester">/ semester</option>
                    </select>
                  </div>
                )}
              </div>
            )}
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">Description & Handover Details</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">Upload Item Photo</label>
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="block w-full text-xs" />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="rounded-xl bg-navy px-5 py-2.5 text-xs font-semibold text-ivory dark:bg-amber dark:text-navy-900"
              >
                Publish Listing
              </button>
            </div>
          </form>
        </SurfaceCard>
      )}

      {/* Request Modal */}
      {targetListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-sm">
          <SurfaceCard className="w-full max-w-md space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Request: {targetListing.title}</h3>
              <button
                type="button"
                onClick={() => setRequestListingId(null)}
                className="rounded-lg p-1 hover:bg-navy/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-navy-400">
              {targetListing.priceInr > 0
                ? `Offline settlement of ${formatCurrencyInr(targetListing.priceInr)} recorded on pickup/return (online payment gateway reserved for future release).`
                : 'Free peer sharing — coordinate pickup on campus.'}
            </p>
            <input
              type="text"
              value={pickupNote}
              onChange={(e) => setPickupNote(e.target.value)}
              placeholder="Preferred pickup spot & time (e.g. Library 1:15 PM)"
              className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
            />
            {targetListing.mode !== 'sell' && (
              <div>
                <label className="mb-1 block text-xs font-semibold">Expected Return Date</label>
                <input
                  type="date"
                  value={returnDueDate}
                  onChange={(e) => setReturnDueDate(e.target.value)}
                  className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                requestShareBooking({
                  listingId: targetListing.id,
                  requestType:
                    targetListing.mode === 'sell'
                      ? 'purchase'
                      : targetListing.mode === 'rent'
                        ? 'rent'
                        : targetListing.mode === 'wanted'
                          ? 'offer'
                          : 'borrow',
                  pickupNote,
                  returnDueDate,
                });
                setRequestListingId(null);
                setPickupNote('');
              }}
              className="w-full rounded-xl bg-navy py-2.5 text-xs font-semibold text-ivory dark:bg-amber dark:text-navy-900"
            >
              Send Booking Request
            </button>
          </SurfaceCard>
        </div>
      )}
    </PageTransition>
  );
};
