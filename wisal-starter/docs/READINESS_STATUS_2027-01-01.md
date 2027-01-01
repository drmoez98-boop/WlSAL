# WISAL — Verified Readiness Snapshot (2027-01-01)

This document records engineering evidence checked on 2027-01-01. It is not a legal opinion, launch approval, or authorization to accept orders or money.

## Verified repository state

- Current main commit inspected: `d7b4b511fef938516331a4f231ef7c0daecd9572802ee9a0beae59be64baa25d`.
- Main push workflow run #655 (`53121137888`) completed successfully.
- PR #114 (server-only Tap sandbox adapter), PR #115 (atomic order creation and role dashboards), and PR #125 (checkout concurrency/idempotency validation) are merged.
- PR #202 remains a draft. Its latest head `a49931386240a1f48a10bb9078d4cfb9283162883f7896551c93e4b36d7709d2` passed workflow run #698 (`53169798558`): build/ESLint/regression/delivery tests, disposable PostgreSQL concurrency/restore tests, and clean-database migration replay all passed.
- PR #202 removes the standalone grocery service and narrows partner onboarding. This is a launch-scope decision, not merely a technical fix; do not merge until the owner-approved service scope is confirmed.
- PR #202 hosted customer/supplier/admin role acceptance is still outstanding. A successful preview deployment and CI do not prove authenticated hosted flows work.

## Verified production Supabase state

- Project: `WISAL`, region `eu-central-1`, PostgreSQL 17, status `ACTIVE_HEALTHY`.
- Organization plan: Free.
- Production migration ledger contains 50 migrations and ends at `20270101054512` (`local_request_rate_limit`).
- The raw product-column ACL migration `20270101090000_restrict_authenticated_raw_product_columns.sql` is present in main but is not recorded as applied in production.
- The three grocery-scope migrations in PR #202 (`20270101110000`, `20270101120000`, `20270101130000`) are not applied in production.
- Security Advisor reports one warning: leaked-password protection is disabled. No critical findings were reported in the latest check. Supabase organization is on the Free plan; no plan upgrade or billing change was made.
- Read-only production inspection previously recorded zero orders, order items, payment intents/events, refunds, payment-ledger entries, journal entries, and local service requests. Verify counts again before any future launch decision.

## Current release and transaction locks

- Customer order creation contains a source-level fail-closed guard: `orderIntakeReady()` returns `false`. Environment flags cannot override this guard.
- Customer local-service request intake also remains closed unless its required launch approvals are explicitly enabled.
- Tap remains sandbox-only. No live merchant account/credentials are confirmed.
- No live collection, refund execution, supplier payout, split settlement, or courier dispatch is authorized.
- Do not enable order or local-request intake flags, alter the source-level release lock, or apply production DDL as part of routine preparation.

## Required next acceptance gates

1. Confirm the owner-approved launch service scope. In particular, decide whether grocery is a standalone service at launch before PR #202 can be merged.
2. On a valid hosted Preview, execute and record signup, email confirmation, login, password recovery, logout, and role-isolation tests for customer, supplier, and admin accounts. Include supplier product list/create/update/image upload and verify one supplier cannot access another supplier's data.
3. Review the supplier dashboard against the proposed authenticated raw-product-column revocation. Confirm every supplier read/write path uses the owner-scoped server API before applying the ACL migration.
4. After acceptance, merge only the approved PR #202 scope; then apply the raw-column ACL and any approved scope migrations in a reviewed, sequenced production migration plan. Re-check privileges, policies, and storage access afterward.
5. Obtain an eligible Supabase plan and owner approval before enabling leaked-password protection if required by the selected plan. Re-run Security Advisor after the change.
6. Complete Saudi entity, signatory, tax, payment-provider, supplier/merchant, delivery-partner, consumer disclosure, complaints/refunds, backup/restore, and incident-response approvals before considering real transactions.
7. Confirm a successful current Vercel production deployment and hosted mobile/desktop acceptance. GitHub CI success alone is not production deployment evidence.

## Explicit non-goals until launch approval

- No real customer orders, payment collection, refunds, supplier transfers, or courier dispatch.
- No percentage commission. Pricing remains supplier supply price + approved landed costs + WISAL margin.
- Never expose supplier identity, source URL, supply price, landed cost, or WISAL margin in customer-facing data.
- Do not start public promotion or campaigns using the WISAL name before the platform is operationally and digitally ready.
