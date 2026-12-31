# WISAL unpaid reservation expiry

- Every newly created order receives a 30-minute stock reservation.
- The server-only RPC `wisal_expire_unpaid_orders` cancels expired unpaid orders in bounded batches. The cancellation trigger restores stock exactly once.
- The migration installs the already-available `pg_cron` extension and schedules `wisal_expire_unpaid_reservations` every five minutes.
- The job only touches orders still pending and unpaid; paid orders are never auto-cancelled.
- The protected endpoint `GET /api/internal/orders/expire` remains an authenticated manual fallback. It requires `CRON_SECRET` and must not be exposed to browsers.
- This is prepared on the PR branch only. It becomes active only after the migration is reviewed and applied to the target Supabase database.
