do $$
declare
  fk_exists boolean;
begin
  select exists (
    select 1
    from pg_constraint
    where conname = 'order_notification_outbox_recipient_user_id_fkey'
      and conrelid = 'public.order_notification_outbox'::regclass
      and confrelid = 'auth.users'::regclass
  ) into fk_exists;

  if not fk_exists then
    raise exception 'Notification recipient foreign key is missing or targets the wrong table';
  end if;
end
$$;

insert into auth.users(id)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
on conflict (id) do nothing;

insert into public.order_notification_outbox(recipient_user_id)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

do $$
begin
  begin
    insert into public.order_notification_outbox(recipient_user_id)
    values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
    raise exception 'Orphan notification recipient unexpectedly succeeded';
  exception
    when foreign_key_violation then
      null;
  end;
end
$$;

truncate public.order_notification_outbox;
delete from auth.users where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
