# WISAL — Verified Readiness Snapshot (2027-01-01)

This document records engineering evidence checked on 2027-01-01. It is not a legal opinion, launch approval, or authorization to accept orders or money.

## Verified repository and CI state

- Main commit inspected: `e3872f293eb6701ed2ee92a4443bf395fd9bd3f5110d6b52a928438cb44b6695`.
- Main push workflow run #700 (`53177954729`) completed successfully. All three jobs passed: ESLint, automated regression tests, delivery core tests, Next.js production build, disposable PostgreSQL multi-session checkout/restore tests, and clean-database replay of the full repository migration chain.
- GitHub's combined status for the main commit reports the Vercel check as `success`. This status alone does not prove hosted authentication, role isolation, or full customer journeys.
- PR #203 (readiness documentation) has been merged. No application behavior, production database, or release flag was changed by that documentation merge.
- PR #202 remains open as a draft. Its latest inspected head `ae70cf0df3e87bf526ac19d01987f80a847b668304284c1bf2c737e6314fe2d6` has a successful Vercel Preview status and its recorded workflow run #697 passed build, tests, concurrency/recovery, and migration replay.
- PR #202 removes the standalone grocery service and narrows partner onboarding. This is a launch-scope decision, not merely a technical fix; do not merge until the owner-approved service scope is confirmed.
- Hosted customer/supplier/admin role acceptance remains outstanding. A successful Preview deployment and CI do not prove authenticated hosted flows work.

## Verified production Supabase state

- Project: `WISAL`, region `eu-central-1`, PostgreSQL 17, status `ACTIVE_HEALTHY`.
- Organization plan: Free.
- Production migration ledger contains 50 migrations and ends at `20270101054512` (`local_request_rate_limit`).
- Live column-privilege query reconfirmed that `authenticated` still has SELECT and INSERT on raw `products.supplier_id`, `name`, `description`, `price`, and `image_url` columns. The intended ACL migration `20270101090000_restrict_authenticated_raw_product_columns.sql` is not recorded as applied in production.
- Static repository search found customer storefront reads using `wisal_storefront_products`; supplier product reads/writes are routed through server API endpoints using the server-only admin client, with bearer identity, supplier approval, and ownership checks. This static review is not a substitute for hosted role acceptance.
- The three grocery-scope migrations in PR #202 (`20270101110000`, `20270101120000`, `20270101130000`) are not applied in production.
- Latest Security Advisor check: one warning, leaked-password protection disabled; no critical findings. Eleven informational RLS-without-policy findings remain on restricted/internal tables, including payment, journal, history, and cost-snapshot tables. Keep these inaccessible rather than adding broad policies merely to silence the advisory.
- The Supabase organization remains on the Free plan; no plan upgrade or billing change was made.
- Production migration ledger and current table privileges were inspected read-only. Earlier checks found no real order/payment/refund/journal/local-request activity; repeat live counts before any future launch decision.

## Current release and transaction locks

- Customer order creation contains a source-level fail-closed guard: `orderIntakeReady()` returns `false`. Environment flags cannot override this guard.
- Customer local-service request intake also remains fail-closed.
- Tap remains sandbox-only. No live merchant account/credentials are confirmed.
- No live collection, refund execution, supplier payout, split settlement, or courier dispatch is authorized.
- Do not enable order or local-request intake flags, alter the source-level release lock, or apply production DDL as part of routine preparation.

## Required next acceptance gates

1. Confirm the owner-approved launch service scope. In particular, decide whether grocery is a standalone service at launch before PR #202 can be merged.
2. On the successful hosted Preview, execute and record signup, email confirmation, login, password recovery, logout, and role-isolation tests for customer, supplier, and admin accounts. Include supplier product list/create/update/image upload and verify one supplier cannot access another supplier's data.
3. Review the supplier dashboard against the proposed authenticated raw-product-column revocation. Confirm every supplier read/write path works through the owner-scoped server API before applying the ACL migration.
4. After hosted acceptance, merge only the approved PR #202 scope; then apply the raw-column ACL and any approved scope migrations in a reviewed, sequenced production migration plan. Re-check privileges, policies, and storage access afterward.
5. Obtain an eligible Supabase plan and owner approval before enabling leaked-password protection if required by the selected plan. Re-run Security Advisor after the change.
6. Complete Saudi entity, signatory, tax, payment-provider, supplier/merchant, delivery-partner, consumer disclosure, complaints/refunds, backup/restore, and incident-response approvals before considering real transactions.
7. Confirm current Vercel production deployment and hosted mobile/desktop acceptance. GitHub CI and a successful Vercel status check alone do not prove full production readiness.

## Explicit non-goals until launch approval

- No real customer orders, payment collection, refunds, supplier transfers, or courier dispatch.
- No percentage commission. Pricing remains supplier supply price + approved landed costs + WISAL margin.
- Never expose supplier identity, source URL, supply price, landed cost, or WISAL margin in customer-facing data.
- Do not start public promotion or campaigns using the WISAL name before the platform is operationally and digitally ready.
