# WISAL — Verified Readiness Snapshot (2027-01-02)

This document records engineering evidence checked on 2027-01-02. It is not a legal opinion, launch approval, or authorization to accept orders or money.

## Approved launch scope

- Current launch focus: restaurants and meals, alongside the electronic marketplace.
- Standalone grocery and cafes are deferred from the current launch; historical records are retained and are not deleted.
- PR #202 removes standalone grocery from launch-facing onboarding, request intake, and draft-image permissions. This matches the currently recorded launch scope; it does not authorize production release or real transactions.
- Marketplace remains a separate core activity. Customer-facing catalog data must not expose supplier identity, source URL, supply price, landed costs, or WISAL margin.

## Verified repository and CI state

- PR #202 head before branch synchronization: `5250f3157eb08024a28aa51cc5adf336222a0feddcfc2ddd0be1f207b17bf500`.
- GitHub Actions run #770 passed: build/lint/regression/delivery tests/Next.js build; clean local Supabase migration replay and launch ACL/RLS assertions; PostgreSQL concurrency, checkout, and restore integration.
- Vercel Preview deployment status was successful. The protected hosted route/access smoke test was skipped because `VERCEL_AUTOMATION_BYPASS_SECRET` is not configured. This is not hosted acceptance.
- These isolated CI results do not prove hosted authentication, role isolation, production database state, or complete customer journeys.
- PR #203, #204, and #205 readiness documentation changes are merged to main; this snapshot incorporates their latest readiness context.
- Customer/supplier/admin hosted role acceptance remains outstanding.

## Verified production Supabase state

- Project: `WISAL`, region `eu-central-1`, PostgreSQL 17, status `ACTIVE_HEALTHY`.
- Organization plan: Free.
- The production migration ledger last observed ended at `20270101054512` (`local_request_rate_limit`). Recheck the ledger immediately before any future production migration.
- Fresh read-only production checks on 2027-01-02 confirmed that the `authenticated` role still has SELECT and INSERT privileges on raw `products.supplier_id` and `products.name`. The intended ACL migration `20270101090000_restrict_authenticated_raw_product_columns.sql` remains unapplied.
- Production supplier-registration RLS still permits legacy `grocery` registration. Draft-image Storage INSERT/UPDATE policies still permit legacy grocery supplier types; DELETE/SELECT policies also need the planned scoped review.
- The six launch-scope/security migrations in PR #202 have not been applied to production.
- Current Security Advisor result: one warning, leaked-password protection disabled; no critical security findings. The Free plan may limit availability of this control; do not upgrade or incur charges without owner approval.
- No production DDL was applied during this review.

## Current release and transaction locks

- Customer order creation remains source-level fail-closed; environment flags cannot override the lock.
- Customer local-service request intake remains fail-closed.
- Tap remains sandbox-only; no live merchant account/credentials are confirmed.
- No live collection, refund execution, supplier payout, split settlement, or courier dispatch is authorized.
- Do not enable order/local-request intake, alter source-level release locks, or apply production DDL as routine preparation.

## Required next acceptance gates

1. Configure the authorized Vercel automation bypass secret in GitHub repository Actions Secrets; do not send the secret in chat.
2. Enable repository setting **Allow updates to pull requests** (currently false), or otherwise synchronize the PR branch with main. The current PR branch is three commits behind main; main's only post-divergence change is this readiness snapshot file.
3. After synchronization, rerun CI and execute read-only hosted Preview acceptance: signup, email confirmation, login, password recovery, logout, customer/supplier/admin role isolation, supplier product list/create/update/image upload, and cross-supplier access denial. Use owner-controlled test accounts; never share credentials in chat.
4. Review the supplier dashboard against the proposed authenticated raw-product-column revocation. Confirm every supplier read/write path works through owner-scoped server APIs before applying the ACL migration.
5. After hosted acceptance and code review, merge only the approved launch-scope change; then apply the reviewed production migration sequence and verify column grants, supplier registration policies, and Storage INSERT/UPDATE/DELETE/SELECT policies.
6. Complete Saudi entity/signatory, tax, payment-provider, supplier/merchant, delivery-partner, consumer disclosure, complaints/refunds, backup/restore, and incident-response approvals before considering real transactions.
7. Confirm current Vercel production deployment and hosted mobile/desktop acceptance. GitHub CI alone does not prove production readiness.

## Explicit non-goals until launch approval

- No real customer orders, payment collection, refunds, supplier transfers, or courier dispatch.
- No percentage commission. Pricing remains supplier supply price + approved landed costs + WISAL margin.
- Never expose supplier identity, source URL, supply price, landed cost, or WISAL margin in customer-facing data.
- Do not start public promotion or campaigns using the WISAL name before the platform is operationally and digitally ready.
