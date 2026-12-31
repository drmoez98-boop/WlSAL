create index if not exists payment_intents_customer_id_idx
  on public.payment_intents(customer_id);

drop policy if exists "Customers read their own WISAL orders" on public.orders;
create policy "Customers read their own WISAL orders"
  on public.orders for select to authenticated
  using (customer_id = (select auth.uid()) or (select public.wisal_is_admin()));

drop policy if exists "Customers read their own WISAL order items" on public.order_items;
create policy "Customers read their own WISAL order items"
  on public.order_items for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id and o.customer_id = (select auth.uid())
    )
    or (select public.wisal_is_admin())
    or public.wisal_is_supplier_for(order_items.supplier_id)
  );

drop policy if exists "Customers read their own WISAL order updates" on public.order_notification_outbox;
create policy "Customers read their own WISAL order updates"
  on public.order_notification_outbox for select to authenticated
  using (recipient_user_id = (select auth.uid()));