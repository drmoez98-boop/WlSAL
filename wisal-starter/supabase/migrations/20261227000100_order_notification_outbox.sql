-- WISAL: private transactional order-update outbox.
-- Apply only after reviewing the existing Supabase project and backup state.
-- No provider is configured and no messages are sent by this migration.

create table if not exists public.order_notification_outbox (
  id uuid primary key default gen_random_uuid(),
  idempotency_key text not null unique,
  order_id uuid not null,
  recipient_user_id uuid not null,
  event_type text not null check (
    event_type in (
      'order_confirmed',
      'preparing',
      'on_the_way',
      'delivered',
      'damaged_item_reported',
      'non_delivery_reported'
    )
  ),
  customer_title text not null,
  customer_message text not null,
  delivery_state text not null default 'queued'
    check (delivery_state in ('queued', 'sent', 'failed', 'suppressed')),
  channel text not null default 'in_app'
    check (channel in ('in_app', 'email', 'sms', 'whatsapp')),
  provider_message_id text,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  last_attempt_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists order_notification_outbox_recipient_created_idx
  on public.order_notification_outbox (recipient_user_id, created_at desc);

create index if not exists order_notification_outbox_order_created_idx
  on public.order_notification_outbox (order_id, created_at asc);

alter table public.order_notification_outbox enable row level security;

-- Customers can read only the customer-safe columns of their own updates.
revoke all on public.order_notification_outbox from anon, authenticated;
grant select (
  id,
  order_id,
  event_type,
  customer_title,
  customer_message,
  created_at
) on public.order_notification_outbox to authenticated;

drop policy if exists "Customers read their own WISAL order updates"
  on public.order_notification_outbox;

create policy "Customers read their own WISAL order updates"
  on public.order_notification_outbox
  for select
  to authenticated
  using (recipient_user_id = auth.uid());

-- Only trusted server-side service-role code can enqueue/update delivery state.
grant all on public.order_notification_outbox to service_role;

comment on table public.order_notification_outbox is
  'Private WISAL transactional order-update outbox. Service-role writes only; customers receive column-limited reads of their own updates.';
comment on column public.order_notification_outbox.idempotency_key is
  'Unique server-generated event key. Replayed webhooks must reuse the same key to prevent duplicate notifications.';
comment on column public.order_notification_outbox.customer_message is
  'Customer-safe WISAL wording only. Never include supplier/store identity, procurement cost, margin, or internal notes.';
