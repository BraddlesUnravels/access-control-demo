# Access-control demo — running AppSec findings log

**Assessment owner:** Application owner / authorized assessment team  
**Last updated:** 2026-12-28 (Australia/Melbourne)
**Application repository:** `BraddlesUnravels/access-control-demo`  
**Infrastructure repository:** `BraddlesUnravels/iac`  
**Repository destination for this document:** `docs/appsec/findings-log.md`  
**Assessment status:** Static authorization review and deployment provenance completed; owner-reported local SQL authorization suites executed successfully (18 implemented top-level blocks, three transactions rolled back, exit 0); the 2026-12-23 diagnostic local container HTTP suite validated role/ownership/lifecycle assertions, and Phase 3 validated all five existing Server Actions through real Next.js dispatch. Phase 4 confirmed APP-06 (MEDIUM) and ACD-01 (LOW standalone), while the tested RLS and protected API controls continued to hold. The owner reports are retained verbatim as appendices. APP-06 was remediated, deployed and closed on 28 December 2026 after hosted signup-rejection verification. ACD-01 remains OPEN/P1 under temporary risk acceptance until the wider assessment is complete. DEP-01 remains CLOSED. Broader authorization, IAM and telemetry work remains open.

> **Purpose:** This is the canonical, append-maintained assessment ledger. Preserve evidence, state, and history as findings evolve. Investigation priority is **not** vulnerability severity. A code-confirmed design characteristic is **not** equivalent to a demonstrated production exploit.

## 1. Evidence standard and status definitions

- **Verified — deployment:** Matched through Azure CLI outputs supplied by the owner and GitHub Actions deployment logs.
- **Confirmed — source/design:** Directly observed in the source bundle; security impact is conditional until tested in the relevant environment.
- **Reported — secondary snapshot:** Azure configuration stated in the 2026-12-21 infrastructure assessment hand-off; not independently confirmed against live Azure.
- **Requires verification:** Investigation/hypothesis without enough current evidence to assign a production-impact conclusion.
- **Not a finding / intentional:** Expected or accepted behaviour, subject to verification of its security assumptions.
- **Validated vulnerability:** Requires authorized, reproducible demonstration of the failed security requirement, affected asset, conditions, impact, and evidence. Phase 4 establishes APP-06 and ACD-01 for the bounded local environment described in their evidence; it does not establish hosted or production exploitability.

Each update should include **date, author/agent, action, evidence paths or URLs, observation, status transition, and next step**. Do not copy secrets, invite codes, cookies, access tokens, credentials, personal contact details, or production records into this file.

## 2. Deployment provenance — verified and closed (DEP-01)

| Field                              | Evidence                                                                                                                                                                    |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reviewed application source commit | `cac0245260c869661730a27415e222be0ea5ea1c`                                                                                                                                  |
| Source bundle branch               | `main` (bundle snapshot)                                                                                                                                                    |
| Azure resource group               | `rg-platform-production`                                                                                                                                                    |
| Azure Container App                | `aca-access-control-demo`                                                                                                                                                   |
| Active revision at time of check   | `aca-access-control-demo--0000005`                                                                                                                                          |
| Active container reference         | `braddlesunravelsacr.azurecr.io/access-control-demo@sha256:b28c193bd6008ae884ba29dff620c121d039040ee90fafa7918b5880de9c580e`                                                |
| ACR authorization mode             | `AbacRepositoryPermissions` (owner-provided `az acr show` result)                                                                                                           |
| Deployment workflow run            | `BraddlesUnravels/iac`, run **#43**, ID **48967034494**, 2026-12-12 (UTC), success                                                                                          |
| Source-to-image mapping            | Deployment job logs report `SOURCE_SHA=cac0245260c869661730a27415e222be0ea5ea1c` and `IMAGE_DIGEST=sha256:b28c193bd6008ae884ba29dff620c121d039040ee90fafa7918b5880de9c580e` |
| Independent Azure comparison       | Owner-provided `az containerapp show` and `az containerapp revision list` both identify the same image digest, with one active revision                                     |
| GitHub Actions evidence link       | https://github.com/BraddlesUnravels/iac/actions/runs/48967034494                                                                                                            |
| Deployment-job evidence link       | https://github.com/BraddlesUnravels/iac/actions/runs/48967034494/job/150609520013                                                                                           |

**Decision:** `DEP-01` is **CLOSED — verified source-to-deployed-image match** at the time of the owner-provided Azure CLI snapshot. This supersedes the unverified provenance status in the initial first-pass assessment. It does **not** establish that static source behaviour has been validated by HTTP testing, or that Supabase migrations are deployed.

**ACR access note:** `az acr login` succeeded, while `az acr manifest show-metadata` returned `authentication required`. ABAC registry authorization mode is confirmed, but the user's _effective repository-level permissions and reason for that error_ remain unverified. Do not classify this as a vulnerability or change roles just to inspect the manifest: the matching GitHub deployment record already provides provenance evidence.

## 3. Live investigation register

**Severity:** APP-06 is **MEDIUM**; ACD-01 is **LOW** standalone. Severity is unassigned for other entries. **Priority:** P1/P2/P3 is investigation order only and is not a vulnerability severity rating.

| ID     | Priority | Severity | Current status (2026-12-28)                                                                                                           | Evidence level                                                                                                                             | What remains                                                                                                                           |
| ------ | -------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| ACD-01 | P1       | LOW      | OPEN under temporary owner risk acceptance until the wider assessment is complete; forged `Next-Action` bypass remains unremediated   | Source + local framework HTTP + Server Action dispatch + Phase 4 repeat/impact execution                                                   | Complete remaining assessment scope and later owner disposition                                                                         |
| APP-06 | P1       | MEDIUM   | CLOSED on 28 December 2026; remediated in v2.8.3, deployed, and hosted signup rejection owner-verified                                 | Source + local SQL/Auth/JWT/PostgREST evidence + owner-confirmed production remediation, deployment and hosted rejection                    | No open remediation item; retain negative-control evidence and closure record                                                           |
| APP-07 | P1       | —        | Confirmed intentional design; consequence unverified                                                                                  | Source                                                                                                                                     | Demo credentials made available to valid invite holders; confirm only synthetic isolated records and no credential reuse               |
| APP-08 | P2       | —        | Confirmed source design limitation                                                                                                    | Source + tests                                                                                                                             | Positive invite-session cache allows up to 60 minutes of post-revocation acceptance; define acceptable revocation SLA                  |
| APP-09 | P2       | —        | Confirmed source design limitation; deployment effect unknown                                                                         | Source + snapshot discrepancy                                                                                                              | Process-local invite rate limit; restart/replica/IP-chain effects                                                                      |
| APP-10 | P2       | —        | Requires verification                                                                                                                 | Source                                                                                                                                     | Same-site cross-origin request integrity / CSRF for cookie-authenticated mutation APIs                                                 |
| AZ-02  | P2       | —        | Requires verification                                                                                                                 | Secondary Azure snapshot + IaC intent                                                                                                      | Whether workload deployers have effective cross-container-app write at RG scope                                                        |
| AZ-03  | P2       | —        | Requires verification                                                                                                                 | Secondary Azure snapshot                                                                                                                   | Duplicate Owner assignment records, privileged identities, unresolved service principals                                               |
| AZ-04  | P3       | —        | Requires verification                                                                                                                 | Source + secondary Azure snapshot                                                                                                          | Data-plane/control-plane audit emission, storage, retention, alerting, correlation                                                     |
| AZ-05  | P3       | —        | Architectural context; not a finding                                                                                                  | Secondary Azure snapshot                                                                                                                   | Public ingress/service endpoints and compensating authentication/network policies                                                      |

### ACD-01 — Invite gate route/host enforcement

**Working severity:** **LOW** as a standalone finding. **Assessment priority:** P1.

**Evidence:** `proxy.ts`; `lib/access-gate/proxy.ts`; `lib/access-gate/require-session.ts`; `app/api/consultations/route.ts`; `app/api/consultations/[id]/route.ts`; `app/api/admin/consultations/route.ts`; `app/auth/actions.ts`. Separate route-level guards exist for sensitive APIs. Next.js Server Action traffic bypasses one proxy gate check but sensitive auth actions add their own invite validation. The 2026-12-23 local diagnostic container run passed access-gate, browser, authenticated student/admin, role-boundary, cross-student denial/readback, consultation lifecycle and administrator-readback assertions with exit 0; see `integration-test-evidence.md` §21. Phase 3 then exercised all five existing Server Actions through real Next.js dispatch using build-specific identifiers captured from rendered forms; all 15 invitation/authentication cases passed, including safe RSC redirect denial, session issuance and intentional ungated sign-out with session clearing; see §23.

