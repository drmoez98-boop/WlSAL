# WISAL order isolation and concurrency acceptance

## Code-review finding and remediation

The original atomic checkout function locks product rows in deterministic order and has a unique index on the checkout request key. A concurrent retry using the same customer and request key could nevertheless lose the unique-index race and receive a generic error rather than the first request's order ID.

Migration `20261231235900_wisal_concurrent_checkout_idempotency.sql` preserves the existing stock-reservation implementation behind a server-only wrapper. If the implementation raises a unique violation, the wrapper looks up the order for the same customer and request key and returns its ID. Other unique violations are re-raised. The wrapper and implementation remain executable only by `service_role`.

## Verification performed in this change

- Static regression tests assert the unique-violation recovery path, customer/key scoping, re-raising unrelated conflicts, and server-only grants.
- A rollback-only SQL dry run on the linked Supabase project successfully renamed the function inside a transaction, created the wrapper, applied grants, checked privileges, and rolled back.
- The privilege check returned: anon execute = false; authenticated execute = false; service_role execute = true.
- A rollback-only RLS fixture test created two customers, two suppliers, one admin, two orders, two order lines, and two notifications, switched into the `authenticated` database role with each identity claim, recorded the results, and rolled back all fixtures. Customer A/B each saw exactly their own 1 order, 1 notification, and 1 order line; neither supplier saw orders or notifications, and each supplier saw only its own 1 line; admin saw both orders and both lines. All five roles had no direct INSERT/UPDATE privilege on `orders`.
- A rollback-only checkout lifecycle test passed against the linked database: sequential retry returned the same order ID and decremented stock once; expiry cancelled the unpaid reservation and restored stock once; a second expiry changed nothing; a paid reservation was not expired and its stock was not released. All synthetic users, products, orders, and stock changes were rolled back.
- A rollback-only notification trigger test passed: repeating the `shipped` and `delivered` updates produced exactly two in-app notifications total, with no supplier/sourcing/margin text in customer messages. All fixture rows were rolled back.
- Existing SQL policies and live grants were inspected separately. Payment tables and order history have no browser read/write grants.
- Live data counts were zero for orders, payment intents, payment events, ledger entries, local order requests, and notification outbox at the time of review.
- GitHub Actions run #340 passed: ESLint, automated regression tests, delivery core tests, and Next.js production build. Vercel reported the PR Preview as Ready; hosted auth/customer-flow acceptance has not yet been performed.
- The migration has NOT been applied to production. The PR remains draft pending review of the full migration chain, hosted auth/customer-flow acceptance, production backup/recovery, and release sign-off.

## Remaining disposable-project integration tests (partially complete)

Do not use production data for these tests. Apply the complete migration chain to a disposable Supabase/Postgres project, create isolated test identities (customer A/B, supplier A/B, admin), approved suppliers, and active products. Then verify:

1. Customer A cannot read customer B's order or notification; customer B cannot read A's.
2. Supplier A can see only A's paid order lines and cannot read customer address, phone, totals, supplier B lines, or notification outbox.
3. Admin can review all test orders; browser roles cannot insert/update orders, items, history, payment records, or outbox.
4. [x] Two separate database sessions concurrently request the last stock unit with different request keys: exactly one order succeeds and stock remains zero, never negative (verified in PostgreSQL 17 CI runs #354, #355, and #358).
5. [x] Two separate sessions concurrently submit the same customer and request key: both return the same order ID and stock is decremented once (verified in PostgreSQL 17 CI runs #354, #355, and #358).
6. Sequential retry with the same request key returns the same order ID without a second stock decrement.
7. Expiring an unpaid reservation restores stock exactly once; paid orders are never expired or released.
8. Replaying shipped/delivered transitions does not duplicate customer notifications.
9. Customer-facing output contains no supplier identity, supplier pricing, margin, sourcing URLs, or internal notes.

## Execution recipe for the concurrency cases

Run the same SQL call in two independent `psql` sessions, using the same customer UUID, request key, and valid item JSON for case 5. Start both sessions at nearly the same time. Compare returned UUIDs and inspect the resulting order count and product stock in a third session. Repeat with different request keys and stock set to one for case 4.

The two concurrency cases above have now passed in disposable PostgreSQL 17 CI. The remaining identity/role matrix, complete migration-chain run in a disposable Supabase project, and hosted signup/login/password-recovery/logout and authenticated UI acceptance still need to be performed. Vercel Preview is currently blocked by the reported Free-plan daily deployment cap.


## CI disposable PostgreSQL harness (executed successfully)

A GitHub Actions service-container job now creates an isolated PostgreSQL 17 database and extracts the exact production atomic checkout function body from migration `20261231210000_wisal_atomic_order_creation_and_stock_reservation.sql`, then applies the exact PR wrapper migration `20261231235900_wisal_concurrent_checkout_idempotency.sql`.

The harness runs two independent `psql` processes concurrently for:
- same customer + same request key: both calls must return the same order UUID, exactly one order must exist, and stock must decrease once;
- same customer + different request keys with one unit in stock: exactly one call must succeed, exactly one order must exist, and stock must finish at zero.

A separate CI smoke test runs `pg_dump` (custom format) and `pg_restore` into a second disposable database, then compares order count, stock total, and RPC execute grants. This validates PostgreSQL logical dump/restore mechanics in CI only; it is NOT evidence of a production Supabase backup or production recovery rehearsal.

GitHub Actions runs #354 and #355 both completed successfully on validation commit `3c7033cc8f34cf92ba3447c514989a6e3981c7f9dfd0b7e9974e62f3cefa59d0`. In both runs, ESLint, automated regression tests, delivery core tests, and the Next.js production build passed. The disposable PostgreSQL multi-session job also passed both concurrency cases, and the `pg_dump`/`pg_restore` smoke test restored the database with matching order count, stock total, and RPC grants. The same-key case returned the same order UUID twice, created one order, and reduced stock from 5 to 4. The different-key last-unit race allowed exactly one order and left stock at 0.

These tests validate the checkout function and wrapper against the CI fixture in PostgreSQL 17. They do not constitute an end-to-end run of the complete Supabase migration chain, a hosted customer/authentication flow, or a backup/recovery rehearsal against the production Supabase project. The migration remains unapplied to production pending review and explicit authorization.


## Remaining acceptance boundaries

- [x] Disposable PostgreSQL 17 multi-session test for same-key idempotency.
- [x] Disposable PostgreSQL 17 race test for the last stock unit.
- [x] Disposable PostgreSQL logical dump/restore smoke test.
- [ ] Full migration-chain validation in a disposable Supabase project.
- [ ] Hosted signup, email confirmation, login, password recovery, logout, and role-isolation acceptance.
- [ ] Production backup and reviewed recovery rehearsal.
- [ ] Apply the new wrapper migration to production only after separate review and explicit approval.
