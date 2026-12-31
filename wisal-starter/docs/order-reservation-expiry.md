# WISAL unpaid reservation expiry

- Each order created by `wisal_create_order_atomic` receives a 30-minute reservation expiry.
- The server-only RPC `wisal_expire_unpaid_orders` cancels expired unpaid orders in bounded batches. The existing cancellation trigger restores reserved stock once.
- The protected endpoint is `GET /api/internal/orders/expire`.
- Configure the deployment environment variable `CRON_SECRET` with a long random value. The scheduler must send `Authorization: Bearer <CRON_SECRET>`.
- Schedule the endpoint at least every 5 minutes using an approved scheduler. Do not expose the secret in client code or logs.
- This endpoint does not collect payments or cancel paid orders.
- Until the migration is applied and the scheduler plus secret are configured, expiry is prepared but not active.