**Phase 4 confirmation:** The source condition is `lib/access-gate/proxy.ts:21-22,69-70`: any request with a `Next-Action` header is returned from the invitation gate before normal page validation. Recorded local execution used arbitrary header values on GET requests. An authenticated, uninvited synthetic student rendered `/protected` twice; the document contained that actor's own email but no consultation marker. The same header allowed unauthenticated rendering of six selected invitation-gated authentication pages. Removing the header restored the normal redirect. The protected consultation, administrator and demo-account APIs all returned `401` with the forged header, and before/after checks confirmed no consultation mutation. The real Chromium path loaded the workspace shell and actor email, then received `401` from `/api/consultations`.

**Confirmed impact and bounds:** This is an access-control weakness because a client-controlled transport header bypasses the page invitation decision. Standalone impact is limited to page/UI presentation and the authenticated actor's own identifier in the tested scope. No consultation record, demo credential, protected API read or mutation, cross-user disclosure, administrator escalation or persistent bypass was demonstrated. Severity is LOW because a valid provider session is required for `/protected`, and the independently guarded data APIs held.

**Unverified:** Real deployed HTTP responses by actor/role, including the custom domain and ACA platform hostname; production Next.js behavior; authenticated password mutation; CSRF; all route/method combinations; and an exhaustive inventory of other page entry points.

**Next:** Preserve OPEN/P1 while the wider assessment is completed. The owner has temporarily risk-accepted this standalone LOW finding; remediate and regression-test the client-header authorization shortcut after the remaining assessment is adjudicated.

### APP-06 — Direct Supabase authorization boundary

**Working severity:** **MEDIUM**. **Assessment priority:** P1.

**Evidence:** `lib/supabase/server.ts`; `app/auth/actions.ts`; `supabase/migrations/20260802031446_enforce_role_based_consultation_access.sql`; `supabase/migrations/20261010083800_harden_table_privileges_against_non_rls_operations.sql`. App visitor invite and Supabase user authentication/RLS are distinct controls. The migrations express ownership and role protections but have not been compared with the hosted database.  

**Phase 4 confirmation:** Local Supabase signup is enabled in `supabase/config.toml`, while `app/auth/actions.ts` checks the invitation only in the Next.js signup action. A synthetic caller signed up directly through the local Auth API without redeeming an invite, confirmed email through the public application confirmation route, obtained a genuine JWT and received an automatically created `student` profile. Direct PostgREST then accepted an own-owner consultation insert. The exploit chain was recorded in both 32-case primary and independent-repeat transcripts; each reported 30 passing controls and the same two confirmed invitation-boundary failures.

**Confirmed impact and bounds:** This finding grants an uninvited caller provider-plane identity creation and activation plus the database operations already permitted to that actor as a student. It did not expose another student's consultation, permit foreign/bulk ownership, alter protected fields, escalate role, allow administrator writes, or physically delete a row. Cross-user readback returned an empty result, and the actor remained a student. Severity is MEDIUM because the bypass is low-complexity and requires no prior identity, but confidentiality and integrity impact are bounded to actor-owned data by passing RLS and grants.

**Unverified:** Hosted Supabase signup/gateway configuration, deployed migration parity, production exposure and whether the security contract intentionally protects only Next.js navigation rather than the full provider plane.

**28 December closure:** The owner closed APP-06 on 28 December 2026 after the production remediation was released at `main` / `v2.8.3` commit `aac4a5857d76dc31ae1ef88dc384ef7429e5d53a` and hosted signup rejection was verified. The historical direct-signup and direct-PostgREST evidence remains preserved; it does not imply hosted exploitation, cross-user access, role escalation or an RLS failure.

### APP-07 — Published demo identities

**Evidence:** `app/api/demo-accounts/route.ts`; `lib/demo-account-passwords.ts`; `README.md`. Demo account credentials, including admin, are intentionally disclosed to visitors with a valid invite.  
**Assessment:** Expected demo UX; not automatically a defect. Impact depends on data classification and credential reuse.  
**Next:** Verify separation from non-demo records and systems; never reproduce credentials in assessment output.

### APP-08 — Delayed invite revocation

**Evidence:** `lib/access-gate/session-cache.ts`; `docs/access-control.md`; `test/lib/access-gate/session-cache.test.ts`. Validated invite sessions can remain cached for up to one hour, potentially delaying effective revocation.  
**Assessment:** Confirmed implementation behaviour; acceptable or unacceptable depending on specified revocation SLA.  
**Next:** Agree SLA; test before/after expiry and assess shared invalidation if immediate revocation is required.

### APP-09 — Process-local rate limiting

**Evidence:** `app/api/access/unlock/route.ts`; `lib/rate-limiter/in-memory.ts`; `lib/rate-limiter/client.ts`; `docs/access-control.md`. In-memory throttling resets with process restart and is not shared across replicas. Azure hand-off reports 0–1 replicas; application deployment documentation describes always-on 1–1: reconcile actual settings.  
**Assessment:** Confirmed design limitation; practical risk mitigated by high-entropy invite codes, to be assessed.  
**Next:** Verify live replica configuration and proxy client-identity handling; consider shared/upstream rate limits only if requirements justify them.

### APP-10 — Same-site request integrity / CSRF

**Evidence:** `lib/access-gate/cookie.ts`; `lib/supabase/cookies.ts`; `app/api/consultations/route.ts`; `app/api/consultations/[id]/route.ts`. Cookies use `SameSite=Lax`; separate Origin/CSRF controls are not visible in examined JSON mutation handlers.  
**Unverified:** Whether an attacker-controlled same-site origin can submit an accepted state-changing request. `SameSite=Lax` already mitigates many cross-site requests.  
**Next:** Controlled non-production Origin, content-type, Fetch Metadata and cookie-scope tests, with synthetic records.

### AZ-02 — Possible cross-workload deployment privileges

**Reported evidence:** `appsec-findings-analysis-handoff(1).md`, sections 3–4; IaC `modules/role-assignment/workload-roles.bicep`; GitHub `BraddlesUnravels/iac/.github/workflows/deploy-single-container-release.yml`. Reported custom role allows `Microsoft.App/containerApps/write` with a resource-group-level assignment for each workload deployer. Workflow allow-lists are not identical to Azure-enforced principal scope.  
**Unverified:** Live assignment scope, role actions, OIDC federated credentials and environment approval rules.  
**Next:** Read-only Azure role assignments/custom roles and GitHub environment controls; no permission edits.

### AZ-03 — Unresolved privileged principal attribution

**Reported evidence:** Infrastructure hand-off, section 3: one principal with two subscription Owner assignment records and vault Secrets Officer; five unresolved service principals with data-plane grants.  
**Unverified:** Principal identities, effective privileges, assignment origin and use. Duplicate records are not necessarily duplicate effective privileges, and unresolved does not mean orphaned.  
**Next:** Read-only principal mapping, role scope/usage assessment.

### AZ-04 — Audit telemetry and detection

**Evidence:** Source `lib/with-api-handler.ts`, `lib/logger.ts`; secondary Azure snapshot reports 30-day workspaces and no returned diagnostic settings for some services.  
**Unverified:** Actual per-event emission/ingestion/retention/alerts for app auth, Azure IAM, Key Vault, ACR and Supabase.  
**Next:** Trace benign, approved test events; maintain `audit-evidence-matrix.md`.

### AZ-05 — Public service exposure (context only)

**Reported evidence:** External ACA HTTPS ingress; ACR/Key Vault public networking enabled.  
**Assessment:** Public endpoints are not automatically vulnerabilities; require actual policy or unauthorized-access failure to establish impact.  
**Next:** Document intended audience, auth, network restrictions, and compensating controls.

## 4. Existing controls observed in source (not findings)

- HMAC-signed access-gate cookies with constant-time signature checks; `HttpOnly`, `SameSite=Lax`, expiration; `Secure` conditional on environment (`lib/access-gate/cookie.ts`).
- API handlers independently enforce invite checks plus Supabase role/ownership assertions (`app/api/consultations/**`, `app/api/admin/consultations/route.ts`).
- RLS policies and narrow database privileges are implemented in **migration source**, not yet confirmed in hosted Supabase.
- Public `/api/health` and invite/auth confirmation endpoints are intentionally exposed; their existence alone is not bypass evidence.

## 5. Evidence and validation backlog

1. **Test authority:** Record environment ownership, allowed hosts, synthetic accounts/fixtures, permitted request volume, and explicit approval for production-bound traffic. Default to static/read-only inspection until established.
2. **Application authorization:** For no invite, invite-only, two student users and admin, test route-by-role controls and ownership; record sanitized status and minimal data classification.
3. **Supabase policies:** Compare live RLS, table privileges and migration state against the repository, using a separate authorized test environment where possible.
4. **Azure scopes:** Retrieve redacted effective RBAC and OIDC federation settings; check cross-workload write rights and release-approval protections.
5. **Auditing:** Identify emitted security events, retained evidence and alert coverage with authorized traces.
6. **Regression:** For any reproducible defect, write a failing test, remediate in a controlled branch and repeat with before/after evidence.

## 6. Change history (append; never silently overwrite decisions)

