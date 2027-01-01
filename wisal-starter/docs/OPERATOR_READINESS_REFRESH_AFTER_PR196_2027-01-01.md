# WISAL operator readiness refresh — after PR #197 (2027-01-01)

## Verified repository state

- Current main commit at this refresh: `2a2f4c112f83c6cb6410ed201a9144775dd7beca76069fa63d7cf9f94071d80a`.
- PR #196 is merged. It added regression coverage for fail-closed customer order intake, local restaurant/grocery request intake, Tap checkout, Tap charge/refund webhooks, and admin refund execution.
- PR #197 is merged. It refreshed operator-readiness documentation after PR #196; merge commit is the current main commit recorded above.
- GitHub Actions run `53110166938` completed successfully on the PR #197 merge commit. All three jobs passed:
  - `build`: migration-version validation, dependency installation, ESLint, automated regression tests, delivery core tests, and Next.js production build.
  - `concurrency-integration`: disposable PostgreSQL multi-session checkout and restore tests.
  - `migration-replay`: isolated local Supabase startup and complete migration replay from a clean database.
- Successful CI confirms repository build and automated checks only. It does not prove hosted login, role isolation, production schema parity, or end-to-end acceptance on the deployed URL.

## Financial and operational branch review

- PR #20 remains draft and targets the old base branch `feature/wisal-checkout-webhooks-v1`, not current `main`. Its description states that supplier payables are recorded only after verified successful payment and that no payout transfer is enabled.
- Comparisons against current main show significant divergent histories in the old financial/customer branches. Do not merge or retarget them blindly. Rebuild only the still-needed pieces as small changes based on current main, then rerun CI.
- The older branches contain potentially useful work for supplier cost snapshots, payable ledgers, checkout, and customer flows, but their presence in a branch is not evidence that the functions are currently integrated or safe.
- No commission percentage is part of the current WISAL pricing model. Do not reintroduce legacy 3%, 10%, or 15% commission logic or wording. Do not destructively rewrite historical financial records.

## Production boundary

- Keep customer order intake, local request intake, live payment collection, refunds, supplier payouts, and courier dispatch closed.
- CI migration replay is an isolated clean-database result; it does not authorize replaying migrations against production or prove production schema parity.
- The migration `20270101090000_restrict_authenticated_raw_product_columns.sql` exists in main but is not approved for production application until hosted supplier-dashboard/API acceptance is completed.
- Production migration reconciliation, hosted role-isolation acceptance, Vercel environment/secret verification, and legal/provider/courier prerequisites remain separate gates.
- Do not change production Supabase, Vercel environment variables, secrets, billing, or launch flags as part of this refresh.

## Repository and release controls

- The GitHub rulesets endpoint returned an empty list. A direct branch-protection read was denied by GitHub integration permissions, so branch protection could not be verified conclusively.
- Require an authorized repository administrator to verify and enable main-branch protection, including pull-request review and required successful CI checks. This cannot be safely changed through the currently available connector permissions.
- A Vercel status check is not equivalent to hosted acceptance. Test the deployed URL on desktop and mobile, including customer, supplier, and administrator login and route isolation, when a valid deployment is available.

## Next acceptance actions

1. Verify hosted customer, supplier, and administrator authentication and route isolation.
2. Verify Vercel launch-gate values and confirm the Supabase service-role secret is server-only.
3. Reconcile repository migrations with the live production migration ledger before proposing any production migration.
4. Rebuild and test supplier cost snapshots and internal payable-ledger functionality on current main, without money movement.
5. Review checkout, payment, refund, and delivery flows only in sandbox/disposable environments.
6. Obtain Saudi entity, tax, merchant-provider, supplier-contract, and licensed-courier evidence before any live transaction enablement.

This refresh records repository evidence and open gates. It does not enable transactions or change production systems.
