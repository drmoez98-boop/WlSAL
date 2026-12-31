-- Keep internal operations notes out of authenticated customer reads.
revoke select on table public.local_order_requests from authenticated;
grant select (id, customer_id, request_type, request_description, quantity, preferred_merchant, city, district, delivery_address, customer_phone, status, created_at, updated_at)
  on public.local_order_requests to authenticated;