| Date (UTC unless noted) | Actor                                                               | Event / evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Status change                                                                                                                                                               |
| ----------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-21              | Initial static review                                               | Source bundle commit `cac0245`; first-pass artifacts: `findings-register.md`, `route-authorization-matrix.md`, `azure-principal-scope-matrix.md`, `audit-evidence-matrix.md`, `appsec-assessment-report.md`.                                                                                                                                                                                                                                                                     | Opened ACD-01, APP-06–10, AZ-02–05; DEP-01 blocked on provenance.                                                                                                           |
| 2026-12-21              | Repository owner + GitHub/Azure evidence review                     | Owner-provided ACA show/revision results identify image digest `b28c193...`; GitHub Actions run #43 deploy job explicitly records matching source SHA and immutable digest; one active ACA revision.                                                                                                                                                                                                                                                                             | **DEP-01 → CLOSED (verified source/image/deployed-revision match).**                                                                                                        |
| 2026-12-21              | Repository owner                                                    | Azure `roleAssignmentMode=AbacRepositoryPermissions`; `az acr login` successful; `az acr manifest show-metadata` denied.                                                                                                                                                                                                                                                                                                                                                         | ACR registry authorization mode documented; effective reader permission unverified. Not classified as a security defect.                                                    |
| 2026-12-21              | Copilot Agent (user-supplied report; independently unexecuted here) | Full page/API/Server Action matrix at `docs/appsec/route-authorization-matrix.md`. Reported `npm run test:node -- test/app test/lib/access-gate test/lib/server test/lib/supabase test/lib/with-api-handler.test.ts`: 209 passing in 21 files; new admin PATCH/DELETE 403 regressions; lint/type/format pass.                                                                                                                                                                    | ACD-01 source review complete; integration/host testing pending. APP-06 source authorization boundary mapped; hosted grants/RLS unverified. **No vulnerability validated.** |
| 2026-12-22 (AEDT)       | ChatGPT — local preflight source inspection                         | Reviewed supplied handoff and Git bundle at `cac0245260c869661730a27415e222be0ea5ea1c`: `scripts/run-rls-tests.mjs` and all three SQL suites are top-level transactional with `ROLLBACK`; `scripts/container-tests/run-container-tests.mjs` and helper scripts build/start/remove an application container and generate persistent local fixture records. **Current workstation working tree and runtime state not independently verified; no database or HTTP tests executed.** | ACD-01 and APP-06 remain pending runtime integration. No vulnerability status or severity changes. DEP-01 remains CLOSED.                                                   |

| 2026-12-22 (AEDT) | Repository owner — read-only local environment preflight | Owner supplied terminal output: HEAD `cac0245260c869661730a27415e222be0ea5ea1c`; Docker context `colima`; Colima running with Virtualization.Framework, `aarch64`, Docker and VirtioFS; `supabase_db_access-control-demo` reported healthy; `supabase status` readiness `OK`; `SUPABASE_DB_CONTAINER` unset. Owner confirmed Supabase contains only demo/test data. Working tree: modified `package.json`, `supabase/.temp/cli-latest`, `test/app/api/consultations/[id]/route.test.ts`; untracked `docs/appsec/`. Repo SQL suites and `scripts/run-rls-tests.mjs` not reported modified. No DB tests run yet. | **Local integration preflight → PASS.** `APP-06` and `ACD-01` unchanged, open/P1, severity unassigned. No new vulnerability. `DEP-01` remains CLOSED. |

| 2026-12-22 (AEDT) | Copilot AppSec Agent — read-only HTTP integration preflight (owner-supplied report) | At baseline `cac0245260c869661730a27415e222be0ea5ea1c`, reported missing pinned Playwright Chromium, constrained Colima memory (2 CPUs/2 GiB), absent explicit local API target fail-closed guard, application port not explicitly bound to loopback, and persistent invite/consultation effects. No build, install, HTTP test, register edit or cleanup executed. Current checkout reportedly lacks the canonical register and `integration-test-evidence.md`; local reconciliation required before further evidence updates. | **HTTP integration execution BLOCKED pending safety prerequisites.** `ACD-01` and `APP-06` remain OPEN/P1; `DEP-01` CLOSED. No new vulnerability confirmed. |

## 7. Copilot authorization deep-dive — 2026-12-21

**Provenance and limitation:** The following is incorporated from the user-provided Copilot Agent output, `findings-log.md`, supported by `route-authorization-matrix.md`. Test outcomes and line references are **reported by Copilot and were not independently re-executed or checked against the working tree in this chat**. The reported new tests may postdate the deployed image; do not describe them as deployed runtime controls. This section updates ACD-01 and APP-06 only; APP-07–10 and AZ-02–05 remain active in the register above.

**Inventory:** Nine application pages, seven route-handler files with ten exported methods, and five Server Actions. Public paths include health, invite redemption, and authentication confirmation. Handlers separately gate sensitive API operations; student resources are scoped by authenticated owner; administrator consultation queries allow reads across owners only. Framework dispatch behavior remains untested.

### ACD-01 — route enforcement deep-dive

**Status (2026-12-21):** Source review complete; framework integration evidence pending. No unauthorized access demonstrated. Reviewed commit: `cac0245260c869661730a27415e222be0ea5ea1c`.

- **Pages and proxy — source + mock tests.** The inventory covers 9 pages, 7 route-handler files (10 exported methods) and 5 Server Actions. The proxy checks the invite before Supabase session handling; health, unlock and confirmation have explicit public paths. A missing invite normally redirects a page to the entry point or returns API 401. The entry page's onward redirect is not a fresh database check. The protected page separately verifies the user and loads the profile; its invite check is in the proxy, not the page. Action-marked requests are delegated to framework dispatch. No test in this review established that this exposes a protected page or its data. Evidence: `proxy.ts:5-23`, `lib/access-gate/constants.ts:11-17`, `lib/access-gate/proxy.ts:46-90`, `app/protected/page.tsx:8-17`; `test/lib/access-gate/proxy.test.ts:65-120`, `test/lib/access-gate/handler.test.ts:48-160`.
- **Actions and public callbacks — source + mock tests.** Sign-in, signup, reset request and password update independently require an invite; password update also requires the current Supabase user, not an action-level recovery-only check. Sign-out does not require an invite and does not revoke one. Public confirmation verifies a provider code or token before issuing auth cookies; it does not issue an invite. Evidence: `app/auth/actions.ts:19-63,78-163,165-209`, `app/auth/confirm/route.ts:10-54,56-105`; `test/app/auth/actions.test.ts:185-260,350-385`, `test/app/auth/confirm/route.test.ts:91-367`.
- **API roles and ownership — source + mock tests.** Consultation handlers check invite, verified user and stored profile role. Missing invite/user yields 401; wrong role 403; missing or unreadable profile fails closed with 500. Student list and create derive ownership from the authenticated ID; individual reads and writes constrain both IDs and return 404 for an inaccessible row. Cancellation changes status, not ownership, and does not delete. Administrators may read across owners but cannot use student mutation handlers. The demo credentials endpoint intentionally requires an invite, not an LMS login, and returns a private, no-store response. Evidence: `lib/access-gate/require-session.ts:23-52`, `lib/server/auth.ts:27-96`, `app/api/consultations/route.ts:14-38,44-96`, `app/api/consultations/[id]/route.ts:28-82,90-135`, `app/api/consultations/[id]/helpers.ts:40-85`, `app/api/admin/consultations/route.ts:8-29`, `app/api/demo-accounts/route.ts:9-28`. Tests: `test/app/api/consultations/route.test.ts:142-425`, `test/app/api/admin/route.test.ts:63-112`, `test/app/api/demo-accounts/route.test.ts:33-49`. New regressions: `test/app/api/consultations/[id]/route.test.ts:104-126` verifies administrator PATCH and DELETE each return 403 without opening a consultation query.
- **Invite expiry and revocation — source + mock tests.** Redemption anchors expiry on first use; subsequent redemption does not extend it. A cold validation checks that the visit belongs to an active, unexpired, unrevoked invite. A previously accepted pair can remain accepted in that process until the earlier of cookie expiry or one hour after validation. This is a source-backed limit, not a measured hosted delay or a confirmed policy violation. Evidence: `supabase/migrations/20260806105412_anchor_access_expiry_to_first_use.sql:123-208`, `supabase/migrations/20260902040119_validate_access_gate_sessions.sql:8-20`, `lib/access-gate/session-cache.ts:8-42,116-145`, `lib/access-gate/session-validation.ts:10-34`; `test/lib/access-gate/session-cache.test.ts:24-97`, `test/app/api/access/unlock/route.test.ts:195-291,399-482`.

**Next evidence:** Establish the required revocation deadline. In a separately approved disposable environment, record cold/warm invite decisions, page versus action dispatch, confirmation cookie handoff, and generated/unsupported method responses. Existing container scenarios already cover two-student isolation, reciprocal role denials and cancellation readback (`scripts/container-tests/run-container-tests.mjs:196-238,316-449,460-578`); obtain execution results rather than treating test definitions as passes.

