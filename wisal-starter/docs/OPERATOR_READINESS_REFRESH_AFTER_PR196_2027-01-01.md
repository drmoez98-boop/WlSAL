# WISAL operator readiness refresh — after PR #196 (2027-01-01)

## Verified repository state

- Current reviewed main commit: `9eaffaf33432283cf7d7effcca084f061cd00a00075cbbb7d8c213bb992a83d8`.
- PR #196 is merged and closed. It adds regression coverage for the fail-closed customer order intake, local restaurant/grocery request intake, Tap checkout, Tap charge/refund webhooks, and admin refund execution.
- GitHub Actions run #644 (`53107729010`) completed successfully on this main commit:
  - `build`: migration-version validation, dependency install, ESLint, regression tests, delivery core tests, and Next.js production build passed.
  - `concurrency-integration`: disposable PostgreSQL multi-session checkout and restore tests passed.
  - `migration-replay`: isolated local Supabase initialized and all repository migrations replayed from a clean database successfully.
- GitHub reports a successful Vercel status for this commit. This confirms the deployment status check only; it does not prove hosted login, role isolation, or end-to-end acceptance.

## Financial foundation PR review

- PR #15 remains open and draft, based on `feature/wisal-launch-foundation`, not on current main.
- Its head commit is `527295f26dfbd1b00d5ffd580829f2b75b770f5dcebdda285d34bbc089cf2fdc`; comparison against current main reports 30 commits ahead and 184 behind, with a divergent history.
- Do not merge PR #15 as-is or retarget it blindly. Rebuild any still-needed read-only financial UI/documentation as a fresh minimal change on current main, after reviewing current schema and routes.
- The current main `AdminDashboard.tsx` has no commission-rate/commission-amount fields or commission wording. The stale PR #15 branch still contains legacy commission references in its dashboard changes. Do not carry those references into current main.
- No commission percentage is part of the current WISAL pricing model. Existing historical database records must not be destructively rewritten.

## Production boundary

- Keep customer order intake, local request intake, live payment collection, refunds, supplier payouts, and courier dispatch closed.
- CI migration replay is an isolated clean-database result; it does not authorize replaying migrations against production or prove production schema parity.
- Production migration reconciliation, hosted role-isolation acceptance, Vercel environment/secret verification, and the legal/provider/courier prerequisites remain separate gates.
- Do not change production Supabase, Vercel environment variables, secrets, billing, or launch flags as part of this documentation refresh.

## Next acceptance actions

1. Verify the actual deployed URL on desktop and mobile, including customer, supplier, and administrator login and route isolation.
2. Verify Vercel launch-gate values and ensure the Supabase service-role secret is server-only.
3. Reconcile repository migrations with the live production migration ledger before proposing any production migration.
4. Review the remaining payment, refund, supplier-ledger, and delivery flows only in sandbox/disposable environments.
5. Obtain Saudi entity, tax, merchant-provider, supplier-contract, and licensed-courier evidence before any live transaction enablement.

This refresh records evidence and does not enable any transaction or release gate.
