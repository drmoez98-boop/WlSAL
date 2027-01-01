# WISAL Netlify warm-standby runbook

## Purpose and boundaries

Netlify is a secondary hosting target for recovery testing. Vercel remains the primary production host and keeps the current public domain. This configuration does not change DNS, domains, Supabase, payment providers, or production settings.

The repository keeps the Next.js application in `wisal-starter/`. The root `netlify.toml` sets that directory as the build base, runs `npm run build`, and publishes the Next.js `.next` output. Netlify's current Next.js integration uses its maintained OpenNext adapter and automatic framework detection; do not pin an adapter version unless a verified compatibility issue requires it.

## Initial Netlify project setup

1. Sign in to the WISAL owner's Netlify account and create a project from the GitHub repository `drmoez98-boop/WlSAL`.
2. For the first isolated test, select branch `infra/netlify-warm-standby`. Keep the generated `*.netlify.app` address only for internal acceptance; do not attach the WISAL public domain.
3. Let Netlify read the root `netlify.toml`. Confirm the detected base directory is `wisal-starter`, build command is `npm run build`, and publish directory is `.next`.
4. Set the same required application environment variables as the approved Vercel environment, but enter them directly into Netlify's encrypted environment-variable settings. Never copy secrets into Git, chat, build logs, or a public issue.
5. Keep all commerce-intake controls closed: `WISAL_LAUNCH_APPROVED=false`, `WISAL_ORDER_INTAKE_ENABLED=false`, and `WISAL_LOCAL_REQUEST_INTAKE_ENABLED=false`. Keep checkout mode unset and Tap in sandbox only. Do not add production payment secrets.
6. Deploy and complete the parity checklist below before treating the site as a usable standby.

## Environment variable handling

Review `wisal-starter/.env.example` for the authoritative variable names. At minimum, the read-only storefront/auth build needs the public Supabase URL and anon/publishable key. Add server-only variables only if the corresponding server feature is required and reviewed. Never expose a service-role key with a `NEXT_PUBLIC_*` prefix.

Netlify and Vercel use different hostnames. Before testing sign-in, password recovery, OAuth, or redirects, add the exact Netlify test origin to the relevant Supabase Auth redirect allowlist and any external identity-provider allowlists. Do not remove the Vercel origins. Do not make this change until the owner has created the Netlify site and supplied its exact generated hostname.

## Acceptance checklist

- [ ] Netlify build succeeds from the intended commit SHA.
- [ ] Home page, marketplace, restaurant, supplier, and admin routes load as expected.
- [ ] Customer, approved supplier, restaurant, and admin role checks behave as on Vercel.
- [ ] Sign-in, sign-out, session refresh, and password recovery work on the Netlify hostname.
- [ ] Product images, Supabase Storage reads, and image optimization work.
- [ ] API routes and server actions work without exposing server-only secrets.
- [ ] Security headers, redirects, cache behavior, and error handling are reviewed.
- [ ] Commerce intake remains closed; no real order, payment, refund, payout, or courier action is possible.
- [ ] No duplicate webhook, scheduled task, or background processor is enabled on Netlify while Vercel owns that workload.

## Failover rules

A second deploy is not automatic failover. Keep Vercel as the sole production host until the Netlify site passes the complete acceptance checklist and a deliberate recovery procedure is approved.

If failover is later approved, update DNS or the domain routing deliberately, verify TLS and the canonical origin, and confirm Supabase Auth and third-party redirect allowlists. Do not run the same scheduled job or webhook consumer on both hosts unless it has verified idempotency/locking. Keep one source-of-truth Git branch and deploy both providers from the same reviewed commit SHA.

## After PR #202 is accepted

The standby branch is intentionally based on `feature/remove-standalone-grocery` so the hosting configuration is tested against the current launch candidate without merging or changing that draft PR. After PR #202 is reviewed and merged, recreate/rebase this configuration on the resulting `main` commit and make `main` the Netlify production branch. Do not merge this infrastructure branch to `main` before that reconciliation.

## Current limitation

This repository change prepares Netlify configuration and the operator runbook only. A Netlify site cannot be created, linked to GitHub, populated with encrypted environment variables, or deployed until the owner completes the Netlify account authorization and project connection.
