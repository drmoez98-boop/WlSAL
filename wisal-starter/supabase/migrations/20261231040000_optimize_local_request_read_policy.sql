-- Consolidate customer/admin SELECT access and cache auth.uid() per statement.
drop policy if exists "Customers can read own local order requests" on public.local_order_requests;
drop policy if exists "WISAL admins can read local order requests" on public.local_order_requests;

create policy "Customers and admins can read authorized local order requests"
on public.local_order_requests
for select
to authenticated
using (
  customer_id = (select auth.uid())
  or exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
  )
);
