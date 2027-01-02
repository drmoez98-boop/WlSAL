# WISAL — Internal Operations Runbook

**Status:** internal operating procedures for controlled preparation and partner review. This is not authorization to accept real orders or money.

## 1. Operating boundaries

- Use the approved Saudi operating entity and authorized representatives once formally established; do not represent an unverified individual or partner as the contracting seller.
- Internal administration, supplier onboarding, catalog preparation, and read-only finance review may be used for controlled setup.
- Customer order intake and local service-request intake remain closed unless both the global launch approval and the relevant route-specific flag are explicitly enabled after all prerequisites and owner approval.
- Payment capture, refunds, supplier payouts, split settlement, and courier dispatch are not activated by these procedures.
- Never expose supplier identity, supplier source URL, supply price, internal landed costs, or WISAL margin to customers.
- Pricing is prepared internally as supplier supply price + approved shipping/customs/tax/other landed costs + WISAL margin. No percentage commission is assumed.

## 2. Roles and access

| Role | Permitted preparation work | Restrictions |
|---|---|---|
| Administrator | Review partner applications; approve/reject partners; review and publish products; set storefront pricing; inspect requests/orders; read financial reconciliation | Must use the admin account; finance dashboard is read-only; no launch-gate changes through the UI |
| Supplier / merchant | Maintain its own activity profile; approved marketplace suppliers and restaurants may submit product/meal drafts and update their own catalog | Cannot publish its own products; must be approved first; cannot view another partner's data. Legacy grocery accounts are retained for history only and must not create or edit catalog entries. |
| Customer | Browse public approved catalog; manage own account and, when enabled, own order history | Cannot see internal supplier/cost data; intake remains closed until launch approval |
| Service operator | Manually review a local service enquiry and verify merchant availability outside the platform | No automatic merchant confirmation, payment, purchase order, or courier dispatch |

## 3. Partner onboarding

1. Direct the partner to `/supplier?type=marketplace_supplier` or `/supplier?type=restaurant`. Standalone grocery onboarding is deferred and must not be offered.
2. Partner creates an account, confirms email if required by the Auth configuration, and submits business name, phone, country/city, and description.
3. Existing grocery partner records remain preserved for administrative history. They are not eligible for new registration or new catalog drafts. The application/API/Storage restrictions in PR #202 become effective on the live site only after the PR is approved, merged, deployed, and its migrations are applied; do not assume the current production site already enforces them.
4. Administrator opens `/admin`, authenticates with the approved administrator account, and checks the application details.
5. Verify legal identity, commercial eligibility, authority to sell, relevant permits, contact details, and signed partner terms outside the application.
6. Approve or reject the partner in the admin supplier review. Approval permits draft catalog submission; it does not activate customer transactions.
7. Retain the verification evidence and signed agreements in the approved business records system, not in public product fields.

## 4. Catalog and pricing workflow

1. An approved marketplace supplier or restaurant signs in at `/supplier` and opens its dashboard.
2. Eligible partners may create or edit a product/catalog entry and supply price, stock, description, category where required, and image.
3. Submitted entries remain unpublished drafts. An edit returns the entry to review.
4. Administrator reviews accuracy, category, image rights/quality, stock, restricted-product suitability, and customer-facing copy.
5. Administrator sets internal supply price, landed costs, margin, and customer-facing name/description/image using the pricing controls.
6. Administrator publishes only after all required information is complete and partner authorization is verified.
7. Confirm that storefront output contains only customer-safe fields. Never copy internal cost fields or supplier/source identifiers into public descriptions.

Legacy grocery partner accounts are read-only for catalog preparation: preserve their historical records, but do not accept new grocery product drafts, edits, or image uploads. Do not delete historical suppliers, products, requests, or financial records.

For restaurant partners, the current application uses the shared partner/catalog foundation. Do not claim menu modifiers, POS, kitchen ticketing, delivery marketplace integrations, or live inventory synchronization unless separately implemented and accepted.

## 5. Local service enquiry handling

1. When local request intake is formally enabled, an enquiry appears in the administrator's local requests panel.
2. Review request type, description, quantity, preferred merchant, city/district, and delivery location.
3. Verify merchant availability, item details, price, and delivery feasibility manually through approved partner channels.
4. Record internal notes and update the request status using only valid workflow transitions.
5. Any customer communication must follow the approved support and privacy policy. Do not promise a price, stock, delivery time, or acceptance until verified.
6. This enquiry workflow is not a paid order. Do not create a purchase, collect payment, accept merchant confirmation, or dispatch a courier through it.

## 6. Order and fulfillment controls