### APP-06 — Supabase authorization deep-dive

**Status (2026-12-21):** Source boundary documented; effective hosted settings and grants unverified. No cross-user read, write or role escalation demonstrated.

- **Session identity — source + mock tests.** The web clients use a publishable key with request cookies, not the invite operator's credentials. The proxy calls `getClaims()`; the application resolves `getUser()` and queries the user's own profile for role. The local Auth config specifies 3600-second JWT expiry, refresh rotation, a 10-second reuse interval, a 12-hour timebox and 8-hour idle timeout. These are separate from invite expiry; logout is not evidence that an issued access token is immediately invalid everywhere. Evidence: `lib/supabase/server.ts:16-83`, `lib/supabase/proxy.ts:28-89`, `lib/supabase/cookies.ts:6-11`, `lib/server/auth.ts:43-72`, `scripts/create-access-invite.mjs:194-209`, `supabase/config.toml:180-191,290-295`; `test/lib/server/auth.test.ts:51-163`.
- **Role, row and column restrictions — migration source; SQL assertions inspected, not run.** Signup creates a student profile; authenticated users have own-profile SELECT, not role writes. Consultation SELECT permits owner or admin; INSERT/UPDATE require student role and matching owner. Only specified columns are writable, there is no authenticated physical DELETE grant, and the database trigger enforces lifecycle. Evidence: `supabase/migrations/20260711094235_init_profiles_and_consultations.sql:60-82`, `supabase/migrations/20260712172000_harden_function_search_path_and_execute_privileges.sql:1-9`, `supabase/migrations/20260712120500_enable_rls_and_policies.sql:26-34`, `supabase/migrations/20260802031446_enforce_role_based_consultation_access.sql:1-63`, `supabase/migrations/20261010083800_harden_table_privileges_against_non_rls_operations.sql:37-54`, `supabase/migrations/20260906090000_prevent_completed_consultation_rescheduling.sql:7-30`; `supabase/tests/rls_checks.sql:29-141,199-247,297-459,494-545`.
- **Invite boundary — migration/config source; hosted applicability unresolved.** Anonymous and authenticated DB roles have no direct invite/visit table grants but may execute the narrowly scoped redemption and validation functions. Neither grants a user identity. Consultation policies use DB identity and role, **not** the Next.js invite cookie. Local config exposes the public schema and permits signup. These facts do not establish hosted reachability, policy drift or unauthorized data access. Evidence: `supabase/migrations/20260806105412_anchor_access_expiry_to_first_use.sql:97-107,192-215`, `supabase/migrations/20260902040119_validate_access_gate_sessions.sql:1-26`, `supabase/migrations/20261010083800_harden_table_privileges_against_non_rls_operations.sql:66-75`, `supabase/config.toml:13,191,236`; `supabase/tests/access_gate_checks.sql:20-142,322-334,393-465,556-595`.

**Next evidence:** Obtain owner-provided, sanitized effective grants, RLS policies, exposed schemas, Auth session/signup settings and gateway configuration; clarify whether the invite is intended to govern only the app or also provider access. Correlate route denials with database outcomes for two fixture students and a read-only admin in a disposable migrated database. Record refresh, logout and recovery-expiry outcomes separately from invite revocation.

### Reported local test execution

Copilot reports **209 passing tests in 21 files**, plus passing formatting, lint and type checks. New parameterized regression tests reportedly assert administrators receive `403` on student-only consultation PATCH and DELETE without opening the database client. These are in-process/mock results, **not** confirmation of production, hosted Supabase policies, or Next.js framework-generated method behavior. SQL suites and existing container test scenarios were inspected but not run. See the route authorization matrix's evidence table for uncovered cases.

**Unchanged open investigations:** APP-07 demo identities; APP-08 cached invite revocation up to one hour; APP-09 process-local rate limiter and replica configuration; APP-10 same-site CSRF request integrity; AZ-02 cross-workload write scope; AZ-03 privileged principals; AZ-04 audit telemetry; AZ-05 public-network exposure (context only). Maintain each until specifically evidenced and adjudicated.

## 8. Maintenance protocol for Copilot Agent and subsequent reviews

1. **Read this file before assessment work.** Use this as the canonical status ledger; preserve stable finding IDs.
2. **Before adding a finding**, state the exact file and line range, change/commit, relevant control/security contract and whether the evidence is source, test, production, or secondary.
3. **Update in place** when evidence changes a status; include the transition and proof in the change history instead of deleting prior uncertainty. Do not silently recategorize investigation leads as validated vulnerabilities.
4. **For any finding**, add affected asset, threat/precondition, actual vs expected outcome, likelihood/impact methodology (only if justified), mitigation, owner/decision, test, and retest status as known; mark unknown fields explicitly.
5. **Do not edit production config or permissions, run active scans, execute destructive database operations, or probe production endpoints** without explicit owner approval and bounded test scope. Default to offline static review and read-only inspection.
6. **Do not reproduce secrets** or even sample production cookies/passwords in the log. Redact all identifiers not needed for reproduction.
7. Keep ancillary matrices and assessment report synchronized with validated changes, but do not overwrite original historical evidence or claim it was freshly verified.

## 9. Local integration preflight — 2026-12-22 (AEDT)

**Scope/evidence classification:** Static inspection of `HANDOFF.md`, the reconciled findings log, route authorization matrix, and the supplied Git bundle (`main` at `cac0245260c869661730a27415e222be0ea5ea1c`). This is **source/script review only**, not an observed local database or HTTP result. The owner's current local working tree may differ.

- `scripts/run-rls-tests.mjs`: reads `supabase/tests/rls_checks.sql`, `validation_checks.sql`, `access_gate_checks.sql` and pipes them, one at a time, through `docker exec -i` into the container set by `SUPABASE_DB_CONTAINER` (default `supabase_db_access-control-demo`), with `psql -v ON_ERROR_STOP=1 -U postgres -d postgres`. Its database target can be overridden by environment variable; confirm it before executing.
- Each of the three SQL files begins a transaction and ends with `ROLLBACK`; no top-level `COMMIT` was found. The suites **perform writes and privilege-negative operations**, including attempted `TRUNCATE`, but their ordinary SQL database changes should be transactionally reverted. This does not prove the same behaviour for altered local scripts or hypothetical external side effects.
- `scripts/container-tests/run-container-tests.mjs`: requires separate stage access-gate secrets, obtains local Supabase settings through `npx --yes supabase@2.110.0` by default (may download that version), creates a stage invite using a privileged key, builds an `linux/amd64` container, starts it on port `3100`, runs HTTP and browser checks, signs in seeded users, makes persistent consultation mutations, and invokes force-removal of container `access-control-demo-stage` before and after. No explicit database-fixture cleanup was observed. **Do not execute before checking the live working tree, disposable fixtures, port/container collision, host addresses and CLI compatibility.**
- No tests executed in this continuation. Next checkpoint: user-provided, sanitized local context/stack/working-tree state; subsequent explicit review before SQL execution.

**Status disposition:** `ACD-01` and `APP-06` stay open with priority `P1`, severity unassigned and integration validation pending. `APP-07`–`APP-10`, `AZ-02`–`AZ-05` retain their prior status. `DEP-01` remains CLOSED; production provenance is not being re-evaluated.

## 10. Local PostgreSQL/RLS integration execution — 2026-12-22 (AEDT)

**Author/evidence provenance:** ChatGPT assessment continuation, using the application owner's pasted local terminal transcript. Execution was performed by the owner, **not** by ChatGPT. The transcript is recorded in summarized, sanitized form in `docs/appsec/integration-test-evidence.md` §7. Exact execution time was not supplied. Working-tree/source baseline was confirmed earlier at `cac0245260c869661730a27415e222be0ea5ea1c`; no new source revision was supplied at this checkpoint. No production/hosted resource was tested.

**Action:** Reviewed the supplied execution output of `SUPABASE_DB_CONTAINER=supabase_db_access-control-demo node scripts/run-rls-tests.mjs`, previously approved for a disposable local Supabase database using Colima. Three SQL files ran against the local PostgreSQL container. Each output shows `BEGIN` followed by `ROLLBACK`; runner exit code was **0**.

| Suite                                   | Observed execution result                                                                                                                                                                                                                                          | Evidence class                                  |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| `supabase/tests/rls_checks.sql`         | 7 numbered test blocks passed; confirmed policy presence, effective RLS and grants, denied TRUNCATE, own-row visibility, constrained student mutation/lifecycle and admin write denial                                                                             | Owner-supplied **local PostgreSQL integration** |
| `supabase/tests/validation_checks.sql`  | 4 numbered test blocks passed; accepted maximum allowed text values and rejected oversized first name, last name and consultation reason                                                                                                                           | Owner-supplied **local PostgreSQL integration** |
| `supabase/tests/access_gate_checks.sql` | 7 **actually numbered** blocks (1–5, 7–8) executed successfully, verifying schema/grants, invite constraints, privileged invite creation, invalid/expired/revoked redemption denial, non-sliding expiry on re-entry, session validity and direct table-read denial | Owner-supplied **local PostgreSQL integration** |

