-- WISAL secure order lifecycle foundation.
-- Uses the verified existing schema:
-- orders(id, customer_id, total_amount, status, created_at)
-- order_items(id, order_id, product_id, supplier_id, quantity, unit_price, created_at)
-- This migration does not create checkout/payment endpoints or expose writes to browser clients.

begin;

-- Customer/admin/supplier access helpers run with a fixed search_path and are not callable by anon.
create or replace function public.wisal_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  -- profiles.role is maintained by trusted database/admin operations.
  -- Authenticated users have no UPDATE grant on this column.
  select auth.uid() is not null and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  );
$$;

create or replace function public.wisal_is_supplier_for(p_supplier_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1 from public.suppliers s
    where s.id = p_supplier_id
      and s.user_id = auth.uid()
      and s.status = 'approved'
  );
$$;

revoke all on function public.wisal_is_admin() from public, anon;
revoke all on function public.wisal_is_supplier_for(uuid) from public, anon;
grant execute on function public.wisal_is_admin() to authenticated;
grant execute on function public.wisal_is_supplier_for(uuid) to authenticated;

-- Orders are readable only by their customer and WISAL administrators.
alter table public.orders enable row level security;
revoke all on public.orders from anon, authenticated;
grant select on public.orders to authenticated;

drop policy if exists "Customers read their own WISAL orders" on public.orders;
create policy "Customers read their own WISAL orders"
  on public.orders for select to authenticated
  using (customer_id = auth.uid() or public.wisal_is_admin());

-- Order lines are visible only to the owning customer, the approved supplier of that line,
-- or WISAL administrators. Supplier access does not reveal the customer's profile.
alter table public.order_items enable row level security;
revoke all on public.order_items from anon, authenticated;
grant select on public.order_items to authenticated;

drop policy if exists "Customers read their own WISAL order items" on public.order_items;
create policy "Customers read their own WISAL order items"
  on public.order_items for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id and o.customer_id = auth.uid()
    )
    or public.wisal_is_admin()
    or public.wisal_is_supplier_for(order_items.supplier_id)
  );

-- The browser cannot create orders, alter order status, or write order lines.
-- Trusted server-side code (service_role) remains the only writer.
grant all on public.orders to service_role;
grant all on public.order_items to service_role;

-- Tie notification rows to real orders.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'order_notification_outbox_order_id_fkey'
      and conrelid = 'public.order_notification_outbox'::regclass
  ) then
    alter table public.order_notification_outbox
      add constraint order_notification_outbox_order_id_fkey
      foreign key (order_id) references public.orders(id) on delete restrict;
  end if;
end $$;

alter table public.order_notification_outbox
  drop constraint if exists order_notification_outbox_event_type_check;
alter table public.order_notification_outbox
  add constraint order_notification_outbox_event_type_check
  check (event_type in (
    'order_received',
    'order_confirmed',
    'preparing',
    'on_the_way',
    'delivered',
    'cancelled',
    'damaged_item_reported',
    'non_delivery_reported'
  ));

-- Server-side status events populate the in-app notification feed.
-- Unique idempotency keys make retries and duplicate trigger invocations harmless.
create or replace function public.wisal_emit_order_status_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event text;
  v_title text;
  v_message text;
begin
  if new.customer_id is null or new.status is null then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.status is not distinct from new.status then
    return new;
  end if;

  case new.status
    when 'pending' then
      -- A pending order is not proof of successful prepayment. Do not notify or confirm it.
      return new;
    when 'confirmed' then
      v_event := 'order_confirmed';
      v_title := 'تم تأكيد طلبك';
      v_message := 'تم تأكيد طلبك لدى وِصال وبدأت إجراءات تجهيزه.';
    when 'shipped' then
      v_event := 'on_the_way';
      v_title := 'طلبك في الطريق إليك';
      v_message := 'تم تسليم طلبك لشريك التوصيل، وطلبك في الطريق إليك.';
    when 'delivered' then
      v_event := 'delivered';
      v_title := 'تم تسليم طلبك';
      v_message := 'تم تسجيل اكتمال تسليم طلبك. شكرًا لاختيارك وِصال.';
    when 'cancelled' then
      v_event := 'cancelled';
      v_title := 'تم إلغاء الطلب';
      v_message := 'تم تحديث حالة طلبك إلى ملغي. يمكنك التواصل مع دعم وِصال عند الحاجة.';
    else
      -- Unknown statuses are never presented as confirmed customer-facing events.
      return new;
  end case;

  insert into public.order_notification_outbox (
    idempotency_key,
    order_id,
    recipient_user_id,
    event_type,
    customer_title,
    customer_message,
    delivery_state,
    channel
  ) values (
    'order:' || new.id::text || ':status:' || new.status,
    new.id,
    new.customer_id,
    v_event,
    v_title,
    v_message,
    'queued',
    'in_app'
  )
  on conflict (idempotency_key) do nothing;

  return new;
end;
$$;

revoke all on function public.wisal_emit_order_status_update() from public, anon, authenticated;

drop trigger if exists wisal_order_status_notification on public.orders;
create trigger wisal_order_status_notification
  after insert or update of status on public.orders
  for each row execute function public.wisal_emit_order_status_update();

commit;