- The customer order API has independent launch gates and creates unpaid orders only when deliberately enabled. Keep both gates false in all environments until official approval.
- A supplier fulfillment status is not a payment instruction. Supplier progression must follow server-side checks and the verified order/payment state.
- Administrator status changes are audited. Do not mark an order paid based on a screenshot, chat message, or manual assertion.
- Do not use production customer data to test concurrency or lifecycle behavior. Use disposable fixtures and a separate test database.
- Do not dispatch a courier or promise delivery until a licensed delivery partner, service area, rates, insurance/liability, exception handling, and contract are approved.

## 7. Finance and reconciliation

- The administrator finance panel is read-only. It is for inspecting payment intents/events, ledger/journal entries, refund records, supplier entries, and cost-allocation previews.
- Cost allocation preview is not a posted journal and does not authorize a charge or supplier payable.
- Do not issue a refund, supplier payout, cash settlement, or manual bank transfer based solely on dashboard data.
- Live payment activation requires the actual contracting entity, business bank account, provider merchant underwriting, live credentials stored in the hosting secret manager, signed webhook verification, sandbox acceptance, reconciliation procedures, and owner approval.
- Keep Tap sandbox and live environments separate; never commit credentials or put privileged keys in public client environment variables.

## 8. Security and incident response

- Use individual named accounts; never share administrator credentials with partners.
- Remove or suspend access when a partner relationship or staff authorization ends.
- Treat customer phone/address and partner documents as confidential; access only for an operational need.
- Report suspected account compromise, data exposure, incorrect pricing, inventory mismatch, or unauthorized status change immediately to the platform owner; preserve timestamps and relevant audit identifiers.
- Do not delete audit evidence to conceal an error. Correct records through the approved audited process.
- Verify backups and restoration in a disposable environment before any production migration.

## 9. Pre-launch acceptance checklist

