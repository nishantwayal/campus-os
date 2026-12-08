import type {
  FoodOrder,
  FoodOrderStatus,
  FoodPaymentMethod,
  FoodPaymentStatus,
  UserRole,
} from '@/types/campus';
import { hasAnyRole } from '@/lib/utils';

export const ALLOWED_ORDER_TRANSITIONS: Record<FoodOrderStatus, FoodOrderStatus[]> = {
  placed: ['accepted', 'rejected', 'cancelled'],
  accepted: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['assigned', 'cancelled'],
  assigned: ['picked_up', 'delivery_failed'],
  picked_up: ['out_for_delivery', 'delivery_failed'],
  out_for_delivery: ['delivered', 'delivery_failed'],
  delivered: [],
  delivery_failed: ['assigned', 'refund_pending'],
  rejected: ['refund_pending'],
  cancelled: ['refund_pending'],
  refund_pending: ['refunded'],
  refunded: [],
};

export function canTransitionOrder(
  current: FoodOrderStatus,
  next: FoodOrderStatus,
  actorRoles: UserRole[],
  isOrderOwner: boolean,
): { allowed: boolean; reason?: string } {
  const validTargets = ALLOWED_ORDER_TRANSITIONS[current] ?? [];
  if (!validTargets.includes(next)) {
    return {
      allowed: false,
      reason: `Transition from "${current}" to "${next}" is not permitted.`,
    };
  }

  // Student can only cancel an unaccepted placed order
  if (next === 'cancelled' && current === 'placed' && isOrderOwner) {
    return { allowed: true };
  }

  const canteenRoles: UserRole[] = ['canteen_owner', 'canteen_employee', 'super_admin'];
  const deliveryRoles: UserRole[] = ['delivery_employee', 'canteen_owner', 'super_admin'];

  if (['accepted', 'rejected', 'preparing', 'ready', 'assigned', 'refund_pending', 'refunded'].includes(next)) {
    if (!hasAnyRole(actorRoles, canteenRoles)) {
      return { allowed: false, reason: 'Only authorized canteen staff can perform this step.' };
    }
    return { allowed: true };
  }

  if (['picked_up', 'out_for_delivery', 'delivered', 'delivery_failed'].includes(next)) {
    if (!hasAnyRole(actorRoles, deliveryRoles)) {
      return { allowed: false, reason: 'Only assigned delivery staff can update delivery progress.' };
    }
    return { allowed: true };
  }

  return { allowed: false, reason: 'Insufficient permissions for this order transition.' };
}

export function verifyDeliveryPinAndComplete(
  order: FoodOrder,
  enteredPin: string,
  actorRoles: UserRole[],
  actorName: string,
): { ok: boolean; updatedOrder?: FoodOrder; error?: string } {
  if (!hasAnyRole(actorRoles, ['delivery_employee', 'canteen_owner', 'super_admin'])) {
    return { ok: false, error: 'Only delivery staff or canteen owner can verify delivery PIN.' };
  }
  if (!['assigned', 'picked_up', 'out_for_delivery'].includes(order.status)) {
    return { ok: false, error: `Order cannot be completed from status "${order.status}".` };
  }
  if (enteredPin.trim() !== order.deliveryPin) {
    return { ok: false, error: 'Incorrect 4-digit delivery PIN. Ask the student to read their PIN.' };
  }
  const now = new Date().toISOString();
  return {
    ok: true,
    updatedOrder: {
      ...order,
      status: 'delivered',
      statusHistory: [
        ...order.statusHistory,
        {
          status: 'delivered',
          at: now,
          actor: `${actorName} (PIN Verified)`,
        },
      ],
    },
  };
}

export function recordDeliveryPaymentCollection(
  order: FoodOrder,
  method: FoodPaymentMethod,
  actorRoles: UserRole[],
): { ok: boolean; paymentStatus?: FoodPaymentStatus; error?: string } {
  if (!hasAnyRole(actorRoles, ['delivery_employee', 'canteen_owner', 'super_admin'])) {
    return { ok: false, error: 'Unauthorized to record payment collection.' };
  }
  if (['cancelled', 'rejected', 'refunded'].includes(order.status)) {
    return { ok: false, error: 'Cannot collect payment on a cancelled or refunded order.' };
  }
  if (method === 'online_gateway') {
    return {
      ok: false,
      error: 'Online gateway payments must be verified server-side via webhook/edge function.',
    };
  }
  return {
    ok: true,
    paymentStatus: 'collected',
  };
}

export function formatOrderStatusLabel(status: FoodOrderStatus): string {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
