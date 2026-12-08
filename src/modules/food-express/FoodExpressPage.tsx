import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChefHat,
  Clock,
  CreditCard,
  KeyRound,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  ShoppingBag,
  Truck,
  UtensilsCrossed,
} from 'lucide-react';
import { useCampus } from '@/app/CampusContext';
import { Badge, EmptyState, PageTransition, SurfaceCard } from '@/components/ui/MotionPrimitives';
import { paymentConfig } from '@/lib/supabase';
import { formatCurrencyInr, formatRelativeTime, hasAnyRole } from '@/lib/utils';
import { formatOrderStatusLabel } from '@/services/foodOrderService';
import type { FoodItem, FoodPaymentMethod } from '@/types/campus';

export const FoodExpressPage: React.FC = () => {
  const {
    currentUser,
    state,
    placeFoodOrder,
    transitionFoodOrderStatus,
    assignDeliveryPartner,
    verifyFoodDeliveryPin,
    recordFoodPaymentCollection,
    toggleFoodAvailability,
    addFoodMenuItem,
    reportFoodOrderIssue,
    pushToast,
  } = useCampus();

  const collegeId = currentUser?.collegeId;
  const isVerified = currentUser?.verificationStatus === 'verified';
  const isCanteenStaff = currentUser
    ? hasAnyRole(currentUser.roles, ['canteen_owner', 'canteen_employee', 'super_admin'])
    : false;
  const isDeliveryStaff = currentUser
    ? hasAnyRole(currentUser.roles, ['delivery_employee', 'canteen_owner', 'super_admin'])
    : false;

  const [viewTab, setViewTab] = useState<'order' | 'my_orders' | 'canteen' | 'delivery'>(
    isCanteenStaff ? 'canteen' : isDeliveryStaff ? 'delivery' : 'order',
  );
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [cart, setCart] = useState<Record<string, number>>({});

  // Checkout controls
  const [orderType, setOrderType] = useState<'immediate' | 'scheduled'>('immediate');
  const slots = useMemo(
    () => state.deliverySlots.filter((s) => s.collegeId === collegeId),
    [collegeId, state.deliverySlots],
  );
  const firstOpenSlot = slots.find((s) => s.currentOrders < s.maxCapacity);
  const [selectedSlotId, setSelectedSlotId] = useState(firstOpenSlot?.id ?? slots[0]?.id ?? '');

  const locations = useMemo(
    () => state.deliveryLocations.filter((l) => l.collegeId === collegeId && l.approved),
    [collegeId, state.deliveryLocations],
  );
  const buildings = useMemo(() => Array.from(new Set(locations.map((l) => l.building))), [locations]);
  const [building, setBuilding] = useState(buildings[0] ?? 'Main Academic Block');
  const floors = useMemo(
    () => Array.from(new Set(locations.filter((l) => l.building === building).map((l) => l.floor))),
    [building, locations],
  );
  const [floor, setFloor] = useState(floors[0] ?? 'Ground Floor');
  const rooms = useMemo(
    () => locations.filter((l) => l.building === building && l.floor === floor).map((l) => l.room),
    [building, floor, locations],
  );
  const [room, setRoom] = useState(rooms[0] ?? 'Room 004');
  const [instructions, setInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<FoodPaymentMethod>('upi_on_delivery');

  // Staff / Delivery inputs
  const [pinInputs, setPinInputs] = useState<Record<string, string>>({});
  const [issueInputs, setIssueInputs] = useState<Record<string, string>>({});
  const [newItemName, setNewItemName] = useState('');
  const [newItemCategory, setNewItemCategory] = useState<FoodItem['category']>('Snacks');
  const [newItemPrice, setNewItemPrice] = useState(40);
  const [newItemDesc, setNewItemDesc] = useState('');

  if (!isVerified || !collegeId) {
    return (
      <EmptyState
        icon={<UtensilsCrossed className="h-6 w-6 text-amber" />}
        title="Food Express Locked"
        description="Complete college verification to order from the campus canteen or manage canteen deliveries."
      />
    );
  }

  const menu = state.foodItems.filter((f) => f.collegeId === collegeId);
  const filteredMenu =
    categoryFilter === 'All' ? menu : menu.filter((m) => m.category === categoryFilter);

  const cartItems = Object.entries(cart)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => {
      const item = menu.find((m) => m.id === id)!;
      return {
        foodItemId: id,
        name: item?.name ?? 'Item',
        qty,
        unitPriceInr: item?.priceInr ?? 0,
      };
    })
    .filter((i) => i.unitPriceInr > 0);

  const cartTotal = cartItems.reduce((sum, i) => sum + i.qty * i.unitPriceInr, 0);

  const collegeOrders = state.foodOrders.filter((o) => o.collegeId === collegeId);
  const myOrders = collegeOrders.filter((o) => o.studentId === currentUser?.id);
  const deliveryWorkers = state.users.filter(
    (u) => u.collegeId === collegeId && u.roles.includes('delivery_employee'),
  );
  const myAssignedDeliveries = collegeOrders.filter(
    (o) =>
      o.assignedDeliveryId === currentUser?.id ||
      hasAnyRole(currentUser?.roles ?? [], ['canteen_owner', 'super_admin']),
  );

  const deliveredRevenue = collegeOrders
    .filter((o) => o.status === 'delivered')
    .reduce((sum, o) => sum + o.totalInr, 0);

  const handleCheckout = () => {
    const chosenSlot = slots.find((s) => s.id === selectedSlotId) ?? firstOpenSlot;
    if (!chosenSlot) {
      pushToast({ type: 'error', title: 'No available delivery slots' });
      return;
    }
    const res = placeFoodOrder({
      items: cartItems,
      orderType,
      slotId: chosenSlot.id,
      deliveryBuilding: building,
      deliveryFloor: floor,
      deliveryRoom: room,
      deliveryInstructions: instructions,
      paymentMethod,
    });
    if (res.ok) {
      setCart({});
      setInstructions('');
      setViewTab('my_orders');
    } else {
      pushToast({ type: 'error', title: 'Could not place order', description: res.error });
    }
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Food Express — Main Campus Canteen</h1>
          <p className="text-sm text-navy-400 dark:text-campusSlate-300">
            Free classroom & building delivery by official canteen staff • Delivery PIN protected
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setViewTab('order')}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
              viewTab === 'order' ? 'bg-navy text-ivory dark:bg-amber dark:text-navy-900' : 'bg-ivory-50 dark:bg-navy-800'
            }`}
          >
            Menu & Cart ({cartItems.reduce((a, b) => a + b.qty, 0)})
          </button>
          <button
            type="button"
            onClick={() => setViewTab('my_orders')}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
              viewTab === 'my_orders' ? 'bg-navy text-ivory dark:bg-amber dark:text-navy-900' : 'bg-ivory-50 dark:bg-navy-800'
            }`}
          >
            My Orders ({myOrders.length})
          </button>
          {isCanteenStaff && (
            <button
              type="button"
              onClick={() => setViewTab('canteen')}
              className={`inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                viewTab === 'canteen' ? 'bg-amber text-navy-900' : 'bg-amber/15 text-amber-700 dark:text-amber-300'
              }`}
            >
              <ChefHat className="h-3.5 w-3.5" /> Canteen Dashboard
            </button>
          )}
          {isDeliveryStaff && (
            <button
              type="button"
              onClick={() => setViewTab('delivery')}
              className={`inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                viewTab === 'delivery' ? 'bg-campusGreen text-ivory' : 'bg-campusGreen/15 text-campusGreen'
              }`}
            >
              <Truck className="h-3.5 w-3.5" /> Delivery Queue
            </button>
          )}
        </div>
      </div>

      {/* STUDENT MENU & CHECKOUT */}
      {viewTab === 'order' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="flex flex-wrap gap-2">
              {['All', 'Breakfast', 'Meals & Thali', 'Snacks', 'Beverages', 'Desserts'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                    categoryFilter === cat
                      ? 'bg-navy text-ivory dark:bg-amber dark:text-navy-900'
                      : 'border border-navy/10 bg-ivory-50 dark:border-ivory/10 dark:bg-navy-800'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {filteredMenu.map((item) => {
                const qty = cart[item.id] ?? 0;
                return (
                  <SurfaceCard key={item.id} className="overflow-hidden p-0">
                    <div className="relative h-36 w-full bg-navy/5">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                      <div className="absolute left-3 top-3 flex gap-1.5">
                        <Badge tone={item.available ? 'green' : 'red'}>
                          {item.available ? 'Available' : 'Sold Out'}
                        </Badge>
                        <Badge tone="navy">{item.prepMinutes} mins</Badge>
                      </div>
                    </div>
                    <div className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-sm font-bold">{item.name}</h3>
                        <span className="font-mono text-sm font-bold text-amber-600 dark:text-amber">
                          {formatCurrencyInr(item.priceInr)}
                        </span>
                      </div>
                      <p className="text-xs text-navy-400 line-clamp-2">{item.description}</p>
                      <div className="flex items-center justify-between pt-2">
                        <span className="text-[11px] text-campusGreen font-medium">
                          {item.isVeg ? '● Pure Veg' : '● Non-Veg'}
                        </span>
                        {item.available ? (
                          qty === 0 ? (
                            <button
                              type="button"
                              onClick={() => setCart((p) => ({ ...p, [item.id]: 1 }))}
                              className="inline-flex items-center gap-1 rounded-xl bg-navy px-3 py-1.5 text-xs font-semibold text-ivory dark:bg-amber dark:text-navy-900"
                            >
                              <Plus className="h-3.5 w-3.5" /> Add
                            </button>
                          ) : (
                            <div className="flex items-center gap-2 rounded-xl border border-navy/15 px-2 py-1 dark:border-ivory/15">
                              <button
                                type="button"
                                onClick={() => setCart((p) => ({ ...p, [item.id]: Math.max(0, qty - 1) }))}
                                aria-label="Decrease quantity"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="min-w-[16px] text-center text-xs font-bold">{qty}</span>
                              <button
                                type="button"
                                onClick={() => setCart((p) => ({ ...p, [item.id]: qty + 1 }))}
                                aria-label="Increase quantity"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )
                        ) : (
                          <span className="text-xs text-red-600">Unavailable</span>
                        )}
                      </div>
                    </div>
                  </SurfaceCard>
                );
              })}
            </div>
          </div>

          {/* Checkout Cart */}
          <SurfaceCard className="h-fit space-y-4 lg:col-span-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-base font-bold">
                <ShoppingBag className="h-4 w-4 text-amber" /> Your Order
              </h2>
              <Badge tone="green">Free Campus Delivery</Badge>
            </div>

            {cartItems.length === 0 ? (
              <p className="py-6 text-center text-xs text-navy-400">
                Add items from the canteen menu to checkout.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2 border-b border-navy/10 pb-3 text-xs dark:border-ivory/10">
                  {cartItems.map((c) => (
                    <div key={c.foodItemId} className="flex items-center justify-between">
                      <span>
                        {c.qty} × {c.name}
                      </span>
                      <span className="font-mono font-semibold">
                        {formatCurrencyInr(c.qty * c.unitPriceInr)}
                      </span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between pt-2 text-sm font-bold">
                    <span>Total</span>
                    <span>{formatCurrencyInr(cartTotal)}</span>
                  </div>
                </div>

                {/* Order Type & Capacity-Limited Slots */}
                <div className="space-y-2 text-xs">
                  <label className="block font-semibold">Order Timing</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['immediate', 'scheduled'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setOrderType(t)}
                        className={`rounded-xl py-2 font-semibold capitalize ${
                          orderType === t
                            ? 'bg-navy text-ivory dark:bg-amber dark:text-navy-900'
                            : 'border border-navy/15 dark:border-ivory/15'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                  <label className="block pt-1 font-semibold">Delivery Slot (Capacity Enforced)</label>
                  <select
                    value={selectedSlotId}
                    onChange={(e) => setSelectedSlotId(e.target.value)}
                    className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                  >
                    {slots.map((s) => {
                      const full = s.currentOrders >= s.maxCapacity;
                      return (
                        <option key={s.id} value={s.id} disabled={full}>
                          {s.label} ({s.currentOrders}/{s.maxCapacity}){full ? ' — FULL (Next slot available)' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Building -> Floor -> Room */}
                <div className="space-y-2 text-xs">
                  <label className="flex items-center gap-1 font-semibold">
                    <MapPin className="h-3.5 w-3.5 text-amber" /> Delivery Location (Building → Floor → Room)
                  </label>
                  <select
                    value={building}
                    onChange={(e) => {
                      const b = e.target.value;
                      setBuilding(b);
                      const firstLoc = locations.find((l) => l.building === b);
                      if (firstLoc) {
                        setFloor(firstLoc.floor);
                        setRoom(firstLoc.room);
                      }
                    }}
                    className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 dark:border-ivory/15 dark:bg-navy-900"
                  >
                    {buildings.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={floor}
                      onChange={(e) => setFloor(e.target.value)}
                      className="rounded-xl border border-navy/15 bg-ivory px-2.5 py-2 dark:border-ivory/15 dark:bg-navy-900"
                    >
                      {floors.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                    <select
                      value={room}
                      onChange={(e) => setRoom(e.target.value)}
                      className="rounded-xl border border-navy/15 bg-ivory px-2.5 py-2 dark:border-ivory/15 dark:bg-navy-900"
                    >
                      {rooms.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="Delivery instructions (e.g. Call outside lab)"
                    className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 dark:border-ivory/15 dark:bg-navy-900"
                  />
                </div>

                {/* Payment Method */}
                <div className="space-y-2 text-xs">
                  <label className="flex items-center gap-1 font-semibold">
                    <CreditCard className="h-3.5 w-3.5 text-campusGreen" /> Payment Method
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as FoodPaymentMethod)}
                    className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 dark:border-ivory/15 dark:bg-navy-900"
                  >
                    <option value="upi_on_delivery">UPI at Delivery</option>
                    <option value="cash_on_delivery">Cash at Delivery</option>
                    <option value="online_gateway" disabled={!paymentConfig.isOnlinePaymentReady}>
                      Online Payment {paymentConfig.isOnlinePaymentReady ? '(Server Verified)' : '(Requires Gateway Keys in .env)'}
                    </option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleCheckout}
                  className="w-full rounded-xl bg-navy py-2.5 text-xs font-semibold text-ivory shadow-card hover:bg-navy-600 dark:bg-amber dark:text-navy-900"
                >
                  Place Campus Order • {formatCurrencyInr(cartTotal)}
                </button>
              </div>
            )}
          </SurfaceCard>
        </div>
      )}

      {/* MY ORDERS & TRACKING */}
      {viewTab === 'my_orders' && (
        <div className="space-y-4">
          {myOrders.length === 0 ? (
            <EmptyState
              icon={<Clock className="h-6 w-6" />}
              title="No canteen orders yet"
              description="Order breakfast, snacks, or meals from the menu tab."
            />
          ) : (
            myOrders.map((ord) => (
              <SurfaceCard key={ord.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-display text-base font-bold">Order {ord.orderNumber}</span>
                    <span className="ml-2 text-xs text-navy-400">{formatRelativeTime(ord.createdAt)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={ord.status === 'delivered' ? 'green' : ord.status === 'cancelled' || ord.status === 'rejected' ? 'red' : 'amber'}>
                      {formatOrderStatusLabel(ord.status)}
                    </Badge>
                    <Badge tone="navy">
                      Delivery PIN: <strong className="font-mono">{ord.deliveryPin}</strong>
                    </Badge>
                  </div>
                </div>
                <div className="text-xs text-navy-500 dark:text-campusSlate-200">
                  {ord.items.map((i) => `${i.qty}× ${i.name}`).join(', ')} •{' '}
                  <strong>{formatCurrencyInr(ord.totalInr)}</strong> • {ord.paymentMethod.replace(/_/g, ' ')} ({ord.paymentStatus.replace(/_/g, ' ')})
                </div>
                <div className="text-xs text-navy-400">
                  Deliver to: {ord.deliveryBuilding}, {ord.deliveryFloor}, {ord.deliveryRoom} ({ord.scheduledSlotLabel})
                  {ord.assignedDeliveryName && ` • Delivery Staff: ${ord.assignedDeliveryName}`}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {ord.status === 'placed' && (
                    <button
                      type="button"
                      onClick={() => transitionFoodOrderStatus(ord.id, 'cancelled')}
                      className="rounded-xl border border-red-500/30 px-3 py-1.5 text-xs font-semibold text-red-600"
                    >
                      Cancel Order
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const nextCart: Record<string, number> = {};
                      ord.items.forEach((i) => {
                        nextCart[i.foodItemId] = i.qty;
                      });
                      setCart(nextCart);
                      setViewTab('order');
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-navy/15 px-3 py-1.5 text-xs font-semibold dark:border-ivory/15"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Reorder
                  </button>
                  <div className="flex flex-1 min-w-[200px] gap-2">
                    <input
                      type="text"
                      value={issueInputs[ord.id] ?? ''}
                      onChange={(e) => setIssueInputs((p) => ({ ...p, [ord.id]: e.target.value }))}
                      placeholder="Report order issue..."
                      className="flex-1 rounded-xl border border-navy/15 bg-ivory px-3 py-1.5 text-xs dark:border-ivory/15 dark:bg-navy-900"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!issueInputs[ord.id]?.trim()) return;
                        reportFoodOrderIssue(ord.id, issueInputs[ord.id].trim());
                        setIssueInputs((p) => ({ ...p, [ord.id]: '' }));
                      }}
                      className="rounded-xl bg-ivory-200 px-3 py-1.5 text-xs font-semibold dark:bg-navy-700"
                    >
                      Report
                    </button>
                  </div>
                </div>
              </SurfaceCard>
            ))
          )}
        </div>
      )}

      {/* CANTEEN OWNER / KITCHEN DASHBOARD */}
      {viewTab === 'canteen' && isCanteenStaff && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <SurfaceCard>
              <div className="text-xs text-navy-400">Total Campus Orders</div>
              <div className="mt-1 font-display text-2xl font-bold">{collegeOrders.length}</div>
            </SurfaceCard>
            <SurfaceCard>
              <div className="text-xs text-navy-400">Active Kitchen Queue</div>
              <div className="mt-1 font-display text-2xl font-bold">
                {collegeOrders.filter((o) => ['placed', 'accepted', 'preparing', 'ready'].includes(o.status)).length}
              </div>
            </SurfaceCard>
            <SurfaceCard>
              <div className="text-xs text-navy-400">Delivered Revenue</div>
              <div className="mt-1 font-display text-2xl font-bold text-campusGreen">
                {formatCurrencyInr(deliveredRevenue)}
              </div>
            </SurfaceCard>
          </div>

          <SurfaceCard className="space-y-3">
            <h2 className="font-display text-base font-bold">Kitchen Display & Order Dispatch</h2>
            {collegeOrders.map((ord) => (
              <div
                key={ord.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy/10 bg-ivory p-3.5 text-xs dark:border-ivory/10 dark:bg-navy-900/60"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{ord.orderNumber}</span>
                    <Badge tone="amber">{formatOrderStatusLabel(ord.status)}</Badge>
                    <span className="font-semibold">{ord.studentName}</span>
                  </div>
                  <div>
                    {ord.items.map((i) => `${i.qty}× ${i.name}`).join(', ')} • {formatCurrencyInr(ord.totalInr)}
                  </div>
                  <div className="text-navy-400">
                    {ord.deliveryBuilding}, {ord.deliveryRoom} • {ord.scheduledSlotLabel}
                  </div>
                  {ord.issueReported && (
                    <div className="flex items-center gap-1 text-red-600">
                      <AlertCircle className="h-3.5 w-3.5" /> Issue: {ord.issueReported}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {ord.status === 'placed' && (
                    <>
                      <button
                        type="button"
                        onClick={() => transitionFoodOrderStatus(ord.id, 'accepted')}
                        className="rounded-lg bg-campusGreen px-3 py-1.5 font-semibold text-ivory"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => transitionFoodOrderStatus(ord.id, 'rejected')}
                        className="rounded-lg bg-red-600 px-3 py-1.5 font-semibold text-ivory"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {ord.status === 'accepted' && (
                    <button
                      type="button"
                      onClick={() => transitionFoodOrderStatus(ord.id, 'preparing')}
                      className="rounded-lg bg-amber px-3 py-1.5 font-semibold text-navy-900"
                    >
                      Start Preparing
                    </button>
                  )}
                  {ord.status === 'preparing' && (
                    <button
                      type="button"
                      onClick={() => transitionFoodOrderStatus(ord.id, 'ready')}
                      className="rounded-lg bg-navy px-3 py-1.5 font-semibold text-ivory"
                    >
                      Mark Ready
                    </button>
                  )}
                  {ord.status === 'ready' &&
                    deliveryWorkers.map((dw) => (
                      <button
                        key={dw.id}
                        type="button"
                        onClick={() => assignDeliveryPartner(ord.id, dw.id)}
                        className="rounded-lg bg-campusGreen px-3 py-1.5 font-semibold text-ivory"
                      >
                        Assign → {dw.fullName.split(' ')[0]}
                      </button>
                    ))}
                </div>
              </div>
            ))}
          </SurfaceCard>

          <SurfaceCard className="space-y-4">
            <h2 className="font-display text-base font-bold">Menu Management</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {menu.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl border border-navy/10 bg-ivory p-3 text-xs dark:border-ivory/10 dark:bg-navy-900/60"
                >
                  <div>
                    <div className="font-semibold">{item.name}</div>
                    <div className="text-navy-400">{formatCurrencyInr(item.priceInr)}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFoodAvailability(item.id)}
                    className={`rounded-lg px-2.5 py-1 font-semibold ${
                      item.available ? 'bg-campusGreen/15 text-campusGreen' : 'bg-red-500/15 text-red-600'
                    }`}
                  >
                    {item.available ? 'In Stock' : 'Paused'}
                  </button>
                </div>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addFoodMenuItem({
                  name: newItemName,
                  category: newItemCategory,
                  description: newItemDesc || 'Freshly prepared at NMIET Main Canteen.',
                  priceInr: newItemPrice,
                  available: true,
                  prepMinutes: 10,
                  isVeg: true,
                  imageUrl: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80',
                });
                setNewItemName('');
                setNewItemDesc('');
              }}
              className="grid gap-2 border-t border-navy/10 pt-3 sm:grid-cols-4 dark:border-ivory/10"
            >
              <input
                type="text"
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                placeholder="New menu item name"
                className="rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                required
              />
              <select
                value={newItemCategory}
                onChange={(e) => setNewItemCategory(e.target.value as FoodItem['category'])}
                className="rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
              >
                <option value="Breakfast">Breakfast</option>
                <option value="Meals & Thali">Meals & Thali</option>
                <option value="Snacks">Snacks</option>
                <option value="Beverages">Beverages</option>
                <option value="Desserts">Desserts</option>
              </select>
              <input
                type="number"
                min={5}
                value={newItemPrice}
                onChange={(e) => setNewItemPrice(Number(e.target.value))}
                placeholder="Price ₹"
                className="rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:border-ivory/15 dark:bg-navy-900"
                required
              />
              <button
                type="submit"
                className="rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-ivory dark:bg-amber dark:text-navy-900"
              >
                + Add Item
              </button>
            </form>
          </SurfaceCard>
        </div>
      )}

      {/* DELIVERY EMPLOYEE WORKSPACE */}
      {viewTab === 'delivery' && isDeliveryStaff && (
        <div className="space-y-4">
          {myAssignedDeliveries.length === 0 ? (
            <EmptyState
              icon={<Truck className="h-6 w-6" />}
              title="No assigned deliveries"
              description="Canteen staff will assign ready orders to delivery employees here."
            />
          ) : (
            myAssignedDeliveries.map((ord) => (
              <SurfaceCard key={ord.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-display text-base font-bold">{ord.orderNumber}</span> •{' '}
                    <span className="text-xs font-semibold">{ord.studentName}</span>
                  </div>
                  <div className="flex gap-2">
                    <Badge tone="amber">{formatOrderStatusLabel(ord.status)}</Badge>
                    <Badge tone={ord.paymentStatus === 'collected' || ord.paymentStatus === 'paid_verified' ? 'green' : 'red'}>
                      Payment: {ord.paymentStatus.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                </div>

                <div className="text-xs">
                  <strong>Destination:</strong> {ord.deliveryBuilding} → {ord.deliveryFloor} → {ord.deliveryRoom}
                  {ord.deliveryInstructions ? ` (${ord.deliveryInstructions})` : ''}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {ord.status === 'assigned' && (
                    <button
                      type="button"
                      onClick={() => transitionFoodOrderStatus(ord.id, 'picked_up')}
                      className="rounded-xl bg-navy px-3 py-1.5 text-xs font-semibold text-ivory"
                    >
                      Confirm Pickup from Canteen
                    </button>
                  )}
                  {ord.status === 'picked_up' && (
                    <button
                      type="button"
                      onClick={() => transitionFoodOrderStatus(ord.id, 'out_for_delivery')}
                      className="rounded-xl bg-amber px-3 py-1.5 text-xs font-semibold text-navy-900"
                    >
                      Mark Out for Delivery
                    </button>
                  )}

                  {['assigned', 'picked_up', 'out_for_delivery'].includes(ord.status) && (
                    <>
                      <div className="flex items-center gap-1.5">
                        <KeyRound className="h-4 w-4 text-amber" />
                        <input
                          type="text"
                          maxLength={4}
                          value={pinInputs[ord.id] ?? ''}
                          onChange={(e) => setPinInputs((p) => ({ ...p, [ord.id]: e.target.value }))}
                          placeholder="4-digit PIN"
                          className="w-28 rounded-xl border border-navy/15 bg-ivory px-2.5 py-1.5 font-mono text-xs dark:border-ivory/15 dark:bg-navy-900"
                        />
                        <button
                          type="button"
                          onClick={() => verifyFoodDeliveryPin(ord.id, pinInputs[ord.id] ?? '')}
                          className="inline-flex items-center gap-1 rounded-xl bg-campusGreen px-3 py-1.5 text-xs font-semibold text-ivory"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Verify PIN & Deliver
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => transitionFoodOrderStatus(ord.id, 'delivery_failed')}
                        className="rounded-xl border border-red-500/30 px-3 py-1.5 text-xs font-semibold text-red-600"
                      >
                        Mark Failed
                      </button>
                    </>
                  )}

                  {/* Separate Payment Collection from Delivery Completion */}
                  {ord.paymentStatus === 'unpaid' && ord.paymentMethod !== 'online_gateway' && (
                    <button
                      type="button"
                      onClick={() => recordFoodPaymentCollection(ord.id, ord.paymentMethod)}
                      className="rounded-xl border border-campusGreen/40 bg-campusGreen/10 px-3 py-1.5 text-xs font-semibold text-campusGreen"
                    >
                      Record {ord.paymentMethod === 'upi_on_delivery' ? 'UPI' : 'Cash'} Collected ({formatCurrencyInr(ord.totalInr)})
                    </button>
                  )}
                </div>
              </SurfaceCard>
            ))
          )}
        </div>
      )}
    </PageTransition>
  );
};
