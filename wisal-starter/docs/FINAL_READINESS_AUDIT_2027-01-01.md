# WISAL final readiness audit — 2027-01-01

## Scope and release boundary

This is a repository-side audit snapshot, not a declaration of legal, payment, or production-launch approval. The owner has reopened repository integration and Vercel deployment attempts. GitHub merges and CI are permitted; the current Vercel check is blocked by the account build-rate limit, and no successful new production deployment has been verified. No payment activation, customer checkout, supplier payout, or courier dispatch is authorized by this document.

## Live Supabase observations (read-only, 2027-01-01)

- Project status: `ACTIVE_HEALTHY` (PostgreSQL 17, eu-central-1).
- Live row counts at audit time: `orders=0`, `payment_intents=0`, `payment_events=0`, `payment_ledger_entries=0`, `order_notification_outbox=0`.
- Live migration history currently ends at `20261231134300_wisal_security_invoker_and_notification_dedupe`.
- The repository migrations for double-entry journals, Tap capture journal posting, Tap refunds, and private order cost snapshots are NOT applied: live `wisal_journal_entries`, `payment_refunds`, and `wisal_order_item_cost_snapshots` do not exist. Do not report these accounting/refund features as deployed.
- The live migration ledger uses several timestamp/name aliases compared with repository migration filenames. Do not replay the repository migration directory blindly; first reconcile the exact applied SQL and schema state, then rehearse the full ordered chain on a disposable database.
- The four Security Advisor RLS/no-policy findings (`order_status_history`, `payment_events`, `payment_intents`, `payment_ledger_entries`) were checked against effective table privileges. Both `anon` and `authenticated` have no SELECT, INSERT, UPDATE, or DELETE table privileges on all four tables. Do not add broad policies merely to silence the advisory.
- Supabase Security Advisor still reports leaked-password protection disabled. This requires an owner-level Auth dashboard setting and plan eligibility check; it is not safely repairable with SQL.
- Performance and health advisors returned no findings at this audit snapshot.

## Request-body hardening and CI evidence

- PR #141 is merged to main. It adds bounded streamed JSON parsing, strict UTF-8, and content-type validation to the order-status and admin image routes, and strict UTF-8 handling to local-order request intake.
- PR #142 is merged to main and adds the 16 KiB streamed-body guard for supplier product updates.
- The combined PR #141 CI run #463 passed ESLint, automated regression tests, delivery core tests, Next.js build, and disposable PostgreSQL multi-session checkout/restore tests.
- Main CI run #464 after PR #141 passed. These results establish GitHub CI/build success, not Vercel deployment success.
- PRs #138, #139, and #140 have been merged; their features remain bounded by the documented safety gates. No percentage commission has been reintroduced.
- PR #143 is merged to main. It replaces the separate admin order status/history writes with one service-role-only PostgreSQL transaction and moves supplier fulfillment into a server-only RPC with a private immutable history table. Both paths lock records in a consistent order, validate actor role/ownership/payment/state transitions, and write state plus audit history atomically.
- Final PR #143 CI run #482 passed ESLint, automated regression tests, delivery core tests, Next.js build, and disposable PostgreSQL 17 integration. The PostgreSQL integration applied the new migration and verified admin/supplier transitions, rollback on audit-write failure, unpaid-order rejection, and immutable history. This is CI evidence only; the migration is not applied to the live Supabase project.
- The API route review confirms all current request endpoints have role/session checks or provider signature verification; sensitive JSON routes have bounded streamed body parsing. Remaining CI and hosted Preview acceptance must be completed after PR #143.

## Operational and commercial gaps

- The notification outbox is in-app only. It is limited to shipped/delivered progress; no email, SMS, WhatsApp, preparation, or order-confirmation messages are sent.
- No delivery company integration, executed service agreement, verified delivery quote, or courier settlement configuration is evidenced. The delivery adapter alone is not an operational carrier integration.
- Saudi tax/VAT treatment, invoice issuance, provider fees, refund accounting, chargeback handling, supplier payable allocation, delivery payable allocation, and payout reconciliation still require approved rules and end-to-end test evidence.
- Tap sandbox credentials are not configured; no sandbox API transaction has been executed.
- CI now applies the selected double-entry journal, Tap capture-posting, and Tap refund migrations to disposable PostgreSQL and tests balanced capture journals, duplicate webhook idempotency, partial/full refunds, over-refund rejection, and journal immutability. This is not yet a full migration-chain rehearsal: reconcile the live timestamp aliases, run the entire ordered repository migration chain plus backup/restore, and obtain separate release approval before applying any financial migration to live Supabase.
- Merchant legal entity, owner/KYC, provider eligibility, supplier contracts/KYC, courier contract, and legal review of customer terms/privacy remain external prerequisites.

## Release acceptance checklist

- [x] Run lint, automated tests, delivery tests, production build, and disposable-PostgreSQL concurrency/restore tests on the combined main branch after PR #143.
- [x] Integrate the body-limit hardening into main after CI review.
- [ ] Resolve the Vercel account build-rate limit and verify the resulting Preview/Production deployment; GitHub CI is not a substitute.
- [ ] Complete hosted auth and role-isolation acceptance on Preview without enabling real transactions.
- [ ] Reconcile timestamp aliases and complete a disposable full-chain migration rehearsal including journal balancing, duplicate idempotency, refund reservation/reversal, order-cost snapshots, and restore test.
- [ ] Enable leaked-password protection if the project plan supports it; otherwise document the plan limitation and compensating controls.
- [ ] Obtain Saudi legal/accounting review for VAT, invoices, marketplace fund flow, refunds, consumer terms, privacy, and partner contracts.
- [ ] Contract and test a licensed delivery provider, including quotes, status callbacks, proof of delivery, cancellation, and settlement.
- [ ] Obtain Tap written eligibility and configure sandbox credentials in the approved server-side secret store; execute sandbox-only end-to-end payment/refund tests.
- [ ] Keep all real collection, refunds, payouts, and live order acceptance disabled until explicit launch approval and all external prerequisites are complete.

## Commercial rules to preserve

- No percentage commission model. Do not reintroduce the historical 3% migration or 10%/15% commission framing.
- Customer price is supplier supply price + approved shipping/customs/other costs + WISAL margin.
- Supplier identity, source URL, supplier cost, and internal margin must never be exposed in customer-facing product or notification responses.
- Prepaid-only at launch; no cash on delivery; no order confirmation before verified payment.
- Customer contact is restricted to delivery progress, damage, or non-arrival handling.
