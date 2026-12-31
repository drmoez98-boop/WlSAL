-- WISAL customer-safe in-app notifications for verified order lifecycle events.
-- This migration creates an outbox only; it sends no email, SMS, or WhatsApp messages.

create table if not exists public.order_notification_outbox (
  id uuid primary key default gen_random_uuid(),
  idempotency_key text not null unique,
  order_id uuid not null references public.orders(id) on delete restrict,
  recipient_user_id uuid not null references auth.users(id) on delete restrict,
  event_type text not null check (event_type in (
    'order_confirmed','preparing','on_the_way','delivered','cancelled'
  )),
  customer_title text not null,
  customer_message text not null,
  delivery_state text not null default 'queued'
    check (delivery_state in ('queued','sent','failed','suppressed')),
  channel text not null default 'in_app'
    check (channel in ('in_app','email','sms','whatsapp')),
  provider_message_id text,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  last_attempt_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists order_notification_outbox_recipient_created_idx
  on public.order_notification_outbox(recipient_user_id, created_at desc);
create index if not exists order_notification_outbox_order_created_idx
  on public.order_notification_outbox(order_id, created_at asc);

alter table public.order_notification_outbox enable row level security;
revoke all on public.order_notification_outbox from public, anon, authenticated;
grant select (id, order_id, event_type, customer_title, customer_message, created_at)
  on public.order_notification_outbox to authenticated;
grant all on public.order_notification_outbox to service_role;

drop policy if exists "Customers read their own WISAL order updates"
  on public.order_notification_outbox;
create policy "Customers read their own WISAL order updates"
  on public.order_notification_outbox for select to authenticated
  using (recipient_user_id = (select auth.uid()));

-- The trigger can only create fixed, customer-safe messages from server-written states.
-- It accepts no caller-controlled text and cannot send externally.
create or replace function public.wisal_enqueue_customer_order_update()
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
  if tg_op = 'UPDATE' then
    if old.status is not distinct from new.status then return new; end if;
  end if;

  case new.status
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
      -- Pending/unpaid, unknown, or intermediate states are not customer confirmations.
      return new;
  end case;

  if new.customer_id is null then return new; end if;

  insert into public.order_notification_outbox(
    idempotency_key, order_id, recipient_user_id, event_type,
    customer_title, customer_message, delivery_state, channel
  ) values (
    'order:' || new.id::text || ':status:' || new.status,
    new.id, new.customer_id, v_event, v_title, v_message, 'queued', 'in_app'
  ) on conflict (idempotency_key) do nothing;

  return new;
end;
$$;

revoke all on function public.wisal_enqueue_customer_order_update() from public, anon, authenticated;
drop trigger if exists wisal_order_customer_notification on public.orders;
create trigger wisal_order_customer_notification
  after insert or update of status on public.orders
  for each row execute function public.wisal_enqueue_customer_order_update();

-- Notify once when fulfilment actually begins. "On the way" is emitted only by the
-- order-level shipped transition after admin verifies every line was handed to courier.
create or replace function public.wisal_enqueue_customer_preparing_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
begin
  if new.fulfillment_status not in ('accepted','preparing') then return new; end if;
  if tg_op = 'UPDATE' then
    if old.fulfillment_status is not distinct from new.fulfillment_status then return new; end if;
  end if;

  select * into v_order from public.orders where id = new.order_id;
  if not found or v_order.customer_id is null or v_order.payment_status <> 'paid' then
    return new;
  end if;

  insert into public.order_notification_outbox(
    idempotency_key, order_id, recipient_user_id, event_type,
    customer_title, customer_message, delivery_state, channel
  ) values (
    'order:' || new.order_id::text || ':preparing',
    new.order_id, v_order.customer_id, 'preparing',
    'بدأ تجهيز طلبك',
    'بدأت وِصال تجهيز طلبك. سنوافيك بتحديث عند انتقاله إلى التوصيل.',
    'queued', 'in_app'
  ) on conflict (idempotency_key) do nothing;

  return new;
end;
$$;

revoke all on function public.wisal_enqueue_customer_preparing_update() from public, anon, authenticated;
drop trigger if exists wisal_order_item_preparing_notification on public.order_items;
create trigger wisal_order_item_preparing_notification
  after insert or update of fulfillment_status on public.order_items
  for each row execute function public.wisal_enqueue_customer_preparing_update();

comment on table public.order_notification_outbox is
  'Private customer-safe WISAL in-app order updates. No external messaging provider is invoked.';
