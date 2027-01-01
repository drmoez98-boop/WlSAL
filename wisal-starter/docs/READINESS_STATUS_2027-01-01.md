# WISAL — Verified Readiness Snapshot (2027-01-01)

This document records engineering evidence checked on 2027-01-01. It is not a legal opinion, launch approval, or authorization to accept orders or money.

## Verified repository and CI state

- Latest main commit checked: `4933dbb4417f11265796905dc83c66e348b28fa7f06617babc73f93041cdc23b`.
- Main push workflow run #702 (`53179389324`) completed successfully. All three jobs passed:
  - `build`: migration-version uniqueness, ESLint, automated regression tests, delivery core tests, and Next.js production build.
  - `concurrency-integration`: disposable PostgreSQL multi-session checkout and restore tests.
  - `migration-replay`: clean isolated Supabase startup and replay of the full repository migration chain.
- These CI results verify repository build and test behavior in isolated environments. They do not prove hosted authentication, role isolation, production database state, or complete customer journeys.
- PR #203 and PR #204 (readiness documentation) have been merged. They did not change application behavior, production database state, or release flags.
- PR #202 remains open as a draft and must not be merged until its grocery-removal scope is explicitly approved. It removes the standalone grocery service and narrows partner onboarding; that conflicts with the currently retained grocery service scope.
- Hosted customer/supplier/admin role acceptance remains outstanding. A successful Vercel status or Preview deployment does not prove authenticated hosted flows work.

## Verified production Supabase state

- Project: `WISAL`, region `eu-central-1`, PostgreSQL 17, status `ACTIVE_HEALTHY`.
- Organization plan: Free.
- The last verified production migration ledger contained 50 migrations and ended at `20270101054512` (`local_request_rate_limit`). This remains a prior read-only observation and must be rechecked before any production migration.
- The last live column-privilege query reconfirmed that `authenticated` still has SELECT and INSERT on raw `products.supplier_id`, `name`, `description`, `price`, and `image_url` columns. The intended ACL migration `20270101090000_restrict_authenticated_raw_product_columns.sql` was not recorded as applied in production at that check.
- Static repository review found customer storefront reads using `wisal_storefront_products`; supplier product reads/writes are routed through server API endpoints using the server-only admin client, with bearer identity, supplier approval, and ownership checks. Static review is not a substitute for hosted role acceptance.
- The three grocery-scope migrations in PR #202 (`20270101110000`, `20270101120000`, `20270101130000`) were not applied in production at the last check.
- Latest recorded Security Advisor check: one warning, leaked-password protection disabled; no critical findings. Eleven informational RLS-without-policy findings remain on restricted/internal tables, including payment, journal, history, and cost-snapshot tables. Keep these inaccessible rather than adding broad policies merely to silence the advisory.
- The Supabase organization remains on the Free plan; no plan upgrade or billing change was made.
- Earlier read-only checks found no real order/payment/refund/journal/local-request activity. Repeat live counts before any future launch decision; do not treat historical counts as current.

## Current release and transaction locks

- Customer order creation contains a source-level fail-closed guard: `orderIntakeReady()` returns `false`. Environment flags cannot override this guard.
- Customer local-service request intake also remains fail-closed.
- Tap remains sandbox-only. No live merchant account/credentials are confirmed.
- No live collection, refund execution, supplier payout, split settlement, or courier dispatch is authorized.
- Do not enable order or local-request intake flags, alter the source-level release lock, or apply production DDL as part of routine preparation.

## Required next acceptance gates

1. Confirm the owner-approved launch service scope. In particular, PR #202 removes standalone grocery; keep it unmerged unless that change is explicitly approved.
2. On the hosted Preview, execute and record signup, email confirmation, login, password recovery, logout, and role-isolation tests for customer, supplier, and admin accounts. Include supplier product list/create/update/image upload and verify one supplier cannot access another supplier's data.
3. Review the supplier dashboard against the proposed authenticated raw-product-column revocation. Confirm every supplier read/write path works through the owner-scoped server API before applying the ACL migration.
4. After hosted acceptance, merge only approved scope changes; then apply the raw-column ACL in a reviewed, sequenced production migration plan. Re-check privileges, policies, and storage access afterward.
5. Obtain an eligible Supabase plan and owner approval before enabling leaked-password protection if required by the selected plan. Re-run Security Advisor after the change.
6. Complete Saudi entity, signatory, tax, payment-provider, supplier/merchant, delivery-partner, consumer disclosure, complaints/refunds, backup/restore, and incident-response approvals before considering real transactions.
7. Confirm current Vercel production deployment and hosted mobile/desktop acceptance. GitHub CI alone does not prove production readiness.

## Explicit non-goals until launch approval

- No real customer orders, payment collection, refunds, supplier transfers, or courier dispatch.
- No percentage commission. Pricing remains supplier supply price + approved landed costs + WISAL margin.
- Never expose supplier identity, source URL, supply price, landed cost, or WISAL margin in customer-facing data.
- Do not start public promotion or campaigns using the WISAL name before the platform is operationally and digitally ready.
