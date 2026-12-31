# WISAL readiness audit — 2027-01-01 (post-PR #147)

## Scope and release boundary

This is an evidence-based engineering and operational readiness snapshot, not legal, payment-provider, or production-launch approval. Repository integration is active. GitHub CI is passing on the latest audited main commit, but the Vercel check is still failing because the connected Vercel account hit its build-rate limit. No new Preview or Production deployment has been verified.

No real customer checkout, payment collection, refund execution, supplier payout, courier dispatch, or live order intake is approved. Keep these capabilities disabled until legal, commercial, hosted acceptance, and explicit launch gates are satisfied.

## GitHub and CI evidence

- PRs #138–#143 are merged. PR #143 implements atomic admin order status/audit-history updates and atomic supplier fulfillment history.
- PR #146 is merged: https://github.com/drmoez98-boop/WlSAL/pull/146. It adds disposable PostgreSQL integration coverage for the double-entry journal, Tap capture posting, Tap refund reservation/reversal, duplicate idempotency, partial/full refund state, over-refund rejection, and journal immutability. The test migrations run only against a disposable CI PostgreSQL service; PR #146 does not apply them to live Supabase.
- PR #147 is merged: https://github.com/drmoez98-boop/WlSAL/pull/147. It adds a monotonic Tap charge-event guard so stale events cannot downgrade captured, partially refunded, refunded, or disputed payments. Genuine late captures from failed/expired intents remain reviewable; captures against cancelled orders mark both payment intent and order payment state disputed without reopening the order. CI run #501 passed PostgreSQL integration for these cases, lint, regression tests, delivery tests, and Next.js build. The migration remains unapplied to live Supabase.
- Main push CI run #490 for merge commit `3fc36588dab0c1b37658363174360709e0112838821c85e789fd719ad7cb274c` passed both jobs: ESLint, automated regression tests, delivery core tests, Next.js build, and disposable PostgreSQL multi-session checkout/restore integration.
- The combined GitHub commit status still reports Vercel failure with the account build-rate-limit target. GitHub build success is not hosted deployment success.

## Live Supabase observations (read-only, 2027-01-01)

- Project: `morcqcrhfpwrmmrrmhoa`, status previously confirmed ACTIVE_HEALTHY, PostgreSQL 17, eu-central-1.
- Current migration history ends at `20261231210046_wisal_atomic_admin_order_status`. This includes the live atomic order-status migration; older live migration versions use timestamp/name aliases relative to repository filenames. Do not replay the repository migration directory blindly.
- Live schema probe confirms `payment_ledger_entries` exists, but `wisal_journal_entries`, `payment_refunds`, and `wisal_order_item_cost_snapshots` do not exist. The double-entry journal, Tap refund workflow, and private order cost snapshots are therefore repository/CI capabilities only, not deployed production features.
- Previous read-only audit found no real orders, payment intents, payment events, ledger entries, or notification outbox rows. No live payment transaction has been performed.
- Current Supabase issue scan (warning severity) reports leaked-password protection disabled. This requires an owner-level Auth dashboard setting and plan eligibility check; it is not a SQL migration.
- Earlier RLS/no-policy warnings were reviewed against effective grants. Do not add broad public policies merely to silence advisories; keep sensitive tables inaccessible to anon/authenticated roles.
- A full ordered migration-chain rehearsal against a disposable database, including exact alias reconciliation and restore testing, remains outstanding. Do not apply the journal/refund/cost migrations to production until that rehearsal and a separate release review pass.

## Remaining engineering and hosted acceptance

- Vercel account build-rate limit must clear; then deploy the current main commit and verify the actual Preview/Production URL.
- Complete hosted authentication, customer/supplier/admin role isolation, and route acceptance tests against that deployment without enabling real transactions.
- Reconcile every repository migration with the live migration ledger and schema, then rehearse the full ordered chain on a disposable PostgreSQL database. Include journal balance invariants, duplicate webhook handling, partial/full refund reservations and reversals, order-cost snapshots, and backup/restore.
- Enable leaked-password protection if available on the project plan; otherwise document the limitation and approved compensating controls.
- Verify that launch/order intake remains fail-closed behind both independent server-side gates: `WISAL_LAUNCH_APPROVED` and `WISAL_ORDER_INTAKE_ENABLED`. Their Vercel values are not visible through the current connection, so their live values are unverified.

## Remaining commercial, legal, and operational prerequisites

- Saudi legal entity, commercial registration/licensing, owner/authorized-signatory KYC, business bank account, and written authority/contract with the Saudi partner.
- Tap written merchant eligibility, merchant onboarding, server-side sandbox credentials, and sandbox-only end-to-end capture/refund verification.
- Saudi VAT/tax treatment, invoice issuance, provider fees, chargebacks, refund policy, supplier payable allocation, delivery payable allocation, and payout reconciliation reviewed by qualified Saudi legal/accounting advisers.
- Executed supplier agreements/KYC and approved partner onboarding process.
- Contract with an appropriately licensed delivery provider; validate service scope, pricing, callbacks, proof of delivery, cancellations, and settlement.
- Review customer terms, privacy notice, complaints, returns/refunds, and merchant disclosures for Saudi requirements.
- Notification outbox remains in-app only; no verified email/SMS/WhatsApp provider integration is evidenced.

## Commercial rules to preserve

- No percentage commission model. Do not reintroduce the historical 3% migration or 10%/15% commission framing.
- Customer price = internal supplier supply price + approved shipping/customs/other costs + WISAL margin.
- Never expose supplier identity, source URL, supplier cost, or internal margin in customer-facing product or notification responses.
- Prepaid-only at launch; no cash on delivery; no order confirmation before verified payment.
- Customer contact is restricted to delivery progress, damage, or non-arrival handling.

## Release acceptance checklist

- [x] PR #146 finance integration and PR #147 monotonic Tap webhook guard merged; PR #147 CI run #501 passed lint, automated tests, delivery tests, Next.js build, and disposable PostgreSQL integration.
- [x] Live atomic admin order-status migration is present in Supabase migration history.
- [ ] Vercel rate limit resolved; hosted deployment verified.
- [ ] Hosted auth and role-isolation acceptance passed.
- [ ] Full migration-chain reconciliation and disposable rehearsal, including finance/refund/cost snapshots and restore, passed.
- [ ] Leaked-password protection enabled or plan limitation and compensating controls documented.
- [ ] Saudi legal/accounting and commercial documents reviewed and evidenced.
- [ ] Licensed courier agreement and end-to-end delivery integration verified.
- [ ] Tap merchant eligibility and sandbox end-to-end tests completed.
- [ ] Real-money collection, refunds, payouts, and live order acceptance remain disabled until explicit launch approval.
