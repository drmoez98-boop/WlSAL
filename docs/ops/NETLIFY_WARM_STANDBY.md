# WISAL Netlify warm-standby runbook

## Purpose and boundaries

Netlify is a secondary hosting target for recovery testing only. Vercel remains the primary production host and keeps the current public domain. This change does not modify DNS, the public domain, Vercel, production Supabase, payment providers, or live operational settings.

This branch is based directly on the current `main` after PR #202 was merged. The application is in `wisal-starter/`; the root `netlify.toml` sets that as the build base, runs `npm run build`, publishes `.next`, and uses Node.js 24 to match the repository's GitHub Actions build environment.

## Owner-side Netlify setup

1. In the WISAL owner's Netlify account, create a project linked to `drmoez98-boop/WlSAL`.
2. For the first isolated test, select branch `infra/netlify-warm-standby-main`. Do not attach the WISAL public domain; use only the generated `*.netlify.app` hostname.
3. Confirm Netlify detects the root `netlify.toml`, base directory `wisal-starter`, build command `npm run build`, publish directory `.next`, and Node.js 24.
4. Add only the public Supabase build variables from `wisal-starter/.env.example` to Netlify's encrypted environment settings: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Add `WISAL_PUBLIC_URL` only if the application requires it for the test hostname; use the exact generated Netlify hostname.
5. Keep the commerce switches explicitly closed: `WISAL_LAUNCH_APPROVED=false`, `WISAL_ORDER_INTAKE_ENABLED=false`, and `WISAL_LOCAL_REQUEST_INTAKE_ENABLED=false`. Keep Tap in sandbox mode and leave `WISAL_CHECKOUT_MODE` unset. Do not enter production payment secrets.
6. Do not change DNS, the canonical public URL, Vercel settings, or production Supabase redirect allowlists until the isolated build succeeds and its exact hostname is known.

## Authentication and secret handling

- Enter secrets only in Netlify's encrypted environment-variable settings. Never commit them, paste them into chat, or expose server-only values through `NEXT_PUBLIC_*`.
- The public Supabase URL and anon/publishable key are not service-role credentials. Never add a Supabase service-role key to client-visible variables.
- Before testing sign-in, password recovery, OAuth, or redirects, add the exact Netlify test origin to the relevant Supabase Auth redirect allowlist and any external identity-provider allowlists. Preserve the existing Vercel origins.
- Do not add production payment credentials. No real checkout or collection is approved.

## Hosted acceptance checklist

- [ ] Netlify build succeeds from the reviewed branch and exact commit SHA.
- [ ] Home page, marketplace, restaurant, supplier, and admin routes load.
- [ ] Customer, approved marketplace supplier, approved restaurant, and admin role checks match the intended authorization boundaries.
- [ ] Sign-in, sign-out, session refresh, and password recovery work on the Netlify test hostname.
- [ ] Product images, Supabase Storage reads, and image optimization work.
- [ ] API routes and server actions work without exposing server-only secrets.
- [ ] Security headers, redirects, caching, and error handling are reviewed.
- [ ] Commerce intake remains closed; no real order, payment, refund, payout, or courier action is possible.
- [ ] No duplicate webhook, scheduled task, or background processor runs on Netlify while Vercel owns that workload.

## Failover rules

A successful secondary deployment is not automatic failover. Keep Vercel as the sole production host until the Netlify site passes the complete acceptance checklist and a deliberate recovery procedure is approved.

If failover is later approved, deliberately update DNS/domain routing, verify TLS and the canonical origin, and confirm Supabase Auth and third-party redirect allowlists. Do not run the same scheduled job or webhook consumer on both hosts unless idempotency and locking are verified. Deploy both providers from the same reviewed commit SHA.

## Current limitation

This repository change prepares configuration and an operator runbook only. A Netlify site cannot be linked to GitHub, supplied with encrypted environment variables, or deployed by this repository change alone; the owner must authorize the Netlify connection and provide the generated test hostname. No production setting has been changed and no commerce intake has been enabled.