- [ ] Saudi entity, authorized signatory, business bank account, tax position, and legal role confirmed.
- [ ] Merchant/payment-provider approval and live account credentials received through official channels.
- [ ] Supplier/restaurant contracts, permits, product authenticity and service-area checks completed.
- [ ] Licensed delivery provider contract and operational exception process approved.
- [ ] Customer terms, privacy notice, complaints, returns/refunds/cancellation disclosures, invoice and support procedures approved.
- [ ] Supabase leaked-password protection is not available on the current Free plan (Supabase documents it as Pro+). Do not search for a missing dashboard toggle or upgrade without owner approval. Compensating controls: enforce email confirmation, use strong minimum password length/character requirements available on Free, protect owner/admin accounts with MFA, and review Auth rate limits/CAPTCHA where supported. Revisit leaked-password protection only after an eligible plan is explicitly approved. Production ACL review confirms service-only financial/history tables are not accessible to anon/authenticated, but hosted customer/supplier/admin role-isolation acceptance remains outstanding.
- [x] Full ordered migration-chain rehearsal completed against a newly initialized local Supabase stack in CI (PR #177 run #576 and PR #179 run #580). This proves blank-install replay, not parity with the production migration ledger.
- [x] Disposable PostgreSQL backup/restore smoke test passed in CI run #580. This is not a production backup snapshot or production restore rehearsal.
- [ ] Review and approve any production migration plan separately; do not bulk-replay the baseline or historical migrations onto production.
- [ ] Latest merged `main` deployment, server-only hosted secrets, Auth redirects/email, domain, and hosted mobile/desktop acceptance verified. PR #202 head `e68134ccea8f8a0c15c4bac9b89bd51d255ca79daece02c7a14a7a4bbb491613` passed all three GitHub Actions run #714 jobs: build/regression, clean local Supabase migration replay, and concurrency integration. The migration-replay job initially encountered a local Docker port collision (`54322` already in use); its targeted retry completed successfully, so the clean migration replay is now verified for this PR head. Vercel has not deployed this latest head: its status is blocked by the Free-plan build-rate limit, not by a reported application build error. The prior Preview deployment is an older commit and is not evidence of this head being deployed. Interactive customer/supplier/restaurant/admin role acceptance remains outstanding. CI success is not hosted acceptance and does not verify merged `main`.
- [ ] Order, payment, webhook, refund, ledger, notification, and courier test matrix passed in sandbox/disposable environments.
- [ ] Owner gives explicit approval for the official launch date and only the relevant route-specific intake gates.

**Until every applicable item is checked and launch is approved, WISAL remains in internal preparation mode.**

## 10. Latest evidence refresh — 2027-01-01, PR #202

- [x] PR head `be7eb61204db0ba9e2df0cc5ac57b609d4f5c8d720a441a1ac8ceba148890253` passed GitHub Actions run #730: `build`, `concurrency-integration`, and `migration-replay` all completed successfully.
- [x] The build job includes the automated regression suite and production build. The concurrency job passed disposable PostgreSQL multi-session tests. The migration job replayed the complete repository migration chain from a clean local Supabase stack and ran `scripts/assert-launch-acls.sql`; the assertion output confirms raw product grants, supplier INSERT RLS, draft-image Storage RLS, and approved-supplier storefront visibility.
- [x] The latest image-moderation API now checks the supplier's current approval status and launch business type (`marketplace_supplier` or `restaurant`) before the privileged service-role download/publication step. This closes the gap where a service-role route could bypass Storage RLS.
- [ ] PR #202 remains Draft/Open/Unmerged. Do not merge before a successful hosted Preview deployment and interactive acceptance for customer, approved marketplace supplier, approved restaurant, and admin roles.
- [ ] Vercel check on this head reports `Deployment rate limited — retry in 24 hours` (recorded 2027-01-01 20:20:20 UTC). This is a provider build-rate limit, not an application build failure. Retry only after the full 24-hour interval; a retry is not proof of deployment until Vercel returns a successful Preview URL/status.
- [x] Fresh read-only production Supabase check: project `ACTIVE_HEALTHY`, PostgreSQL 17.12, current migration ledger still ends at `20270101054512 local_request_rate_limit`. No PR #202 migrations were applied.
- [ ] Production raw product column privileges still include authenticated SELECT/INSERT on `products.supplier_id`, `name`, `description`, and `price`; anon/authenticated can SELECT `customer_price`. The revocation migration remains pending until hosted supplier API/dashboard acceptance.
- [ ] Production supplier INSERT policy still permits legacy `grocery` business type, and production draft-image Storage INSERT/UPDATE/DELETE/SELECT policies still include legacy grocery or unscoped admin access. The launch-scope migrations in PR #202 are not live yet. Do not imply the production ACL is fixed until the migrations are applied and the post-migration privilege/policy probe passes.
- [x] Read-only production counts remain zero for `orders`, `order_items`, `payment_intents`, `payment_events`, `payment_refunds`, and `local_order_requests`.
- [ ] Security Advisor warning `auth_leaked_password_protection` remains open. The project is on the Free plan; no upgrade, billing change, or Auth setting change was made.
- [x] Real customer orders, local intake, payment collection, refunds, payouts, and courier dispatch remain disabled.

This refresh supersedes earlier PR #202 validation notes above where they cite older heads or run numbers. CI success is repository/local-environment evidence only; it is not hosted acceptance, production migration, or launch authorization.

## 11. Preview availability update — 2027-01-01

- [x] Vercel successfully deployed documentation head `e316ea8bbb594020802b0836e61eb09799c5376cc756b1f1690b1252e508d9a9`; commit status is `success` with description `Deployment has completed`.
- Preview URL: `https://wisal-marketplace-git-feature-remove-standalone-grocery-wisal9.vercel.app`.
- This supersedes the earlier rate-limit status recorded for the preceding PR head. A successful provider deployment status confirms the Preview artifact was deployed; it does not by itself prove interactive route, authentication, or role-isolation acceptance.
- [ ] Open the Preview and complete the four-role acceptance matrix (customer, approved marketplace supplier, approved restaurant, admin). Do not use production credentials in shared logs or chat.
- [ ] GitHub Actions run #731 is currently validating this documentation-only head; record its final result only after all three jobs finish.


## 12. Verification refresh — 2027-01-02, PR #202 head

- [x] Current PR head `bf582e763a538b1dc769e6785f8880cf0b4015a0e82bfcbc8382179c2a4cbb3a` completed GitHub Actions run #747.
- [x] `build` passed: migration-version validation, ESLint, automated regression tests, delivery core tests, and Next.js production build.
- [x] `migration-replay` passed: clean local Supabase initialization, complete migration replay, and launch-scope ACL/RLS assertions.
- [x] `concurrency-integration` passed: disposable PostgreSQL multi-session checkout/restore tests.
- [ ] `preview-smoke` did not run. Its prerequisite check received Vercel status `failure — Deployment rate limited — retry in 24 hours`; the smoke-test step was skipped. This is a hosting quota block, not evidence of an application build failure and not a successful hosted acceptance.
- [ ] The hosted customer, approved marketplace supplier, approved restaurant, and administrator acceptance matrix remains outstanding.
- [ ] PR #202 remains Draft/Open/Unmerged. Production migration, real order/payment/refund/payout, and courier-dispatch gates remain closed. Do not apply the six PR migrations until hosted role acceptance and review are complete.
- [x] This evidence was also recorded in the PR #202 conversation. Recheck the Vercel deployment status after the provider's stated retry interval; do not assume quota recovery.
