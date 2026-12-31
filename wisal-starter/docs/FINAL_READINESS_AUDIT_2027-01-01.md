# WISAL final readiness audit — 2027-01-01

## Scope and release boundary

This is a repository-side audit snapshot, not a declaration of legal, payment, or production-launch approval. Vercel deployment/preview work remains intentionally frozen until the owner reopens it. No merge, production deployment, payment activation, customer checkout, supplier payout, or courier dispatch is authorized by this document.

## Live Supabase observations (read-only, 2027-01-01)

- Project status: `ACTIVE_HEALTHY` (PostgreSQL 17, eu-central-1).
- Live row counts at audit time: `orders=0`, `payment_intents=0`, `payment_events=0`, `payment_ledger_entries=0`, `order_notification_outbox=0`.
- Live migration history currently ends at `20261231134300_wisal_security_invoker_and_notification_dedupe`.
- The repository migration `20261231240001_wisal_double_entry_journal_foundation.sql` is NOT applied: live `wisal_journal_entries` does not exist. Do not report double-entry journals as deployed.
- The four Security Advisor RLS/no-policy findings (`order_status_history`, `payment_events`, `payment_intents`, `payment_ledger_entries`) were checked against effective table privileges. Both `anon` and `authenticated` have no SELECT, INSERT, UPDATE, or DELETE table privileges on all four tables. Do not add broad policies merely to silence the advisory.
- Supabase Security Advisor still reports leaked-password protection disabled. This requires an owner-level Auth dashboard setting and plan eligibility check; it is not safely repairable with SQL.
- Performance and health advisors returned no findings at this audit snapshot.

## Request-body hardening in this branch

- `orders/status`: bounded 8 KiB streamed JSON body, cancellation on overflow, strict UTF-8, JSON content-type validation.
- `admin/products/image`: bounded 2 KiB streamed JSON body, cancellation on overflow, strict UTF-8, JSON content-type validation and productId type validation.
- `local-order-requests`: strict UTF-8 decoding in addition to its existing bounded streamed body and fail-closed launch flags.
- A separate branch `security/supplier-product-update-body-limit` contains the corresponding 16 KiB streamed-body guard for `supplier/products/update`.
- The supplier update and admin image paths on the default branch still need these branch changes integrated. These changes have not yet been run through CI in this frozen deployment window. Do not call them merged or tested.

## CI evidence and remaining route-integrity work

- PR #138, #139, and #140 remain open and unmerged. Their latest GitHub Actions runs completed successfully: run #445, #455, and #452 respectively. Each passed ESLint, automated regression tests, delivery core tests, Next.js build, and disposable PostgreSQL concurrency/restore integration.
- The two new request-body hardening branches have no workflow runs yet; their tests are authored but unexecuted. Do not mark them CI-verified.
- The current admin order-status route updates the order row and then writes `order_status_history` in a separate database request. If the history insert fails, the status update still returns success and only logs the error. Convert this to one service-role-only transactional database operation and test rollback/idempotency before launch.
 
## Operational and commercial gaps

- The notification outbox is in-app only. It is limited to shipped/delivered progress; no email, SMS, WhatsApp, preparation, or order-confirmation messages are sent.
- No delivery company integration, executed service agreement, verified delivery quote, or courier settlement configuration is evidenced. The delivery adapter alone is not an operational carrier integration.
- Saudi tax/VAT treatment, invoice issuance, provider fees, refund accounting, chargeback handling, supplier payable allocation, delivery payable allocation, and payout reconciliation still require approved rules and end-to-end test evidence.
- Tap sandbox credentials are not configured; no sandbox API transaction has been executed.
- The double-entry journal migration and refund/journal additions remain repository-side until the complete migration chain is rehearsed against a disposable database, backup/recovery is confirmed, and a separate release approval is obtained.
- Merchant legal entity, owner/KYC, provider eligibility, supplier contracts/KYC, courier contract, and legal review of customer terms/privacy remain external prerequisites.

## Release acceptance checklist

- [ ] Run lint, automated tests, delivery tests, production build, and disposable-PostgreSQL concurrency/restore tests on the final combined branch.
- [ ] Integrate the body-limit branches only after CI review and after the Vercel freeze is lifted.
- [ ] Complete hosted auth and role-isolation acceptance on Preview without enabling real transactions.
- [ ] Complete a disposable full-chain migration rehearsal including journal balancing, duplicate idempotency, refund reservation/reversal, and restore test.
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