**Test-reporting quality discrepancy:** The access-gate script's progress messages skip check 6 and use inconsistent denominators (`1/6` … `5/6`, `7/7`, `8/8`). The final line hard-codes `ALL 8 CHECKS PASSED`, although source inspection shows only **seven top-level `DO` test blocks** with `PASS` notices. The complete set is therefore **18 numbered test blocks** (7 + 4 + 7), each containing potentially multiple assertions. This is a test-label/summary defect, **not a demonstrated authorization defect**. Do not claim eight distinct access-gate blocks passed until the suite is corrected and rerun. No source changes performed.

**APP-06 status transition:** `P1 / OPEN; source-mapped, local PostgreSQL enforcement validated for tested boundaries`. The previous 'SQL assertions not executed' statement remains preserved as historical, **superseded for local SQL only** by this dated entry. No improper read/write or escalation was demonstrated. This does **not** validate real Supabase Auth/JWT verification, PostgREST request context, the Next.js gate, or hosted/production Supabase migration/config parity; these stay open. **Security vulnerability severity remains unassigned.**

**ACD-01 status:** Unchanged: `P1 / OPEN; HTTP/framework integration pending`. The SQL success does not verify route, proxy or Server Action enforcement.

**Unchanged:** APP-07, APP-08, APP-09, APP-10, AZ-02, AZ-03, AZ-04 and AZ-05 preserve their previous investigative statuses and histories. `DEP-01` remains **CLOSED**, with no re-investigation of deployment provenance.

**Next step — pre-execution review, not yet run:** Inspect collisions for a uniquely named local test container, host port and image; check local auth/demo fixtures, test secret availability and Docker/Colima resource capacity; then review/authorize the existing `scripts/container-tests/run-container-tests.mjs` before running local Next.js framework/HTTP integration. The script creates a persistent invite and consultation record, force-removes its selected container name and may download its pinned Supabase CLI. It does not automatically clean up database fixtures. The container integration tests are **not yet executed**.

## 11. HTTP/container integration preflight review — 2026-12-22 (AEDT)

**Evidence class:** Copilot AppSec Agent _read-only_ pre-execution report supplied by repository owner, based on the current local checkout at `cac0245260c869661730a27415e222be0ea5ea1c`. Assessment reviewed the corresponding runner source from the attached bundle, not the live workstation. No HTTP integration requests, Docker builds, browser installation, Colima resizing, database writes, cleanup, or hosted changes were executed in this phase.

**Readiness:** **BLOCKED for HTTP execution**. (1) Pinned Playwright 1.62.1 Chromium/headless-shell assets were reportedly absent. (2) Colima allocates 2 CPU / 2 GiB with nine local Supabase containers running and an AMD64 image build on ARM64; insufficient headroom is a risk, not an observed build failure. (3) Runner takes `API_URL` from Supabase CLI and uses a service-role key without strictly validating that the URL is the expected `http://127.0.0.1:54321` before creating a persistent invite. (4) Docker `--publish` uses `${hostPort}:3000` instead of explicit `127.0.0.1:${hostPort}:3000`; local client URL alone does not limit binding. (5) Default early `docker rm --force` can remove any container matching the configured name.

**Persistence and confidentiality review:** Runner creates an invite before image build, then on a successful path redeems it, records a visit, opens three real Supabase authentication sessions, and creates/completes/cancels one consultation; fixtures are not automatically rolled back or deleted. Potential failure-path output includes container logs and child-process errors that may contain credentials; raw logs must not be committed as evidence. Host side CLI may download dependencies; Playwright installation would change local browser cache.

**Documentation location discrepancy:** Copilot reports `docs/appsec/findings-log.md` and `docs/appsec/integration-test-evidence.md` absent in the live working tree, while `docs/appsec/appsec-findings-log-reconciled.md` and the authorization matrix exist there. These canonical files **exist in this generated evidence package**, which is not installed in the owner's checkout. The owner/agent must compare and merge the complete reconciled history and newer entries into `docs/appsec/` without blind overwrite; until then the repository's canonical continuity remains incomplete.

**Required before requesting approval to execute:** Verify local API origin and Colima context in fail-closed code before privileged operations; refuse Docker container/image collisions instead of removing pre-existing resources; bind application published port to loopback; minimize credential-bearing subprocess outputs; plan/use dedicated identifiers; install pinned Playwright browser only with owner approval; confirm Colima memory or secure an acceptable low-memory contingency; and place invite creation after build/health prerequisites where feasible. Review all runner changes before running.

**Scope remaining:** HTTP tests would exercise invite gating, authenticated student/admin HTTP routes, student ownership, and consultation lifecycle. They would **not** independently validate actual Server Action transport, HEAD/OPTIONS responses, CSRF/cross-origin integrity, or direct real JWT/PostgREST authorization. No open finding can yet be closed on this report.

**Disposition:** `ACD-01` OPEN/P1, real framework/HTTP execution pending; `APP-06` OPEN/P1 with previously verified local SQL controls unchanged; `APP-07`–`APP-10` and `AZ-02`–`AZ-05` unchanged; `DEP-01` CLOSED. No new vulnerability classification, no hosted claim.

## 12. Phase 2B reconciliation and runner review — 2026-12-22 (AEDT)

`docs/appsec/findings-log.md` is the authoritative register. The owner's three-file assessment package is present in this checkout. Comparison with `appsec-findings-log-reconciled.md` found the historical text intact apart from the updated date header; the newer register adds dated evidence and status transitions. The older file remains an unchanged snapshot. The SQL result in §10 is owner-supplied local integration evidence, not a rerun.

**HTTP: BLOCKED / NOT EXECUTED.** The local runner safety patch is source evidence only. No observed HTTP statuses or integration exit code exist for this phase. Browser availability, Colima capacity and owner approval remain execution prerequisites. No finding status changed.

## 13. Independent Phase 2B patch review — 2026-12-22 (AEDT)

**Evidence provenance:** Independently inspected owner-uploaded `appsec-phase2b-review.zip`, containing a Git patch, the 15-case mocked safety-test source, this canonical register, integration evidence, and the preserved historical register. Applied the patch successfully against a separate local checkout of the supplied Git bundle at commit `cac0245260c869661730a27415e222be0ea5ea1c`, then ran `node --check` on five patched `.mjs` files and `git diff --check`; these static checks passed. Did **not** execute unit tests, Docker builds, local HTTP requests, database writes, or any hosted operations. Copilot's claimed 15 passing safety tests remain **agent-reported**, not independently rerun.

**Decision:** **CONDITIONAL — HTTP integration remains BLOCKED/NOT EXECUTED.** The patch adds origin validation before privileged invite creation, loopback-only port publishing, dedicated resource-collision checks, container cleanup by created ID, deferred fixture writes, and suppressed secret-bearing raw diagnostics. These are source-level improvements, not observed integration behavior.

**Corrections / reviews required:**

1. `scripts/container-tests/docker.mjs:38–57` assumes `~/.colima/default/docker.sock`. The owner's earlier `colima status` reported `unix:///Volumes/NetacSSD/colima/default/docker.sock`. Confirm the actual context endpoint read-only and update validation to accommodate the explicitly trusted local Colima Unix socket without accepting remote endpoints. A path mismatch is likely to block legitimate execution.
2. `run-container-tests.mjs` specifies `docker build --builder colima`, while the runner does not independently verify the builder driver's endpoint. A named Buildx builder can be absent or use a remote daemon. Inspect `docker buildx ls` and `docker buildx inspect colima` without `--bootstrap`, then bind or default the build to the verified local Docker daemon.
3. The existing `.github/workflows/container-stage.yml` uses `ubuntu-latest`, Supabase CLI `2.114.0`, unspecified dedicated resource names, and the former success text. The patched runner requires a local Colima daemon, CLI `2.111.0` and explicit appsec names, and no longer emits the expected success marker. Preserve CI compatibility before merging the patch into the shared runner; prefer separating local-only guardrails.
4. Add positive safety tests for a legitimate custom Colima socket and a locally bound builder. Existing mocked tests verify several rejection cases but do not establish the real daemon/build path.
5. Confirm the pinned Playwright browser is installed, the CLI package can be resolved in the offline npm cache, and Colima has sufficient memory before a Docker build. All require separate approval before environment modifications.

**Residual evidence limitation:** The negative cross-student HTTP PATCH expectation is `404`, but the runner does not reread the foreign target after rejection to independently prove it was unchanged. A further negative-side-effect assertion would strengthen the integration evidence. Remaining direct JWT/PostgREST, Server Action dispatch, unsupported-method and request-integrity tests are not covered by this container run.

