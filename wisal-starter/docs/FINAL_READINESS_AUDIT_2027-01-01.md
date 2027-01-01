# WISAL readiness audit — 2027-01-01 (current main, post-PR #157)

## Scope and release boundary

This is an evidence-based engineering and operational readiness snapshot, not legal, payment-provider, or production-launch approval. Repository integration is active. The main GitHub CI run for merge commit `eafa74d907bfcf24e18bef5cfd2cb1c985655bdc1337ddc0a6569b07ea8cc0ca` (PR #157) passed both build and disposable PostgreSQL integration jobs. This does not prove that Vercel deployed the commit or that hosted acceptance passed.

No real customer checkout, payment collection, refund execution, supplier payout, courier dispatch, or live order intake is approved. Keep these capabilities disabled until legal, commercial, hosted acceptance, and explicit launch gates are satisfied.

## GitHub and CI evidence

- PRs #138–#143, #146, #147, #149, #150, #153, #155, #156, and #157 are merged.
- PR #147 adds the Tap charge-event monotonicity guard; PR #150 resolves its migration-version collision and adds a unique-version CI guard. PR #153 carries the Tap webhook readiness audit forward on current main.
- PR #146 adds disposable PostgreSQL integration coverage for double-entry journal posting, Tap capture, refund reservation/reversal, duplicate idempotency, partial/full refund state, over-refund rejection, and journal immutability.
- PR #149 adds indexes for the private fulfillment-history foreign keys. Its production migration was applied and verified; Supabase Performance Advisor returned no issues at that check.
- PR #150 fixes a duplicate Supabase migration version by moving the Tap charge monotonicity migration to `20270101050000`, updates the integration script, and adds a CI guard for unique 14-digit migration versions.
- PR #156 adds the internal operations runbook and updates Saudi commerce readiness guidance.
- PR #157 adds PostgreSQL CI coverage for immutable private order cost snapshots and restores the checkout idempotency wrapper after the cost-snapshot migration; same-key concurrent calls are verified to return one order ID and decrement stock once.
- Main push CI run #521 for merge commit `eafa74d907bfcf24e18bef5cfd2cb1c985655bdc1337ddc0a6569b07ea8cc0ca` passed both jobs: migration-version validation, ESLint, automated regression tests, delivery core tests, Next.js build, disposable PostgreSQL checkout concurrency, private cost-snapshot immutability, and backup/restore smoke tests.
- GitHub CI success is not hosted deployment success. The latest Vercel commit status still reports deployment rate limiting (retry in 24 hours); no Vercel Preview or Production deployment is verified.

## Live Supabase observations (read-only, 2027-01-01)

- Project: `morcqcrhfpwrmmrrmhoa`, PostgreSQL 17, eu-central-1.
- Live migration history ends at `20261231211034_index_fulfillment_history_foreign_keys`. Older live migration versions use timestamp/name aliases relative to repository filenames. Do not replay the repository migration directory blindly.
- The double-entry journal, Tap refund workflow, private order cost snapshots, and Tap charge monotonicity migration remain repository/CI work unless separately reconciled and deployed. Do not infer production availability from CI.
- Read-only ACL probes confirmed anon and authenticated have no SELECT/INSERT/UPDATE/DELETE privileges on `order_item_fulfillment_history`, `order_status_history`, `payment_events`, `payment_intents`, or `payment_ledger_entries`; service_role retains access to these internal tables. The five RLS-enabled/no-policy INFO findings are therefore intentional fail-closed controls, not a reason to add public policies.
- Read-only ACL probes also confirmed anon has no access to orders, order items, local order requests, or payment tables; authenticated can read only order/order-item rows subject to RLS and has no direct write privileges. `local_order_requests` has no direct anon/authenticated table privileges.
- Current Supabase Security Advisor reports one WARN: leaked-password protection disabled. This requires an owner-level Auth dashboard setting and plan eligibility check; it is not a SQL migration.
- A full ordered migration-chain rehearsal against a disposable database, including exact alias reconciliation and restore testing, remains outstanding. Current CI runs focused SQL integration fixtures and selected migrations; it does not yet prove that every repository migration can be replayed from a clean Supabase-compatible baseline.
- The Tap charge migration renamed in PR #150 has not been applied to production. Production migration history remains unchanged by PR #150.

## Remaining engineering and hosted acceptance

- Vercel account build-rate limit must clear; deploy the current main commit and verify the actual Preview/Production URL.
- Repository `.env.example` defaults all three intake switches to `false`; the actual Vercel values remain unverified. Verify `WISAL_LAUNCH_APPROVED`, `WISAL_ORDER_INTAKE_ENABLED`, and `WISAL_LOCAL_REQUEST_INTAKE_ENABLED` directly in Vercel, and confirm `SUPABASE_SERVICE_ROLE_KEY` is server-only. Source code and CI do not prove the live hosting configuration.
- Complete hosted authentication, customer/supplier/admin role isolation, and route acceptance tests against the deployed preview without enabling real transactions.
- Reconcile every repository migration with the live migration ledger and schema, then rehearse the full ordered chain on a disposable Supabase-compatible PostgreSQL baseline. Include journal balance invariants, duplicate webhook handling, partial/full refund reservations and reversals, order-cost snapshots, and backup/restore.
- Enable leaked-password protection if available on the project plan; otherwise document the limitation and approved compensating controls.
- Verify that checkout/payment/order-intake routes remain blocked until explicit launch approval; never rely on UI hiding alone.

## Remaining commercial, legal, and operational prerequisites

- Saudi legal entity, commercial registration/licensing, owner/authorized-signatory KYC, business bank account, and written authority/contract with the Saudi partner.
- Tap written merchant eligibility, merchant onboarding, server-side sandbox credentials, and sandbox-only end-to-end capture/refund verification.
- Saudi VAT/tax treatment, invoice issuance, provider fees, chargebacks, refund policy, supplier payable allocation, delivery payable allocation, and payout reconciliation reviewed by qualified Saudi legal/accounting advisers.
- Executed supplier agreements/KYC and approved partner onboarding process.
- Contract with an appropriately licensed delivery provider; validate service scope, pricing, callbacks, proof of delivery, cancellations, and settlement.
- Review customer terms, privacy notice, complaints, returns/refunds, and merchant disclosures for Saudi requirements.
- Notification outbox remains in-app only; no verified email/SMS/WhatsApp provider integration is evidenced.
- Confirm operational runbooks for incident response, backups/restore, access revocation, supplier suspension, customer complaints, refunds, and support escalation.

## Commercial rules to preserve

- No percentage commission model. Do not reintroduce the historical 3% migration or 10%/15% commission framing.
- Customer price = internal supplier supply price + approved shipping/customs/other costs + WISAL margin.
- Never expose supplier identity, source URL, supplier cost, or internal margin in customer-facing product or notification responses.
- Prepaid-only at launch; no cash on delivery; no order confirmation before verified payment.
- Customer contact is restricted to delivery progress, damage, or non-arrival handling.
- Initial delivery is through appropriately licensed delivery providers; WISAL does not operate an owned fleet at launch.

## Release acceptance checklist

- [x] PR #150 merged; main CI run #509 passed migration-version validation, lint, automated tests, delivery tests, Next.js build, disposable PostgreSQL concurrency, and backup/restore smoke tests.
- [x] PR #149 fulfillment-history indexes are present in production; Performance Advisor returned no issues at the recorded check.
- [x] Sensitive internal finance/audit tables are inaccessible to anon/authenticated roles in read-only ACL probes.
- [ ] Vercel rate limit resolved; hosted deployment verified.
- [ ] Vercel secret scope and both launch-gate values verified.
- [ ] Hosted auth and role-isolation acceptance passed.
- [ ] Full migration-chain reconciliation and disposable rehearsal, including finance/refund/cost snapshots and restore, passed.
- [ ] Leaked-password protection enabled or plan limitation and compensating controls documented.
- [ ] Saudi legal/accounting and commercial documents reviewed and evidenced.
- [ ] Licensed courier agreement and end-to-end delivery integration verified.
- [ ] Tap merchant eligibility and sandbox end-to-end tests completed.
- [ ] Notification channel beyond in-app notifications integrated and verified if required for launch.
- [ ] Real-money collection, refunds, payouts, and live order acceptance remain disabled until explicit launch approval.


## Current operator verification — 2027-01-01

- [x] PR #154 documentation changes were validated by GitHub Actions run #511: both the build job and disposable PostgreSQL concurrency/backup-restore job completed successfully on the PR source snapshot.
- [ ] PR #154 itself was not merged because GitHub reports a content conflict (`mergeable_state: dirty`) after main advanced. This audit is carried forward on a fresh branch from current main to avoid merging a conflicted branch.
- [x] Supabase project currently reports `ACTIVE_HEALTHY` on PostgreSQL 17. Current issue scan has one security warning: leaked-password protection disabled. Five RLS/no-policy INFO findings concern private finance/audit tables and are intentional fail-closed controls; do not add public policies.
- [ ] Enable leaked-password protection in Supabase Auth settings when supported by the project plan; this is a dashboard action, not a database migration.
- [ ] Resolve Vercel deployment rate limiting, deploy current main, and run hosted acceptance. The current GitHub/Supabase connection cannot inspect or change Vercel environment variables.

All transaction gates remain closed. This document update does not enable order intake, payment, refunds, payouts, or courier dispatch.


## Operator refresh — after PR #157

- [x] PR #157 merged to `main`; merge commit `eafa74d907bfcf24e18bef5cfd2cb1c985655bdc1337ddc0a6569b07ea8cc0ca`.
- [x] Main CI run #521 passed both jobs, including the disposable PostgreSQL concurrency and backup/restore job.
- [x] Checkout same-key idempotency is re-applied after the private cost-snapshot migration in the disposable integration sequence; tests assert one order, one stock decrement, and one immutable private cost snapshot.
- [ ] Full ordered migration-chain rehearsal remains outstanding. Live migration ledger read currently ends at `20261231211034_index_fulfillment_history_foreign_keys`; later repository migrations must not be assumed deployed or replayed against production.
- [ ] Vercel deployment, environment gates, server-only secrets, and hosted role-isolation remain unverified; previous Vercel rate-limit status must be checked in the Vercel dashboard.
- [ ] Leaked-password protection remains disabled in Supabase Auth (one warning). The five RLS/no-policy INFO findings on private finance/audit tables remain intentional fail-closed controls.

All launch and transaction gates remain closed. This audit update does not apply any production migration or enable order intake, payment, refunds, payouts, or courier dispatch.


## Current operator verification — after PR #159 (2027-01-01)

- [x] PR #159 merged; it corrects literal escaped newline sequences in this audit document. The change is documentation-only.
- [x] Main push CI run #53042829958 passed for merge commit `3eae866ecf870ef0c0b2e1cac92102c7292152af7ac153f1faa2d680f6d552cf`: both `build` and `concurrency-integration` completed successfully.
- [x] GitHub's Vercel commit status for the same merge commit is `success` and reports deployment completed. This verifies deployment completion only; hosted login, customer/supplier/admin role isolation, and protected-route acceptance have not yet been executed.
- [x] Supabase project remains `ACTIVE_HEALTHY` on PostgreSQL 17.12.0.002. The live migration ledger contains 39 entries and still ends at `20261231211034_index_fulfillment_history_foreign_keys`.
- [x] Repository currently contains 46 SQL migration files. The full ordered chain is not yet proven: CI's current disposable PostgreSQL fixture is a focused partial schema, not a clean Supabase-compatible pre-migration baseline. The repo also retains the documented repository-only storefront/admin read migration `20261228030000_public_storefront_and_admin_product_reads.sql`, which must be reconciled against live objects before any attempt to replay it.
- [ ] Build and review a faithful disposable baseline for the pre-existing core schema, reconcile all 46 repository files against the 39 live history entries (including historical version aliases), then run the complete ordered chain and backup/restore on an isolated disposable PostgreSQL/Supabase-compatible environment. Do not use production for this rehearsal.
- [ ] Supabase Security Advisor still reports one warning: leaked-password protection disabled. Five RLS-enabled/no-policy INFO findings remain intentional fail-closed controls on private audit/payment tables. The current scan also reports 16 unused-index INFO findings; do not drop indexes solely from this low-traffic/pre-launch scan without workload evidence.
- [ ] Vercel deployment completed, but actual hosted acceptance remains outstanding because the available GitHub/Supabase connections cannot inspect the deployed app's authenticated role flows or read Vercel environment values. Verify the three launch gates and server-only service-role secret scope in Vercel without changing them.

No production schema, environment values, launch gates, or live transaction settings were changed during this verification. Real order intake, payment collection, refunds, payouts, and courier dispatch remain disabled.


## Operator refresh — after PR #162 (2027-01-01)

- [x] PR #162 merged to `main` as `d6ca74f56cd8c3511494cae17bd9290a48ffbf4a90638913120da9c6dc0f18ef`.
- [x] PR #162 validation run #531 (`53043968344`) passed both `build` and `concurrency-integration`: unique migration versions, ESLint, automated regression tests, delivery tests, Next.js build, checkout concurrency, private cost snapshots, notification-recipient foreign-key behavior, and backup/restore smoke test.
- [x] Restored the exact recorded SQL sources for both previously missing live migration history entries. The migration directory now contains 49 SQL files; all 39 live migration entries have canonical-name source matches.
- [ ] Ten repository migrations remain absent from the live migration ledger. They are code-only and must not be assumed deployed. A full ordered migration-chain replay from a faithful Supabase-compatible baseline is still outstanding.
- [x] Read-only production inspection found the notification outbox has zero rows, its `order_id` FK exists, and its `recipient_user_id -> auth.users(id)` FK is missing. Zero orphan recipients were found. A guarded candidate migration `20270101060000_wisal_notification_recipient_foreign_key.sql` is merged to the repository and covered by disposable PostgreSQL integration tests; it has **not** been applied to production.
- [ ] Vercel continues to report the free-tier daily deployment cap for the new commit; no new deployment or hosted acceptance is verified from this run. Do not infer live deployment from GitHub CI.
- [ ] Supabase Auth leaked-password protection remains disabled (one Security Advisor WARN). Five RLS-enabled/no-policy INFO findings remain intentional service-role-only controls on private history/payment tables.
- [ ] Hosted signup/login/password recovery and customer/supplier/admin role-isolation acceptance remain outstanding. Vercel environment gate values and server-only secret scope remain unverified.

No production schema, migration ledger, environment variables, launch gates, payment settings, or transaction state were changed by PR #162. Real order intake, payment collection, refunds, supplier payouts, and courier dispatch remain disabled.


## Operator refresh — notification recipient FK applied (2027-01-01)

- [x] Applied guarded migration `wisal_notification_recipient_foreign_key` to production Supabase project `morcqcrhfpwrmmrrmhoa` after confirming there were no orphan recipient IDs.
- [x] Read-after-write verification confirms `order_notification_outbox_recipient_user_id_fkey` references `auth.users(id)` with `ON DELETE RESTRICT`; the existing order FK remains present.
- [x] Supabase migration ledger now records version `20270101022610` for `wisal_notification_recipient_foreign_key`.
- [x] Main push CI run #536 for commit `9010e19d14f61c9fa50e67b318dca3456f96af857ea69cecaf16e2310810ce82` passed both build and disposable PostgreSQL concurrency-integration jobs.
- [ ] Ten repository migrations remain absent from the live ledger and require reconciliation and a full disposable ordered-chain rehearsal; do not assume they are deployed.
- [ ] Supabase Auth leaked-password protection remains disabled (one WARN); the five RLS/no-policy INFO findings remain intentional service-role-only controls.
- [ ] Vercel deployment and hosted acceptance remain unverified because the daily deployment cap was previously reported and current environment gate values/secret scope cannot be inspected through the available connections.

This migration only strengthens referential integrity for internal notification recipients. It does not enable customer order intake, payments, refunds, supplier payouts, or courier dispatch.


## Operator refresh — checkout retry idempotency applied and verified (2027-01-01)

- [x] Reconciled the live Supabase migration ledger after PR #164: 41 applied entries are present. The repository has 49 migration files; the live ledger's migration names/timestamps include historical aliases, so filename-to-ledger matching must use reviewed SQL content and resulting objects, not filename equality alone.
- [x] Applied the reviewed same-customer/same-key checkout retry wrapper as migration `wisal_checkout_concurrency_idempotency_guard` (live ledger version `20270101022852`). The migration renames the existing atomic order implementation to a private implementation function and installs a wrapper that returns the already-created order ID after a concurrent unique-key race, while re-raising unrelated unique violations.
- [x] Read-after-write verification confirms both implementation and public wrapper exist with the expected seven-argument signature. Both remain non-executable by `anon` and `authenticated`; only `service_role` can execute either function.
- [x] Verified the unique partial index `orders_checkout_request_key_uidx` exists, protecting checkout request keys at the database level.
- [x] Main push CI run #538 for merge commit `64caae570ca4ff2b0ececef9b377b3dbfefaa2fbe07c3934f44cad7f17ad67c1` passed both `build` and `concurrency-integration`, including multi-session checkout and restore tests.
- [x] The earlier repository migration `20261231235900_wisal_concurrent_checkout_idempotency.sql` is now reconciled to the live wrapper behavior; the production migration was applied under the guarded live name above.
- [ ] Eight repository migration files remain absent from the live ledger after this reconciliation. Some are superseded/overlapping with live objects; the remaining journal/refund/cost-snapshot/monotonicity work is not production-deployed and must not be inferred from CI fixtures.
- [ ] A complete ordered migration-chain rehearsal against a faithful disposable Supabase-compatible baseline remains outstanding. No bulk replay is approved.
- [ ] Supabase Auth leaked-password protection remains disabled (one WARN); five RLS/no-policy INFO findings remain intentional service-role-only controls.
- [ ] Vercel preview for PR #164 reported Ready, but the merged main commit's production deployment and hosted auth/role acceptance remain unverified.

The checkout wrapper is an internal retry-safety improvement only. It does not enable real order intake, payment collection, refunds, supplier payouts, or courier dispatch. All release gates remain closed.


## Operator refresh — financial safety migrations applied and verified (2027-01-01)

- [x] Applied the balanced double-entry journal foundation to production under live migration `wisal_double_entry_journal_foundation` (version `20270101023108`). Accounts, journal-entry and journal-line tables, immutable posted-journal triggers, and the balanced posting RPC are present.
- [x] Applied Tap capture journal posting under `wisal_tap_capture_double_entry_posting` (version `20270101023119`). Captured funds are initially credited to a customer-funds-awaiting-allocation liability; no supplier or WISAL payout allocation is automated.
- [x] Applied the admin-controlled sandbox refund workflow under `wisal_tap_refund_workflow` (version `20270101023126`). Refund reservation, idempotency, balance caps, and provider-state confirmation are implemented.
- [x] Added and applied `wisal_refund_state_monotonicity_guard` (version `20270101023132`) to make refund request snapshots immutable and prevent completed refund statuses from moving backwards. The exact migration SQL is now versioned in the repository as `20270101023132_wisal_refund_state_monotonicity_guard.sql`.
- [x] Applied immutable private order cost snapshots under `wisal_private_order_cost_snapshots` (version `20270101023138`) and restored same-key retry idempotency around the cost-aware order creator under `wisal_restore_checkout_idempotency` (version `20270101023143`).
- [x] Applied Tap charge event monotonicity under `wisal_tap_charge_monotonicity` (version `20270101023150`). The prior event processor is retained as a private implementation with no direct execution rights.
- [x] Read-after-write verification: all new internal financial tables have RLS enabled; journal, refund, and cost-snapshot RPCs are not executable by `anon` or `authenticated`; the intended service-role entry points are executable only by `service_role`. No payment, refund, or journal rows existed at verification time.
- [x] The live migration ledger now contains 48 entries. The repository contains 50 migration files (including the exact versioned refund-state guard merged in PR #166). The apparent filename mismatch is not 8 missing migrations: several older migrations are recorded under timestamp-suffixed historical aliases, the old `20261231120000_payment_ledger_sandbox_foundation.sql` is a duplicate of the later private payment foundation, and the public storefront/admin read migration's resulting view/RPC exist but must not be replayed because later privacy migrations narrowed direct table access.
- [ ] A complete clean-room migration-chain rehearsal is still outstanding. The repository currently has no complete baseline schema migration, so a blank-database replay is not yet a valid acceptance test. Build a faithful disposable baseline/fixture before claiming chain replay.
- [ ] Supabase Auth leaked-password protection remains disabled. Supabase documents that this feature requires Pro plan or above; no plan upgrade or billing change was made.
- [ ] Hosted production acceptance (customer, supplier, admin login and role separation) remains unverified. The repository contains Next.js Tap checkout and webhook routes, but they are sandbox-only and fail closed unless `WISAL_CHECKOUT_MODE=sandbox`, `TAP_ENV=sandbox`, and valid test credentials are configured. Vercel environment values were not inspectable in this session; do not assume sandbox endpoints are enabled or disabled in the hosted project. No live-mode Tap route is implemented.

The newly applied financial structures are internal, sandbox-only foundations. They do not activate checkout, real payment collection, refunds, supplier settlements, payouts, or courier dispatch. All real transaction and launch gates remain closed.


## Operator refresh — main verification after financial hardening (2027-01-01)

- [x] PR #166 merged to `main` as `8725e933a5d2ab09c35af795c2134da84a1715123ad9c4b54bf84a6b8a3de034`.
- [x] PR #166 validation run #543 passed both jobs: lint, automated tests, delivery tests, Next.js production build, and disposable PostgreSQL concurrency/backup-restore/financial refund integration.
- [x] Main push CI run #544 for the merge commit completed successfully in both `build` and `concurrency-integration`.
- [x] Vercel reported the PR #166 preview deployment as Ready. This is a preview result only; production deployment and hosted authentication acceptance remain unverified.
- [x] Supabase migration ledger remains at 48 applied entries after the versioned migration was merged; no further database migration was run by PR #166 because the matching guard had already been applied and verified in production.
- [ ] Vercel environment variables cannot be inspected through the available connection. The repository's `.env.example` keeps launch flags false and Tap secrets blank; confirm actual hosted values through the Vercel owner console without exposing secrets.


## Operator refresh — unpaid reservation cron and zero-transaction check (2027-01-01)

- [x] Verified pg_cron job `wisal-expire-unpaid-reservations` is active on `*/5 * * * *`, executing `public.wisal_expire_unpaid_orders(100)`.
- [x] The five latest recorded cron executions all succeeded.
- [x] Rechecked production row counts: orders 0, order_items 0, local_order_requests 0, payment_intents 0, payment_events 0, payment_refunds 0, payment_ledger_entries 0, journal_entries 0, journal_lines 0.
- [x] The expiry job is cleanup of unpaid reservations only; it does not accept orders, initiate payments, issue refunds, or dispatch delivery.


## Operator refresh — supplier product privacy hardening and deployment gate (2027-01-01)

- [x] PR #168 merged to `main` as `8675b1e50664f1fe2d26de6f3618c620a4e4db5eabf48a36f3f3bcdb2231de05`.
- [x] PR #168 validation run #553 passed both jobs: ESLint, automated regression tests, delivery tests, Next.js build, and disposable PostgreSQL integration including raw-product-column privilege revocation.
- [x] Main push CI run #554 passed both `build` and `concurrency-integration`.
- [x] SupplierDashboard now requests its product list through an authenticated server API that verifies the bearer session and exact supplier ownership; the browser no longer queries raw product rows directly.
- [x] Added migration `20270101090000_restrict_authenticated_raw_product_columns.sql` to revoke authenticated direct reads of supplier_id, raw name/description/price/image_url while preserving the customer-safe storefront fields.
- [ ] **Production migration deliberately not applied yet.** Vercel reported `api-deployments-free-per-day` for PR #168; its preview did not deploy. Applying the column revocation before the new SupplierDashboard is deployed would break the currently hosted dashboard, which still uses the older direct read.
- [x] Read-only production check: active, priced products = 0 at this verification time. Authenticated raw product column grants still exist until the migration is applied; no active customer product rows are currently exposed by the active-product RLS condition.
- [ ] After Vercel's deployment cap clears, deploy main, verify supplier-owned product listing and customer storefront on the hosted deployment, then apply the column-revocation migration and read-after-write verify both safe view access and denied raw-column access.
- [ ] Repository migration inventory is now 51 files; live Supabase migration ledger remains 48 entries until the gated product-privacy migration is safely applied. Do not bulk replay migrations.


## Operator refresh — PR #172 and security re-check (2027-01-01)

- [x] PR #172 merged to `main` as `08444499f049aa08b762c17df8d85c109d3d462b45d6d0e92e58758a7bb2e669`. It adds the post-PR #171 readiness evidence addendum.
- [x] Main CI run #560 was inspected at job level: both `build` and `concurrency-integration` completed successfully. The build job passed migration-version validation, ESLint, regression tests, delivery tests, and Next.js build; the integration job passed disposable PostgreSQL multi-session checkout and backup/restore tests.
- [x] Reviewed the historical body-limit branches. They are substantially behind current main and must not be merged wholesale. The supplier product update body-limit implementation and its source-contract tests are already present on current main: 16 KiB streamed limit, strict UTF-8 decoding, cancellation on overflow, and 413 response.
- [x] Current production read-only ACL re-check: authenticated still has SELECT on raw `products.supplier_id`, `products.name`, and `products.price`; authenticated can SELECT the safe storefront customer-price column; anon can SELECT `wisal_storefront_products`; anon cannot SELECT `orders`; authenticated cannot SELECT `payment_intents`.
- [ ] Apply the raw product-column revocation only after the deployed supplier dashboard is verified on a hosted Preview/Production environment. The production grants remain intentionally unchanged to avoid breaking an older hosted client.
- [ ] Vercel status for PR #172 again reports `api-deployments-free-per-day`; the latest merged main deployment and hosted authentication/role acceptance are not verified. Do not infer deployment from merge or GitHub CI.
- [ ] Full ordered migration-chain rehearsal on a faithful disposable Supabase-compatible baseline remains outstanding.
- [ ] Supabase Auth leaked-password protection remains disabled (one security warning); do not purchase/upgrade the plan without owner approval.

All launch and transaction gates remain closed. No production migration, Vercel setting, secret, payment mode, order intake, refund, payout, or dispatch setting was changed during this refresh.


## Operator refresh — Tap charge webhook gate and renewed deployment signal (2027-01-01)

- [x] PR #174 merged to `main` as `ce7a9b128b55ad58617b9821560b0112a08f519febc385ed53ef149a2a5e2dc8`.
- [x] The Tap charge webhook now returns HTTP 503 before reading or processing the request unless `WISAL_CHECKOUT_MODE=sandbox`. This aligns the charge webhook with the explicit WISAL checkout gate already required by checkout and refund flows.
- [x] Added a regression assertion requiring the explicit sandbox gate in the charge webhook security contract test.
- [x] PR validation run #565 passed both jobs: lint, automated regression tests, delivery tests, Next.js build, and disposable PostgreSQL concurrency/restore integration.
- [x] Main push CI run #566 passed both `build` and `concurrency-integration` after the merge.
- [x] GitHub combined commit status for the PR #174 merge commit now reports the Vercel check as `success` and links to deployment `8fcT2Koj3kgPkw73gemFZjrAiVda`. This is a positive deployment signal, but the public site and hosted customer/supplier/admin acceptance flows were not independently verified from this session; do not treat the status alone as proof that every live route and auth callback works.
- [ ] Verify the deployed domain and hosted customer, supplier, and admin login/role separation, including supplier product listing, before applying the production raw-product-column revocation migration.
- [ ] The full ordered migration-chain rehearsal on a faithful disposable Supabase-compatible baseline remains outstanding; the existing CI integration harness applies a focused fixture and selected migrations, not the entire historical migration chain from a blank database.
- [ ] Supabase Auth leaked-password protection remains disabled; no plan upgrade or billing change was made.
- [ ] Delivery quotes, Saudi VAT/tax/invoice configuration, provider settlement/reconciliation, supplier/WISAL/delivery allocation, chargebacks, and commercial/legal partner onboarding remain incomplete or unverified. All real order, payment, refund, payout, and dispatch gates remain closed.

No production database migration, Vercel environment setting, secret, live payment mode, order-intake flag, refund, payout, or courier dispatch setting was changed by PR #174.


## Operator refresh — live Supabase and deployment re-check after PR #175 (2027-01-01)

- [x] PR #175 documentation refresh merged to `main` as `b1eede5b8948c4d8482e9c552576a1bb975d33ef8f8fd5a9268b4dfafb569661`; PR CI #567 passed both build and disposable PostgreSQL concurrency/restore jobs.
- [x] Supabase project read-only status: `ACTIVE_HEALTHY`, PostgreSQL 17.12.0.002, region `eu-central-1`.
- [x] Supabase issue checks completed for security/performance/health. No critical findings. One warning remains: `auth_leaked_password_protection` (leaked password protection disabled). Supabase documentation states this feature is available on Pro and above; no upgrade or billing change was made.
- [x] Live Supabase migration ledger currently reports 49 applied entries. Repository currently contains 52 migration files. Historical migration filenames/names have been renamed/re-versioned over time, so a simple filename/version set difference is not proof that all unmatched files are pending or that the schema is missing. Do not bulk replay migrations or infer a clean baseline from counts alone.
- [x] The raw product-column revocation migration `20270101090000_restrict_authenticated_raw_product_columns.sql` remains deliberately deployment-gated. Prior live ACL checks show authenticated raw product column SELECT grants still present; retain them until the deployed supplier dashboard is confirmed using the owner-scoped server API, then apply this one migration and verify both raw denial and safe storefront access.
- [x] Supabase has only its default `main` branch; no disposable development branch exists. A new branch quote is USD 0.01344/hour. No branch was created because this creates recurring usage cost and no cost approval was provided. A full clean migration rehearsal therefore remains outstanding.
- [x] Main push CI run #568 has started after PR #175 merge; at the time of this audit its jobs were still running.
- [ ] Vercel combined status for the PR #175 merge commit reports `failure` with the upgrade/rate-limit destination. This supersedes the earlier successful status on PR #174's merge commit; do not claim the latest main commit is deployed. No Vercel plan upgrade was made.
- [ ] Hosted end-to-end customer, supplier, and admin authentication/role-isolation acceptance remains unverified. Public domain fetch was not accessible in this review session.

No production DDL, data, RLS grants, Auth settings, environment flags, secrets, payment mode, order intake, refund, payout, or delivery dispatch settings were changed during this read-only re-check.

## Operator refresh — clean full migration replay and Supabase access review (2027-01-01)

- [x] PR #177 merged to `main` as `50b6ec9d4cfd703638405b814162cb3c3b59fcbe330923b114cad0117d664f0c`.
- [x] Added the missing WISAL core schema baseline at `20261227000000_wisal_core_schema_baseline.sql`, including the original core tables, customer-safe storefront view, auth signup profile trigger, and admin product RPC prerequisites. The baseline is idempotent against the observed live schema and only creates legacy commission compatibility on a genuinely empty schema; the subsequent historical removal migration removes it. This does not restore a commission pricing model.
- [x] Added the missing `order_items.supplier_id` relationship to the reconstructed baseline after the first clean replay exposed the missing column.
- [x] PR #177 validation run #576 passed all three jobs: build (migration version validation, ESLint, regression tests, delivery tests, Next.js build), disposable PostgreSQL concurrency/restore integration, and full local Supabase migration replay.
- [x] The full replay applied every repository migration in order from a newly initialized local Supabase stack, through `20270101100000_index_order_cost_snapshot_foreign_keys.sql`; local services were stopped afterward. This validates the repository's blank-install migration chain, not production migration-ledger parity.
- [x] Production Supabase read-only review: the project is ACTIVE_HEALTHY on PostgreSQL 17.12.0.002. All ten tables flagged as RLS-enabled-without-policy are inaccessible to both `anon` and `authenticated` for SELECT/INSERT/UPDATE/DELETE; `service_role` retains backend access. The linter result is informational for these private service-only tables, not evidence of public exposure.
- [x] Production migration ledger still contains 49 applied entries. Historical repository migration names/versions have drifted; do not bulk apply the clean-install baseline or attempt to reconcile the ledger by count alone.
- [ ] Supabase Auth leaked-password protection remains disabled. Supabase advisor still reports this as a warning; enabling it requires an eligible plan (the existing audit identified Pro or above). No upgrade or billing change was made.
- [ ] Raw authenticated product-column revocation remains gated on hosted SupplierDashboard acceptance; do not apply it until the currently deployed supplier UI is confirmed to use the owner-scoped server API.
- [x] GitHub combined status for PR #177 merge commit reports Vercel `success` and links to deployment `4Dv62AwWSzZ47DHNBTz119hAYwv8`. This confirms a successful Vercel check/deployment signal for that commit.
- [ ] Public domain fetch was not accessible through the review session; hosted customer/supplier/admin route, callback, and role-isolation acceptance remain unverified. A successful Vercel check and clean local migration replay do not prove every hosted flow.
- [ ] Delivery provider onboarding/quotes, VAT/e-invoice configuration, provider settlement/reconciliation, supplier/WISAL/delivery allocations, chargebacks, and commercial/legal partner onboarding remain incomplete or unverified.

No production DDL, production migration ledger, Auth settings, Vercel environment variables, secrets, billing, live payment mode, order intake, refunds, payouts, or courier dispatch settings were changed during this refresh.

## Operator refresh — streamed request-body hardening (2027-01-01)

- [x] PR #178 merged to `main` as `8aa658e7ae3721c59ec4de23e1ffde57b940ed9873794e0991c8a5123172f2a1`; it records PR #177's successful full clean migration replay and production read-only access review.
- [x] PR #179 merged to `main` as `7f1007e058e03d92547b2b14f42315edbe32a79f03bd861071d4f7174939c45d`.
- [x] Supplier multipart image uploads now enforce a 5 MiB + 64 KiB total request ceiling while streaming, cancel over-limit streams before FormData parsing, and retain MIME/signature, file-size, authenticated supplier approval, and product ownership checks.
- [x] Tap sandbox checkout now enforces its 8 KiB ceiling while streaming, cancels over-limit streams, and rejects malformed UTF-8 before JSON parsing. The sandbox-only mode gate remains first; live checkout is not enabled.
- [x] PR #179 CI run #580 passed all three jobs: ESLint, automated regression tests (including the new body-limit contracts), delivery tests, Next.js build, disposable PostgreSQL concurrency/restore integration, and full clean local Supabase migration replay.
- [ ] Vercel check for PR #179 reports `api-deployments-free-per-day` / upgrade-rate-limit failure. The code is merged but this change is not confirmed deployed. Do not purchase a plan upgrade without owner approval.
- [ ] Hosted supplier image upload and sandbox checkout acceptance remain unverified until a Vercel deployment becomes available.

No production database, Auth settings, secrets, billing, live payment mode, order intake, refunds, payouts, or courier dispatch settings were changed during this refresh.


## Operator refresh — main CI run #585 and open-branch disposition (2027-01-01)

- [x] Current main commit at this review: `a9474a002b38d35dca71b3f88a76d604b5325ef702d066e00ae697a831c7fc1c`.
- [x] Main push CI run #585 (`53087075017`) completed successfully: build job, disposable PostgreSQL concurrency/restore integration, and full clean local Supabase migration replay all passed.
- [x] Linked production Supabase project remains `ACTIVE_HEALTHY` on PostgreSQL 17.12.0.002. Security Advisor continues to report one warning: leaked-password protection disabled.
- [x] Reviewed open checkout safety PR #23. Its fail-closed principle remains required because checkout lacks verified server-side delivery and tax totals. The PR targets obsolete branch `feature/wisal-customer-checkout-ui-v1`, not current `main`; it was deliberately not merged or retargeted blindly. Reconcile its two-file change against current main checkout routes, then implement and validate the guard on the current code lineage.
- [x] Reviewed open architecture PR #22: documentation-only, but includes pharmacy as a future vertical. Pharmacy remains outside current launch scope and must not be presented as an enabled service.
- [ ] Reconcile remaining open PRs #3, #7, #15, #16, #20, #21, #23, #30, #45, #46, #52 against current main. Several are stacked on obsolete feature branches; do not merge wholesale or duplicate integrated code.
- [ ] Customer/supplier/admin hosted acceptance, Vercel environment gate values and server-only secret scope remain unverified.
- [ ] Full customer A/B, supplier A/B, admin isolation acceptance remains outstanding.
- [ ] Supabase Auth leaked-password protection remains disabled; enable only if plan eligibility and owner-approved billing allow it.
- [ ] No evidence yet that current production homepage matches the latest approved reference or that latest code is deployed to the production domain.
- [ ] Keep order intake, payment collection, refunds, supplier payouts, and courier dispatch disabled. No real-money or live-order action was taken in this review.

This refresh records CI and repository evidence only. It does not change production schema, secrets, environment gates, Auth settings, billing, or transaction state.


## Operator refresh — main CI run #586 and deployment gate (2027-01-01)

- [x] Documentation commit `d3cf00d5a5bd7fc165be2eafac516ef3cd18562402dc36de323b868fce7f82f5` is the latest verified main commit at this check.
- [x] Main push CI run #586 (`53088479285`) completed successfully in all three jobs: migration-version validation, ESLint, automated regression tests, delivery tests, Next.js production build, disposable PostgreSQL multi-session checkout/restore integration, and full clean local Supabase migration replay.
- [ ] GitHub combined status for the latest main commit still reports Vercel failure with the build-rate-limit destination. Do not claim the latest main commit is deployed; do not upgrade billing without owner approval.
- [x] Rechecked PR #23: its hard-disabled server checkout guard is a sound safety requirement, but its base is obsolete (`feature/wisal-customer-checkout-ui-v1`). Its two changed paths are not yet proven to be the active current-main checkout implementation. Do not retarget or merge blindly; first locate current checkout/payment routes and port the fail-closed guard with regression tests if any current route can create/charge an order.
- [ ] PR #45 remains unmergeable and draft; its previous preview was explicitly rejected by the owner as not matching the reference. Do not merge or promote it. The open design PRs #45/#46/#52 need reconciliation with the latest owner-approved service lineup and reference before visual acceptance.
- [ ] Latest main hosted acceptance, Vercel launch-gate values, server-only service-role secret scope, and customer/supplier/admin role isolation remain unverified.

All production transaction gates remain closed. No production schema, Auth setting, Vercel environment value, secret, billing, payment mode, order intake, refund, payout, or courier-dispatch setting was changed by this refresh.


## Security recheck — Tap hard gate, CI #589, and live Supabase RLS (2027-01-01)

- [x] Commit `2aab5af6eec93eec8c0b9dfae89cb62f2d77a50de939fb90f5eea681489bd98e` passed GitHub Actions run #589 (`53089118492`) in all three jobs: build/ESLint/regression/delivery tests, disposable PostgreSQL concurrency integration, and clean full migration replay.
- [x] Tap checkout route now hard-returns HTTP 503 before reading Tap configuration or contacting the provider. Its server-side readiness predicate is deliberately hardcoded false until verified delivery and tax pricing is implemented; an automated regression test asserts the guard precedes provider configuration.
- [x] Live Supabase RLS inspection: all 19 public base tables returned by the catalog query have RLS enabled. Sensitive payment/journal/audit tables have no direct row policies (fail-closed); the public storefront view has SELECT grants only to anon/authenticated; direct authenticated grants on base tables are limited to the inspected SELECT/INSERT privileges. No broad anon table grants were observed in the inspected role grants.
- [x] Inspected public SECURITY DEFINER functions have an empty/locked-down search_path setting. The inspected privileged payment/admin routines do not grant EXECUTE to anon or authenticated; only the intended helper functions `wisal_is_admin` and `wisal_is_supplier_for` are executable by authenticated users.
- [ ] This catalog inspection is not a full adversarial authorization test. Customer/supplier/admin isolation still needs authenticated end-to-end tests against a deployed preview, especially column-level exposure and the supplier UPDATE path.
- [ ] Supabase Auth leaked-password protection remains disabled (one warning). No plan upgrade or Auth configuration change was made.
- [ ] Vercel deployment remains blocked by the account's build-rate-limit check. CI success does not establish deployment or live-site acceptance.

No production database, Auth, Vercel environment, credentials, billing, order, payment, refund, payout, or courier settings were changed during this security inspection. Keep all real transaction gates closed.


## Latest main acceptance refresh — CI #590 (2027-01-01)

- [x] Documentation refresh commit `e49183ee904025d1233c4e5dafc742751d676e0d195296d7c1c66dda8479bf8b` passed GitHub Actions run #590 (`53090054383`) in all three jobs: ESLint/regression/delivery tests/Next.js build; disposable PostgreSQL concurrency and backup/restore; full clean local Supabase migration replay.
- [x] Rechecked current main homepage source: service cards are already limited to restaurants/meals, electronic marketplace, and grocery/daily essentials in that order. Cafes are absent from the homepage service list.
- [x] Rechecked open PR #52: it is draft, not mergeable, and would restore a four-card list including grocery, cafes, and marketplace in an order that conflicts with the latest main homepage. Do not merge it. PR #45/#46/#52 remain subject to owner visual approval and current service-scope reconciliation.
- [x] Rechecked customer-facing intake: `/api/orders` requires both `WISAL_LAUNCH_APPROVED=true` and `WISAL_ORDER_INTAKE_ENABLED=true`; local request intake separately requires `WISAL_LAUNCH_APPROVED=true` and `WISAL_LOCAL_REQUEST_INTAKE_ENABLED=true`. Repository example keeps all flags false. Actual Vercel values remain unverified.
- [ ] Current main homepage is browse-only; cart/order creation is a separate authenticated `/orders` flow and remains gated. Do not represent this as live purchasing.
- [ ] Production revocation of authenticated raw product-column grants remains deployment-gated until the updated supplier dashboard is verified on a hosted deployment. Do not apply the migration before that hosted acceptance.
- [ ] Current Vercel combined status remains failure with the build-rate-limit destination. No deployment of the latest commit is verified.

No production database, Auth, Vercel environment, credentials, billing, or transaction switches were changed in this refresh.


## Operator refresh — PR #181 merged and post-merge verification (2027-01-01)

- [x] PR #181 (exact minor-unit arithmetic for admin product pricing) merged to main as commit `0b1f5f4243825bfb4753d371c0603d552f128f7259f798a23cfa54c11e867b19`.
- [x] Main push CI run #595 (`53093370009`) passed all three jobs: build/lint/regression/delivery tests/Next.js build; disposable PostgreSQL multi-session checkout and restore tests; and clean local Supabase migration replay.
- [x] Pricing uses integer minor units and rejects non-zero precision beyond two decimal places; canonical two-decimal strings are persisted. This is an admin catalog pricing fix, not a checkout or payment activation.
- [x] Live Supabase project rechecked as `ACTIVE_HEALTHY` on PostgreSQL 17.12.0.002. Read-only counts remain zero for orders, order items, local order requests, payment intents, payment events, payment refunds, and payment ledger entries.
- [x] Current Security Advisor reports ten RLS-enabled/no-policy INFO findings on internal history/payment/journal/cost-snapshot tables. These are deliberately fail-closed service-role-only tables; do not add browser policies to silence the notices.
- [ ] Security Advisor still reports one WARN: leaked-password protection disabled. This is an Auth dashboard/plan-eligibility setting and remains unresolved; no plan upgrade or billing change was made.
- [ ] Vercel combined status for the new main commit remains failure and points to the Free-plan build/deployment rate-limit page. GitHub CI success does not establish a fresh Vercel deployment or hosted acceptance.
- [ ] The supplier raw-column revocation remains deployment-gated: verify the updated supplier dashboard on a hosted deployment before applying the production column-privilege migration.
- [ ] Hosted signup, email confirmation, login, recovery, logout, customer/supplier/admin role-isolation, Vercel launch-flag values, and server-only service-role secret scope remain unverified.
- [ ] Delivery/tax total calculation, licensed courier integration, Saudi legal/banking/provider onboarding, customer disclosures, support and operational acceptance remain prerequisites to real launch.

No production schema, Auth settings, Vercel environment variables, billing, secrets, launch flags, or transaction settings were changed in this refresh. Real order intake, payment collection, refunds, supplier payouts, and courier dispatch remain disabled.


## Current live acceptance refresh — main CI #597 (2027-01-01)

This addendum supersedes older snapshots above where the live facts have since changed.

### GitHub and build evidence

- [x] Current main commit: `9398df93952125ee28007d76ffc887d0ac4fc35b074fbb4075a8b1635eb09d76` (PR #182 merge).
- [x] Main push CI run #597 (`53094286994`) completed successfully in all three jobs: build (migration version validation, ESLint, automated regression tests, delivery core tests, Next.js production build), disposable PostgreSQL multi-session checkout/restore integration, and full clean local Supabase migration replay.
- [ ] This does not prove Vercel deployment or hosted route/auth acceptance. Do not claim the production domain is running this SHA until a successful Vercel deployment and live verification are available.

### Production Supabase — read-only verification

- [x] Project `morcqcrhfpwrmmrrmhoa` is `ACTIVE_HEALTHY`, PostgreSQL 17.12.0.002, eu-central-1.
- [x] Live migration ledger ends at `20270101033243_index_order_cost_snapshot_foreign_keys`. Repository migration filenames and production history use reconciled aliases; do not bulk-apply the apparent filename/version differences.
- [x] `orders` and `order_items` counts are both zero. Payment and finance foundations are present; no production payment or order transaction was executed.
- [x] Current RLS policies permit authenticated customers to read only their own orders/order lines, admins to read them, and suppliers to read their own order-item lines through the supplier predicate. These are SELECT policies; no customer/supplier write lifecycle is thereby authorized.
- [x] Payment/refund/journal/cost/history tables remain RLS-enabled and without browser policies. The ten RLS-enabled/no-policy INFO notices are expected for service-role-only records. Do not add browser policies merely to silence lint.
- [x] Inspected SECURITY DEFINER functions have an empty search_path and no EXECUTE privilege for anon/authenticated.
- [x] Authenticated still has direct raw product-column SELECT grants and INSERT column grants. Migration `20270101090000_restrict_authenticated_raw_product_columns.sql` remains intentionally unapplied until the current supplier dashboard is verified on a hosted deployment. Supplier product API now verifies the bearer token and supplier ownership, then uses the server-only service-role client; the customer storefront reads the safe security-invoker view.
- [ ] One Supabase security warning remains: leaked-password protection disabled. No Auth setting or plan/billing change was made.

### Checkout, payment and commercial gates

- [x] Tap checkout endpoint is hard-disabled by a code-level readiness predicate returning false before provider configuration or network calls. Environment flags alone cannot enable incomplete checkout.
- [ ] Delivery quote integration and Saudi tax calculation/invoice treatment are not complete; checkout must remain blocked until the full server-calculated total is verified.
- [ ] No Tap sandbox merchant credentials or merchant ID are configured/provided; no end-to-end Tap sandbox capture/refund has been accepted.
- [ ] Supplier payable, WISAL margin, delivery, tax, provider-fee journal allocations, settlement reconciliation, chargebacks, and payout reporting remain incomplete pending approved commercial/accounting rules.
- [ ] Saudi entity/authority, business bank account, Tap merchant/Marketplace eligibility, supplier KYC/destination IDs, licensed delivery contracts, customer/supplier terms, tax/invoice review, and support/complaints operations remain outstanding or unverified.
- [ ] Vercel preview/production SHA, actual environment flags, server-only secret scope, and hosted customer/supplier/admin login and role-isolation tests remain unverified. The Free deployment rate-limit has previously blocked new deploys; do not purchase an upgrade without owner approval.

### Non-negotiable safety boundary

No production schema, Auth settings, Vercel environment variables, secrets, billing, launch flags, live payment mode, order intake, refunds, payouts, or courier dispatch settings were changed in this refresh. Real order intake, collection, refunds, supplier payouts, and dispatch remain disabled. The current customer service order remains restaurants/meals, electronic marketplace, grocery/daily essentials; cafes and pharmacies are excluded from the current UI.


## Operator refresh — after PR #189 (2027-01-01 09:04 +03:00)

This addendum supersedes earlier deployment and migration snapshots above where newer evidence is available.

### Repository and CI
- [x] PR #189 merged to main as `98b9b98dd0479655e54443a417d6cd87f020fe4267bfb20df602760601d1164a`.
- [x] Main push workflow run #621 (`53097829258`) completed successfully.
- [x] The rate-limit migration filename now matches the production ledger version `20270101054512`; the SQL was unchanged and the production quota table/function were already applied.
- [x] Current repository tests confirm supplier product reads are intended to use the authenticated server API, scoped by supplier ownership, and the dashboard no longer directly queries the raw products table.

### Deployment evidence — conflicting signals; hosted acceptance still blocked
- [x] GitHub combined commit status for the PR #189 merge commit reports Vercel `success` and links to deployment `EqMzYo1s9bCdmDw6s6ACeM2YosPu`.
- [ ] The Vercel bot also posted a deployment failure on PR #189: Free-plan daily deployment cap (`api-deployments-free-per-day`, retry in 24 hours). These signals conflict; do not treat hosted deployment or SupplierDashboard acceptance as verified until the deployment is opened and the live routes are tested.
- [ ] Actual hosted signup/login and supplier dashboard acceptance remain outstanding. Do not apply the raw product-column privilege revocation to production until this acceptance passes.

### Production Supabase security
- [x] Current live migration ledger includes `20270101054512_local_request_rate_limit`.
- [x] Current Security Advisor scan still reports one warning: leaked-password protection disabled.
- [ ] Enable leaked-password protection only after checking project-plan eligibility; no plan upgrade or billing change is authorized or made.
- [ ] Production authenticated SELECT grants on raw product columns (`supplier_id`, `name`, `description`, `price`, `image_url`) remain pending the hosted supplier-dashboard acceptance gate. The corresponding migration exists on main but is not applied.
- [x] Checkout remains code-level hard-disabled; no order, payment, refund, payout, or courier dispatch was initiated.

### Release boundary
No production schema, Auth settings, Vercel environment variables, secrets, billing, launch flags, or transaction settings were changed in this refresh. Real order intake, collection, refunds, supplier payouts, and dispatch remain disabled.


## Operator refresh — after PR #191 (2027-01-01)

- [x] PR #191 merged to `main`; merge commit `b2349db4f43f580386a2d00ee6a551088302665657ef52a85531cc53a4a2ffd6`.
- [x] PR #191 CI passed all three jobs on the reviewed source commit: build, concurrency integration, and migration replay.
- [ ] Main push workflow for merge commit `b2349db4f43f580386a2d00ee6a551088302665657ef52a85531cc53a4a2ffd6` was queued at the time of this refresh; record its final result only after completion.
- [x] The pending migration `20270101090000_restrict_authenticated_raw_product_columns.sql` now revokes both raw product SELECT columns and direct authenticated INSERT columns. This is repository code only; it has NOT been applied to production.
- [ ] Hosted SupplierDashboard acceptance is still blocked by the Vercel Free-plan daily deployment limit (`api-deployments-free-per-day`). Do not infer hosted acceptance from GitHub CI.
- [x] Latest Supabase Security Advisor scan still has one warning: `auth_leaked_password_protection`. Enable via owner-level Auth dashboard only if supported by the current project plan; no plan upgrade or billing change was made.
- [x] PR #191 migration-replay CI job completed successfully: Supabase CLI started an isolated local Supabase project and replayed all repository migrations from a clean database. This verifies the repository chain in CI, not production parity.
- [ ] Production migration-ledger/schema reconciliation remains outstanding: the live project has historical version/name aliases and later repository migrations not yet applied. Never replay the repository migration directory against production.
- [x] No production database migration, Auth setting, Vercel environment variable, secret, billing setting, or launch flag was changed in this refresh.
- [x] Checkout and all real order/payment/refund/payout/dispatch flows remain disabled.

All launch gates remain closed pending hosted acceptance, production ACL migration validation, full migration-chain rehearsal, legal/commercial approval, and explicit launch authorization.

- [x] Read-only production ACL probe after PR #191 confirms the new revocation migration has not been applied: `authenticated` still has raw `products.supplier_id/name` SELECT and INSERT column privileges. This remains a deployment-gated production issue; do not apply the migration until the deployed supplier dashboard is verified to use the authenticated server API.
- [x] Supabase organization plan was read and confirmed as `free`; leaked-password protection is therefore not available under the documented Pro-or-above requirement. No upgrade or billing action was taken. Keep strong password policy, email confirmation, MFA for privileged operators where available, and incident/session revocation controls as compensating safeguards; the advisor warning remains open.

- [x] Read-only production count check: orders 0, order items 0, payment intents 0, payment events 0, payment-ledger entries 0, and local order requests 0. No transaction or intake records were created.

- [x] GitHub repository read-only inspection confirms `main` is not protected and the repository has no active rulesets. The available GitHub connection has read access only for this setting; branch protection must be enabled by a repository administrator in GitHub settings. Do not treat CI checks alone as merge protection.


---

## Evidence addendum — post-PR #194 (2027-01-01)

This addendum supersedes earlier statements in this document about the PR #194 migration-chain replay and Vercel status. It does not supersede the live-production ACL or hosted supplier-acceptance gates below.

### Verified repository and deployment evidence

- PR #194 was merged to `main` by squash merge as commit `6a77d457bf3e5d6fc70eba202c542754e0e40765c6487796951e402b21761bed`.
- PR #194 head `e225548822d9e6ed21825c88224023b3506caabae569f9edeec2c53e78a22226` passed all three GitHub Actions jobs: `build`, `concurrency-integration`, and `migration-replay`.
- The build job passed migration-version validation, dependency installation, ESLint, automated regression tests, delivery-core tests, and the Next.js production build.
- The migration-replay job completed a clean local Supabase initialization and replayed the ordered migration chain successfully.
- The concurrency-integration job passed disposable PostgreSQL multi-session checkout and restore tests.
- The Vercel status check on the merge commit later changed to `success`. This confirms the provider check result, not a manual hosted login/role-isolation acceptance test.

### Source-level intake safety

- PR #194 adds source-level hard locks to customer order intake and local service-request intake. Both readiness functions return `false`; deployment environment variables cannot override those code guards.
- These guards keep real order intake and local request intake closed. Do not remove them until legal, commercial, delivery, support, and launch approvals are evidenced in a separately reviewed change.
- No production payment, order, refund, payout, or courier-dispatch activation was performed as part of this work.

### Live Supabase re-check (read-only)

- Project remains on the Free plan and is `ACTIVE_HEALTHY` on PostgreSQL 17 in `eu-central-1`.
- Live migration history still ends at `20270101054512 local_request_rate_limit`. The repository migration `20270101090000_restrict_authenticated_raw_product_columns.sql` is not recorded as applied in production.
- A fresh read-only column-privilege query confirms `authenticated` still has SELECT and INSERT on raw `products.supplier_id`, `products.name`, and `products.price`; it has SELECT on `products.customer_price`. It does not have a grant on `products.supplier_supply_price`.
- The raw-column revocation migration remains intentionally unapplied until hosted supplier dashboard/API acceptance is completed. The supplier product GET/POST/PATCH APIs use server-side authentication, supplier ownership and approval checks, and server-side privileged writes; verify the hosted flow before applying the revocation.
- Security Advisor still reports one warning: leaked-password protection is disabled. Supabase documentation states this control is available on Pro and above; the current organization is Free. Do not upgrade or incur charges without explicit approval. Record this as a plan limitation and use compensating controls until the owner chooses a plan change.
- Read-only table counts remain zero for `orders`, `order_items`, `payment_intents`, `payment_events`, and `local_order_requests` at the time of the check.

### Remaining release gates

- Complete real hosted Preview/Production acceptance for customer, supplier, and admin authentication and role isolation; browser-based acceptance has not yet been evidenced.
- After hosted supplier acceptance, apply and verify the already-merged PR #191 raw-product-column revocation migration.
- Verify actual Vercel environment-variable values and server-only secret scoping; the source-level hard locks remain the authoritative fail-closed protection for intake.
- Configure GitHub main branch protection and required checks in repository settings; the repository currently reports main as unprotected and no rulesets configured.
- Keep legal entity, Saudi commercial licensing, partner authority, bank/KYC, tax/VAT, supplier contracts, licensed courier agreement, customer policies, and Tap merchant eligibility as external launch blockers.
