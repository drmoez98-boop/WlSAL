alter table public.payment_intents
  add column if not exists checkout_url text;

alter table public.payment_intents
  drop constraint if exists payment_intents_checkout_url_https_check;

alter table public.payment_intents
  add constraint payment_intents_checkout_url_https_check
  check (checkout_url is null or checkout_url ~ '^https://');

revoke all on public.payment_intents from public, anon, authenticated;
grant all on public.payment_intents to service_role;