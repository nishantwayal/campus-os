-- Campus OS — Storage Buckets, Server-Side State Transitions & Delivery PIN RPCs

-- 1. Storage buckets (private by default)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('academic-resources', 'academic-resources', false, 15728640, array['application/pdf', 'image/png', 'image/jpeg']),
  ('assignment-submissions', 'assignment-submissions', false, 15728640, array['application/pdf', 'image/png', 'image/jpeg']),
  ('sharespace-images', 'sharespace-images', false, 5242880, array['image/png', 'image/jpeg', 'image/webp']),
  ('helpdesk-attachments', 'helpdesk-attachments', false, 5242880, array['image/png', 'image/jpeg', 'application/pdf'])
on conflict (id) do nothing;

-- 2. Backend-enforced Food Express order state transition RPC
create or replace function public.transition_food_order(
  p_order_id uuid,
  p_next_status text,
  p_note text default null
)
returns public.food_orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.food_orders;
  v_prev_status text;
  v_allowed boolean := false;
begin
  select * into v_order from public.food_orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found';
  end if;
  v_prev_status := v_order.status;

  -- Enforce valid transitions server-side
  v_allowed := case v_order.status
    when 'placed' then p_next_status in ('accepted', 'rejected', 'cancelled')
    when 'accepted' then p_next_status in ('preparing', 'cancelled')
    when 'preparing' then p_next_status in ('ready', 'cancelled')
    when 'ready' then p_next_status in ('assigned', 'cancelled')
    when 'assigned' then p_next_status in ('picked_up', 'delivery_failed')
    when 'picked_up' then p_next_status in ('out_for_delivery', 'delivery_failed')
    when 'out_for_delivery' then p_next_status in ('delivered', 'delivery_failed')
    when 'delivery_failed' then p_next_status in ('assigned', 'refund_pending')
    when 'cancelled' then p_next_status in ('refund_pending')
    when 'refund_pending' then p_next_status in ('refunded')
    else false
  end;

  if not v_allowed then
    raise exception 'Invalid order status transition from % to %', v_order.status, p_next_status;
  end if;

  -- Role check: students may only cancel while placed; staff/delivery handle fulfillment
  if p_next_status = 'cancelled' and v_order.student_id = auth.uid() and v_order.status = 'placed' then
    null; -- permitted
  elsif not (
    public.has_college_role(v_order.college_id, array['canteen_owner', 'canteen_employee', 'delivery_employee', 'super_admin'])
  ) then
    raise exception 'Unauthorized status transition';
  end if;

  update public.food_orders
  set status = p_next_status,
      updated_at = now()
  where id = p_order_id
  returning * into v_order;

  insert into public.order_status_history (college_id, order_id, previous_status, new_status, changed_by, note)
  values (v_order.college_id, v_order.id, v_prev_status, p_next_status, auth.uid(), p_note);

  return v_order;
end;
$$;

-- 3. Delivery PIN verification RPC (separates delivery completion from payment collection)
create or replace function public.verify_delivery_pin(
  p_order_id uuid,
  p_pin text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.food_orders;
  v_assigned boolean;
begin
  select * into v_order from public.food_orders where id = p_order_id;
  if not found then
    raise exception 'Order not found';
  end if;

  select exists (
    select 1 from public.delivery_assignments da
    where da.order_id = p_order_id and da.delivery_employee_id = auth.uid()
  ) into v_assigned;

  if not v_assigned and not public.has_college_role(v_order.college_id, array['canteen_owner', 'super_admin']) then
    raise exception 'Not assigned to this delivery';
  end if;

  if v_order.delivery_pin_hash <> crypt(p_pin, v_order.delivery_pin_hash) then
    return false;
  end if;

  update public.delivery_assignments
  set pin_verified_at = now()
  where order_id = p_order_id;

  perform public.transition_food_order(p_order_id, 'delivered', 'Verified via student delivery PIN');
  return true;
end;
$$;
