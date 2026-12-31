-- The historical outbox migration did not attach recipient_user_id to auth.users.
-- Add the intended referential constraint after verifying existing rows are valid.
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'order_notification_outbox_recipient_user_id_fkey'
      and conrelid = 'public.order_notification_outbox'::regclass
  ) then
    if exists (
      select 1
      from public.order_notification_outbox o
      left join auth.users u on u.id = o.recipient_user_id
      where u.id is null
    ) then
      raise exception 'Cannot add notification recipient foreign key: orphaned recipient_user_id rows exist';
    end if;

    alter table public.order_notification_outbox
      add constraint order_notification_outbox_recipient_user_id_fkey
      foreign key (recipient_user_id) references auth.users(id) on delete restrict;
  end if;
end
$$;