**Disposition:** ACD-01 OPEN/P1 with HTTP integration pending; APP-06 OPEN/P1 with tested local PostgreSQL enforcement validated but JWT/PostgREST and hosted behavior unresolved. APP-07–APP-10 and AZ-02–AZ-05 unchanged. DEP-01 remains CLOSED. No exploitable vulnerability has been demonstrated by this review; no severity assigned. No deployment provenance investigation reopened.

## 14. Phase 2C response to independent review — 2026-12-22 (AEDT)

Copilot checked the three runner blockers in `INDEPENDENT-REVIEW.md` against the working tree at baseline `cac0245`. Docker context and Colima profile agree on the custom Unix socket. With Docker explicitly bound to that socket, Buildx's built-in `default` builder has one running local `docker` node. The Ubuntu workflow contract was checked in source and with a mocked hosted-runner configuration; the workflow was neither edited nor run. The runner now checks the owner's view of the entire target row after the expected cross-student denial. See `integration-test-evidence.md` §12 for commands, results and prerequisites.

**Decision: ready for owner review of the patch; HTTP execution BLOCKED / NOT EXECUTED.** The 39 passing isolated safety cases establish runner behavior under mocks, not application authorization. `APP-06` remains **OPEN/P1** with the owner-supplied local SQL evidence in §10; `ACD-01` remains **OPEN/P1** pending real HTTP testing; `DEP-01` remains **CLOSED**. No finding IDs, classifications or other dispositions changed. The independent decision in §13 and the earlier reconciled snapshot are historical records, not authorization to execute.

## 15. Independent Phase 2C source review — 2026-12-22 (AEDT)

**Evidence type:** Independent offline review of owner-uploaded `appsec-phase2c-review.zip`, grounded in the submitted source and documentation. Full review: `INDEPENDENT-PHASE2C-REVIEW.md`. No application HTTP integration, Docker build, Supabase database operation, Playwright installation, Colima change or hosted operation was performed.

**Observed:** The revised runner enforces a verified local Colima socket/builder, exact local Supabase origin, dedicated resource collision checks, loopback port binding, a post-denial owner-readback assertion, sanitized HTTP status evidence and cleanup by run-owned container ID. Hosted Ubuntu workflow defaults and expected success marker are present in source. All six supplied `.mjs` modules passed independent `node --check`; the tracked patch applied cleanly to a fresh `cac0245` checkout and passed whitespace validation. Copilot's reported 39/39 isolated safety tests were not independently rerun. The original register history remains preserved.

**Residual prerequisites:** Playwright's pinned browser not installed; Supabase CLI 2.111.0 not in the reported offline npm cache; 2 CPU/2 GiB Colima VM may be undersized. A newly added untracked `stage-target.mjs` is absent from the tracked diff and must be included in any future commit. Docker/Buildx and GitHub Actions execution have not been independently exercised; persistent local fixtures/build cache and interrupted-run residue remain possible.

**Decision:** CONDITIONAL GO for separately approved _environment preparation_, **not** for HTTP integration execution. `ACD-01` OPEN/P1; `APP-06` OPEN/P1 with previous local SQL evidence unchanged; `DEP-01` CLOSED. No validated vulnerability or severity change. Obtain another explicit authorization after prerequisites and fresh read-only preflight, before producing test fixtures.

## 16. Phase 2D-1 read-only environment preflight — 2026-12-22 (AEDT)

**Evidence classification:** Current command results and source observations reported by Copilot, independently reviewed for documentation reconciliation and preparation planning only. The reviewer authorized **GO for documentation reconciliation and preparation planning only**, not builds or HTTP execution.

**Repository continuity:** HEAD remained `cac0245260c869661730a27415e222be0ea5ea1c`. Tracked modifications were `.dockerignore`, `package.json`, five existing `scripts/container-tests/*.mjs` modules, `supabase/.temp/cli-latest`, and `test/app/api/consultations/[id]/route.test.ts`. Untracked assessment files were the five documents in `docs/appsec/`, `scripts/container-tests/stage-target.mjs`, and `test/scripts/container-runner-safety.test.ts`; the latter two were not staged. All established finding IDs and dated historical entries remained present.

**Copilot-reported read-only observations:**

- Docker context `colima` and the default Colima profile agreed on `unix:///Volumes/NetacSSD/colima/default/docker.sock`. With Docker pinned to that socket, Buildx `default` reported one running local node with driver `docker`. Colima reported **4 CPUs, 2.5 GiB RAM and 100 GiB disk**; these current values supersede earlier point-in-time capacity observations only.
- The expected nine local Supabase containers were running. Gateway port `54321` was published on wildcard IPv4 and IPv6 addresses; external reachability was not established. Source inspection found the runner still enforces exactly `http://127.0.0.1:54321` before privileged fixture operations.
- Playwright `1.62.1` and its matching Chromium executable were present; launch readiness was not tested. npm cache entries for `supabase@2.111.0` were present.
- Test-only gate secrets were present in `.env.local` at sufficient length and were not disclosed. The current shell did not have the required variables exported.
- No dedicated container, image carrying the appsec-stage label, or port `3110` collision was observed. Existing Buildx cache was present, but its ownership was not established and no cleanup was performed.
- Copilot's source inspection found all six Phase 2C safeguards source-present: fail-closed local Docker/builder selection, exact Supabase origin validation, collision refusal, loopback-only application publication, delayed invite creation with created-ID cleanup, and post-denial owner readback. Ubuntu CI defaults and the success marker also remained present in source.

**Owner-confirmed follow-up:** The owner subsequently confirmed `supabase@2.111.0` CLI availability. This report contains no independently captured offline command output or exit code for that confirmation.

No assessment test, build, database mutation, infrastructure change, dependency installation, secret export or HTTP request was performed during this preflight. HTTP integration remains **BLOCKED / NOT EXECUTED** and requires a fresh preflight and separate owner approval. `ACD-01` remains **OPEN/P1**; `APP-06` remains **OPEN/P1** with completed local PostgreSQL control verification; `DEP-01` remains **CLOSED**. No new vulnerability classification was established.

## 17. Phase 2D Colima RAM increase verification and historical-patch restoration — 2026-12-22 (AEDT)

**Evidence classification:** Read-only command output collected after the owner-initiated Colima RAM increase, plus application of `appsec-phase2d-history-preservation.patch` to restore the complete reference Phase 2C records (§15 above and `integration-test-evidence.md` §13). No staging, commits, Docker builds, installs, resets, SQL queries or HTTP requests were performed.

- **Historical restoration:** `git apply --check --verbose` and `git apply --verbose` applied the patch cleanly (exit 0) to `docs/appsec/findings-log.md` §15 and `docs/appsec/integration-test-evidence.md` §13. Prior §16 / §14 Phase 2D-1 records and all original finding IDs (`ACD-01`, `APP-06`–`APP-10`, `AZ-02`–`AZ-05`, `DEP-01`) remain intact. Note: the restored Phase 2C entries cite `INDEPENDENT-PHASE2C-REVIEW.md`, which is not present in `docs/appsec/`.
- **Colima capacity and socket (read-only):** `colima status --profile default --json` and `colima list --json` (both exit 0) confirm profile `default` is `Running` with **4 CPUs, 4 GiB RAM (`4294967296` bytes) and 100 GiB disk (`107374182400` bytes)**, `runtime: docker`, `aarch64`, and socket `unix:///Volumes/NetacSSD/colima/default/docker.sock`. `docker context show` returned `colima` and `docker context inspect colima` returned the matching socket. `docker --host unix:///Volumes/NetacSSD/colima/default/docker.sock info` (exit 0) reported `ncpu=4` and `mem_bytes=4094013440` (~3.81 GiB visible to the Linux VM). Host-pinned `docker buildx inspect default` (exit 0, no `--bootstrap`) reported one running `docker`-driver node on endpoint `default` (BuildKit `v0.30.0`, hostname `colima`).
- **Supabase container recovery:** All nine local Supabase containers reported `Up 10 minutes`. `docker inspect` (exit 0) confirmed `status=running` and `health=healthy` for `supabase_db_access-control-demo` (`0.0.0.0:54322->5432/tcp`, `[::]:54322->5432/tcp`), `supabase_kong_access-control-demo` (`0.0.0.0:54321->8000/tcp`, `[::]:54321->8000/tcp`) and `supabase_auth_access-control-demo`; `supabase_rest_access-control-demo` reported `status=running` with `health=none` (no container healthcheck defined). The remaining five containers (`studio`, `pg_meta`, `storage`, `realtime`, `inbucket`) reported `Up 10 minutes (healthy)`. Health evidence is Docker healthcheck state only; no HTTP or SQL probe was executed.
- **Historical continuity:** Phase 2D-1 (§16) remains unmodified as the point-in-time 2.5 GiB preflight record.

HTTP integration remains **BLOCKED / NOT EXECUTED**. `ACD-01` remains **OPEN/P1**; `APP-06` remains **OPEN/P1** with completed local PostgreSQL verification; `DEP-01` remains **CLOSED**. No finding status, priority or severity changed.

## 18. Phase 2D preparation completion — 2026-12-23 (AEDT)

**Milestone:** Phase 2D preparation completed; HTTP execution separately authorized but not yet performed.

**Source and evidence:** Approved source SHA `f429ff719f6180466e0e8e4ee775b07358ba6243` in the clean detached worktree `/tmp/acd-appsec-f429ff7`. The repository owner supplied the three successful preparation results and explicitly authorized a later single local HTTP integration attempt. No HTTP request, build, fixture creation or container execution was performed by these preparation checks.

| Preparation check                               | Observed exit code | Evidence and result                                                                                                                                                                           |
| ----------------------------------------------- | -----------------: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clean detached worktree and dependency linkage  |                `0` | Detached worktree revision matched the approved SHA; tracked and untracked source files were clean; `node_modules` was a symlink resolving to the existing main-repository dependencies       |
| Pinned Playwright browser readiness             |                `0` | Playwright `1.62.1` launched and closed Chromium successfully                                                                                                                                 |
| Offline Supabase CLI and local-target readiness |                `0` | `supabase@2.111.0` executed successfully from the existing offline cache; the local API origin `http://127.0.0.1:54321` and required key presence were confirmed without recording key values |

**Expected residual artifacts:** The clean detached worktree and its dependency symlink remain; existing Playwright and npm cache entries remain. No Phase 2D preparation container, application image, invite, session, consultation, build output or cleanup action was created by these checks. The main repository's pre-existing `package.json` and `supabase/.temp/cli-latest` modifications were not changed.

`ACD-01` remains **OPEN/P1**; `APP-06` remains **OPEN/P1**; `DEP-01` remains **CLOSED**. All other investigations and dispositions remain unchanged. No vulnerability, severity or finding-status transition was established.

## 19. Phase 2D preflight interruption and credential-handling recovery — 2026-12-23 (AEDT)

**Process milestone:** The previously authorized local HTTP attempt remained **BLOCKED — NOT EXECUTED**. During the original preparation check, development credential material from the local Supabase CLI appeared in the Copilot terminal transcript because the installed output format bypassed an expected redaction pattern. The owner identified those values as development/demo credentials. No HTTP runner invocation, image build, container creation, browser smoke, fixture creation/mutation or application authorization observation occurred, and no external compromise or application vulnerability is inferred.

**Recovery evidence:** The reviewed `getSupabaseEnvironment({ cliVersion, dockerHost })` helper in `/tmp/acd-appsec-f429ff7/scripts/container-tests/supabase.mjs` matched the approved checkpoint byte-for-byte (comparison exit `0`). Its single authorized read-only execution verified exact API origin `http://127.0.0.1:54321` and required key presence in memory, printed no credential values or raw exception details, and exited `0` with the fixed PASS message. The detached worktree remained at `f429ff719f6180466e0e8e4ee775b07358ba6243` and clean.

The current `/tmp/acd-appsec-f429ff7` worktree remains unchanged and valid for the checkpoint. Future assessment worktrees will use `/Volumes/NetacSSD/code/.appsec-worktrees/<descriptive-worktree-name>/`; this convention is not authorization to create that directory or another worktree.

Supabase host ports remain wildcard-bound, and trusted/isolated network status has not been established. The HTTP attempt therefore remains conditional and unexecuted. `ACD-01` remains **OPEN/P1**; `APP-06` remains **OPEN/P1**; `APP-07`–`APP-10`, `AZ-02`–`AZ-05` are unchanged; `DEP-01` remains **CLOSED**. No new finding or severity was added.

## 20. Phase 2D preflight stop milestone — 2026-12-23 (AEDT)

The owner confirmed isolated private networking, satisfying the previously outstanding network condition. A single fail-closed preflight was then performed for the approved clean detached worktree at `f429ff719f6180466e0e8e4ee775b07358ba6243`, but it exited `1` before `scripts/container-tests/run-container-tests.mjs` was invoked: under the approved launcher-equivalent allowlisted environment, `docker context show` returned `default` while the reviewed target guard required `colima`. Read-only follow-up found no dedicated container, image/tag/label or `127.0.0.1:3110` listener.

No HTTP, browser, authentication, authorization, ownership, mutation or cleanup assertion was executed; no application resource or fixture was created. The runner, launcher, fixtures and configuration were not modified, and no retry was performed. This milestone does not establish an application vulnerability or validate an authorization control. `ACD-01` remains **OPEN/P1**; `APP-06` remains **OPEN/P1**; `DEP-01` remains **CLOSED**; all other investigations and severities remain unchanged pending independent AppSec review.

## 21. Phase 2D corrected-launcher HTTP execution — 2026-12-23 (AEDT)

The Docker-context-only launcher correction passed: `docker context show` returned `colima` and its endpoint matched the approved socket after omitting `DOCKER_HOST`. The unchanged runner then executed once. Access-gate denials, stage invite creation/redemption, invited login, application/Auth health and browser smoke passed. The authentication stage failed because `GET /protected` with a valid gate cookie but no login expected `307` and returned no HTTP response.

Owned-container cleanup passed; no container or `127.0.0.1:3110` listener remained. One stage-labelled image and one newly created `Container stage integration` invite remain; no consultation fixture was created. No authenticated role, ownership, mutation or administrator-readback scenario was reached, and no retry or cleanup bypass occurred. Launcher/runner exit was `1`; the success marker was absent. This evidence does not establish a vulnerability or change `ACD-01`, `APP-06`, `DEP-01` or any other finding disposition.

## 22. Phase 2D successful diagnostic HTTP checkpoint — 2026-12-23 (AEDT)

One owner-authorized diagnostic run used an isolated worktree derived from `f429ff719f6180466e0e8e4ee775b07358ba6243` and changed only the container runner's request-timeout behavior: the 5-second default was retained, a 20-second override was applied only to `Invite without login`, and request failures gained sanitized category plus elapsed-time reporting. The corrected launcher selected `colima`, verified its approved socket, and enforced the exact two-file source diff.

All existing local HTTP stages passed: health, access-gate denial/redemption, browser smoke, authenticated student/admin pages, ownership-scoped lists, role boundaries, cross-student `404` with unchanged owner readback, create/complete/cancel/repeated-cancel lifecycle, and administrator readback. Runner and launcher exited `0`, the success marker was present, and the run-owned container was removed. One stage-labelled image and one newly created invite remained; the consultation remained `cancelled`, and no cleanup or retry beyond runner-owned behavior occurred.

`ACD-01` remains **OPEN/P1** because this checkpoint validates only the defined local scope and does not cover hosted hostnames, broader Server Actions, direct JWT/PostgREST, CSRF or all route combinations. `APP-06` remains **OPEN/P1**; `DEP-01` remains **CLOSED**; all other IDs and historical entries are preserved unchanged.

## 23. Phase 2D credential-preflight recovery re-verification — 2026-12-23 (AEDT)

The frozen `/tmp/acd-appsec-f429ff7` worktree remained clean at `f429ff719f6180466e0e8e4ee775b07358ba6243`, and its `scripts/container-tests/supabase.mjs` matched the reviewed checkpoint byte-for-byte. The single authorized in-memory call to `getSupabaseEnvironment({ cliVersion: '2.111.0', dockerHost: 'unix:///Volumes/NetacSSD/colima/default/docker.sock' })` verified the exact local API origin and required key presence, exited `0`, and printed only the fixed PASS result. No credential value or raw CLI output appeared in the new result or documentation.

This was a preparation-only recovery check: no HTTP suite, build, container, browser, fixture mutation, hosted operation or cleanup occurred. The future isolated-worktree convention remains `/Volumes/NetacSSD/code/.appsec-worktrees/<descriptive-worktree-name>/`; the existing frozen worktree was not moved, recreated, deleted or unregistered. The task did not create or alter that directory.

`ACD-01` remains **OPEN/P1**; `APP-06` remains **OPEN/P1**; `APP-07`–`APP-10`, `AZ-02`–`AZ-05` are unchanged; `DEP-01` remains **CLOSED**. The credential-output incident remains a test-preparation handling issue, not a vulnerability or severity assignment. See `integration-test-evidence.md` §22.

## 24. Phase 3 Server Action framework milestone — 2026-12-23 (AEDT)

Focused assessment at checkpoint `46dfda57cb40f4d29740b0dc584408f749224665` tested `signInAction`, `signUpAction`, `requestPasswordResetAction`, `updatePasswordAction` and `signOutAction` through genuine production Next.js Server Action requests. Fifteen actor/invitation/authentication cases passed: missing and tampered invitation states produced framework action redirects without reaching the protected operation or mutating authentication cookies; valid-invite/no-auth cases produced only safe validation or unauthenticated-session outcomes; one existing synthetic student login reached `/protected`; and intentional no-invitation sign-out cleared the session, after which the protected page returned `307`.

`ACD-01` remains **OPEN/P1** because this is local evidence for the defined actions, not hosted or complete route/method coverage. No new vulnerability was validated and no severity was assigned. `APP-06`, `DEP-01` and all other dispositions remain unchanged. Test execution and limitations are recorded in `integration-test-evidence.md` §23.

## 25. Phase 4 evidence integration and impact checkpoint — 2026-12-24 (AEDT)

**Evidence:** At assessment commit `9433dca9881b100e1d40b0236d88abf43944420f`, the Phase 4 APP-06 primary and independent-repeat transcripts each completed 32 cases: 30 controls passed and `INV-01`/`INV-02` confirmed uninvited Auth signup plus own-row PostgREST creation with a genuine student JWT. A focused Next.js transcript then confirmed that the resulting identity could obtain an authenticated Supabase session and render `/protected` through a forged `Next-Action` GET, while the normal no-header request remained denied. The final impact report broadened the page check to six invitation-gated authentication pages and reproduced the protected-page behavior twice. Protected consultation/admin/demo APIs returned `401`, did not expose records or demo credentials, and showed no state change. The sanitized inventory and verified hashes are in `docs/appsec/evidence/phase4-app06/phase4-findings-integration.md`; original transcripts, manifests and harnesses remain outside this proposed tracked diff.

**Classification:** APP-06 is a confirmed local **MEDIUM** provider-plane invitation bypass. ACD-01 is a confirmed local **LOW** standalone forged-header page invitation bypass. Their exploit chains combine to let an uninvited caller create a provider identity, activate it as a student and render the protected workspace shell, but the demonstrated impact remains actor-scoped: no cross-user data, administrator authority, demo credential, protected Next.js API read, or mutation was established.

**Provenance:** The original Phase 4 evidence manifests and the final impact archive's internal manifests verified. The portable archive SHA-256 is `103cd81499dd406d8c4aca6791081353381d959640a81c16b4cdeb7ffddccfac`, matching the supplied value. A previously reported untracked `phase4-app06.zip` was not present in the verified local search and was not deleted, recreated or substituted.

**Disposition:** ACD-01 remains **OPEN/P1**, APP-06 remains **OPEN/P1**, and DEP-01 remains **CLOSED**. P1 is investigation/remediation priority, not severity. APP-07–APP-10, AZ-02–AZ-05 and all prior dated entries are unchanged. No application or test source was modified, no matrix was rerun and no hosted target was tested.

## 26. 27 December evidence reconciliation — 2026-12-27 (AEDT)

**Purpose:** Reconcile the accepted 27 December owner reports with the existing Phase 4 findings without replacing the original execution records. The verbatim owner reports are retained at:

- [`appendices/ACD-01_APP-06_Isolated-Impact_and_Vulnerability-Chain_Report_2026-12-27.md`](appendices/ACD-01_APP-06_Isolated-Impact_and_Vulnerability-Chain_Report_2026-12-27.md)
- [`appendices/ACD-01_APP-06_Vulnerability-Flow_Diagrams_2026-12-27.md`](appendices/ACD-01_APP-06_Vulnerability-Flow_Diagrams_2026-12-27.md)

**Evidence grades:** `[CURRENT]` identifies the directly recorded 27 December observations; `[HISTORICAL]` identifies accepted earlier local observations; `[SOURCE]` identifies archived-source corroboration; `[INFERENCE]` identifies a component-supported chain that was not freshly executed end-to-end.

### APP-06 — MEDIUM, OPEN/P1

- **[HISTORICAL] INV-01:** Direct local Supabase Auth signup provisioned an uninvited Auth account and the associated `student` profile outside the application's invitation-first signup action.
- **[HISTORICAL] INV-02:** After normal confirmation and sign-in prerequisites, the resulting genuine student JWT successfully created an actor-owned consultation through direct Supabase PostgREST (`201`). A cross-user read attempt returned `200 []`, not another user's record.
- Normal confirmation/sign-in remained prerequisites. Account provisioning did not mint a valid application `access_gate` invitation session.
- The direct PostgREST result and the protected Next.js consultation APIs are separate authorization surfaces. **[HISTORICAL]** The latter returned `401` for uninvited operations, including forged-header requests. The actor-owned write demonstrates limited direct-provider data-plane reach, not protected Next.js API access, cross-user disclosure, administrator access, role escalation or an RLS failure.
- **Scope clarification for the unchanged official report §5.2:** Its statement that APP-06 in isolation did not demonstrate consultation-data read/write is read narrowly as referring to the protected Next.js consultation interfaces. **[HISTORICAL]** INV-02 separately establishes the accepted actor-owned direct PostgREST `201`; this dated reconciliation preserves that observation rather than amending the owner report.

### ACD-01 — LOW standalone, OPEN/P1

- **[CURRENT]** The 27 December anonymous comparison directly established a redirect-path change in invitation-gate enforcement:

  | Request | HTTP status | `Location` |
  | --- | ---: | --- |
  | `GET /protected`, no `Next-Action` | `307` | `/?next=%2Fprotected` |
  | Same request, arbitrary `Next-Action` | `307` | `/auth/login` |

- Neither current anonymous request returned protected-page `200` HTML. The direct evidence shows the invitation check being skipped and the ordinary authentication decision being reached; it is not a full authentication bypass.
- **[HISTORICAL]** A separately authenticated, permitted student without a valid invitation rendered the protected workspace shell (`200`) when the forged header was present. That observation is distinct from the 27 December anonymous pair and did not demonstrate consultation-record access.
- **[HISTORICAL]** Independently protected consultation, administrator and demo-account APIs continued to return `401` without an invitation.

### Combined APP-06 → ACD-01 chain

**[INFERENCE]** APP-06 can provide the otherwise missing authenticated student prerequisite after normal confirmation/sign-in, and ACD-01 can remove the invitation prerequisite from `/protected` navigation. The component evidence supports the historically observed workspace-shell `200` and the downstream API `401`. The complete APP-06 → ACD-01 sequence was not freshly rerun end-to-end on 27 December.

No successful protected consultation API access, cross-user disclosure, full authentication bypass, persistent invitation grant, administrator access or administrator takeover is claimed.

### Provenance, integrity and disposition

- **[SOURCE]** Archived source at the 12 December revision `cac0245260c869661730a27415e222be0ea5ea1c` supports the mechanism and independent controls. That archived revision has not been independently established as the exact revision serving the 27 December HTTP requests.
- **Aggregate verification limitation — unresolved recipe.** The historical 13-file aggregate SHA-256 `de225e9f20b643cec1401b62f878a21f0af35b18bdab27b42af05d713a91d434` remains a recorded checkpoint. Phase 5A could not reproduce it because the original aggregation recipe was unavailable. Individual file hashes and the separate evidence manifests were reported to match; no file-content mismatch was identified. Aggregate equivalence was not reverified, and this limitation is not evidence of file corruption.
- APP-06 remains **MEDIUM, OPEN/P1**; ACD-01 remains **LOW standalone, OPEN/P1**. **P1 is work priority, not severity.** DEP-01 remains **CLOSED**. All prior observations and negative controls remain preserved.

**Execution boundary:** This is a documentation reconciliation only. No testing, vulnerability execution, database operation, remediation, hosted access or publication was performed.

## 27. 28 December remediation closure and assessment consolidation — 2026-12-28 (AEDT)

**Owner decision:** `APP-06` is **CLOSED**, severity **MEDIUM**. The production remediation on `main` / `v2.8.3` at `aac4a5857d76dc31ae1ef88dc384ef7429e5d53a` was released and the hosted direct-signup rejection was owner-verified. This is a closure record based on owner-confirmed production evidence, not a new hosted probe performed during consolidation.

**Assessment status:** `ACD-01` remains **LOW standalone, OPEN/P1** and is temporarily risk-accepted by the owner until completion of the wider AppSec assessment. `DEP-01` remains **CLOSED**. P1 indicates work priority, not severity.

**Evidence preservation:** The original Phase 4 APP-06 and supplemental Next.js/PostgREST artifacts are retained unchanged under `docs/appsec/evidence/phase4-app06/`. The 27 December owner reports remain verbatim. The accepted limitations remain unchanged: the combined APP-06 → ACD-01 chain was not freshly rerun end-to-end, protected Next.js consultation APIs were not bypassed, and the observed direct PostgREST result was actor-owned and did not establish cross-user access, administrator authority or RLS failure.

**Integrity qualification:** The supplemental Next.js transcript hash verifies, but its retained harness SHA-256 does not match the historical manifest value; the manifest and harness are preserved unchanged and that mismatch is recorded rather than repaired. The APP-06 pack manifest remains a historical record for assessment commit `9433dca9881b100e1d40b0236d88abf43944420f`; its `app/auth/actions.ts` and `supabase/config.toml` entries necessarily predate the APP-06 production remediation.

**Execution boundary:** Consolidation inspected and committed existing evidence only. It did not perform hosted requests, application execution, database operations, dependency installation, formatting or tests. No production branch, migration, schema, application functionality or test source was changed.
