# Access-control demo — running AppSec findings log

**Assessment owner:** Application owner / authorized assessment team  
**Last updated:** 2026-12-21 (Australia/Melbourne)  
**Application repository:** `BraddlesUnravels/access-control-demo`  
**Infrastructure repository:** `BraddlesUnravels/iac`  
**Repository destination for this document:** `docs/appsec/findings-log.md`  
**Assessment status:** First-pass and follow-up static application authorization review documented; deployment provenance verified; Copilot-reported mock tests passed; production authorization/DB/IAM/telemetry tests not performed.

> **Purpose:** This is the canonical, append-maintained assessment ledger. Preserve evidence, state, and history as findings evolve. Investigation priority is **not** vulnerability severity. A code-confirmed design characteristic is **not** equivalent to a demonstrated production exploit.

## 1. Evidence standard and status definitions

- **Verified — deployment:** Matched through Azure CLI outputs supplied by the owner and GitHub Actions deployment logs.
- **Confirmed — source/design:** Directly observed in the source bundle; security impact is conditional until tested in the relevant environment.
- **Reported — secondary snapshot:** Azure configuration stated in the 2026-12-21 infrastructure assessment hand-off; not independently confirmed against live Azure.
- **Requires verification:** Investigation/hypothesis without enough current evidence to assign a production-impact conclusion.
- **Not a finding / intentional:** Expected or accepted behaviour, subject to verification of its security assumptions.
- **Validated vulnerability:** Requires authorized, reproducible demonstration of the failed security requirement, affected asset, conditions, impact, and evidence. **None established yet.**

Each update should include **date, author/agent, action, evidence paths or URLs, observation, status transition, and next step**. Do not copy secrets, invite codes, cookies, access tokens, credentials, personal contact details, or production records into this file.

## 2. Deployment provenance — verified and closed (DEP-01)

| Field | Evidence |
|---|---|
| Reviewed application source commit | `cac0245260c869661730a27415e222be0ea5ea1c` |
| Source bundle branch | `main` (bundle snapshot) |
| Azure resource group | `rg-platform-production` |
| Azure Container App | `aca-access-control-demo` |
| Active revision at time of check | `aca-access-control-demo--0000005` |
| Active container reference | `braddlesunravelsacr.azurecr.io/access-control-demo@sha256:b28c193bd6008ae884ba29dff620c121d039040ee90fafa7918b5880de9c580e` |
| ACR authorization mode | `AbacRepositoryPermissions` (owner-provided `az acr show` result) |
| Deployment workflow run | `BraddlesUnravels/iac`, run **#43**, ID **48967034494**, 2026-12-12 (UTC), success |
| Source-to-image mapping | Deployment job logs report `SOURCE_SHA=cac0245260c869661730a27415e222be0ea5ea1c` and `IMAGE_DIGEST=sha256:b28c193bd6008ae884ba29dff620c121d039040ee90fafa7918b5880de9c580e` |
| Independent Azure comparison | Owner-provided `az containerapp show` and `az containerapp revision list` both identify the same image digest, with one active revision |
| GitHub Actions evidence link | https://github.com/BraddlesUnravels/iac/actions/runs/48967034494 |
| Deployment-job evidence link | https://github.com/BraddlesUnravels/iac/actions/runs/48967034494/job/150609520013 |

**Decision:** `DEP-01` is **CLOSED — verified source-to-deployed-image match** at the time of the owner-provided Azure CLI snapshot. This supersedes the unverified provenance status in the initial first-pass assessment. It does **not** establish that static source behaviour has been validated by HTTP testing, or that Supabase migrations are deployed.

**ACR access note:** `az acr login` succeeded, while `az acr manifest show-metadata` returned `authentication required`. ABAC registry authorization mode is confirmed, but the user's *effective repository-level permissions and reason for that error* remain unverified. Do not classify this as a vulnerability or change roles just to inspect the manifest: the matching GitHub deployment record already provides provenance evidence.

## 3. Live investigation register

**Severity:** Unassigned for all entries. **Priority:** Investigation order only.

| ID | Priority | Status (as of 2026-12-21) | Evidence level | What needs checking |
|---|---|---|---|---|
| ACD-01 | P1 | Source review complete; framework/runtime verification pending | Source + reported mock tests + deployed source parity | Access-gate enforcement across routes, APIs, Server Actions and both published hostnames; negative HTTP tests |
| APP-06 | P1 | Source boundary mapped; effective hosted policies unverified | Source / migration intent; SQL assertions not executed | Direct Supabase authentication/PostgREST boundary, RLS, and whether the invite requirement includes direct data access |
| APP-07 | P1 | Confirmed intentional design; consequence unverified | Source | Demo credentials made available to valid invite holders; confirm only synthetic isolated records and no credential reuse |
| APP-08 | P2 | Confirmed source design limitation | Source + tests | Positive invite-session cache allows up to 60 minutes of post-revocation acceptance; define acceptable revocation SLA |
| APP-09 | P2 | Confirmed source design limitation; deployment effect unknown | Source + snapshot discrepancy | Process-local invite rate limit; restart/replica/IP-chain effects |
| APP-10 | P2 | Requires verification | Source | Same-site cross-origin request integrity / CSRF for cookie-authenticated mutation APIs |
| AZ-02 | P2 | Requires verification | Secondary Azure snapshot + IaC intent | Whether workload deployers have effective cross-container-app write at RG scope |
| AZ-03 | P2 | Requires verification | Secondary Azure snapshot | Duplicate Owner assignment records, privileged identities, unresolved service principals |
| AZ-04 | P3 | Requires verification | Source + secondary Azure snapshot | Data-plane/control-plane audit emission, storage, retention, alerting, correlation |
| AZ-05 | P3 | Architectural context; not a finding | Secondary Azure snapshot | Public ingress/service endpoints and compensating authentication/network policies |

### ACD-01 — Invite gate route/host enforcement

**Evidence:** `proxy.ts`; `lib/access-gate/proxy.ts`; `lib/access-gate/require-session.ts`; `app/api/consultations/route.ts`; `app/api/consultations/[id]/route.ts`; `app/api/admin/consultations/route.ts`; `app/auth/actions.ts`. Separate route-level guards exist for sensitive APIs. Next.js Server Action traffic bypasses one proxy gate check but sensitive auth actions add their own invite validation.  
**Unverified:** Real deployed HTTP responses by actor/role, including the custom domain and ACA platform hostname; whether a server entry point escapes enforcement.  
**Next:** Execute safe, approved cases from `route-authorization-matrix.md`; do not claim a bypass without an observed unauthorized response.

### APP-06 — Direct Supabase authorization boundary

**Evidence:** `lib/supabase/server.ts`; `app/auth/actions.ts`; `supabase/migrations/20260802031446_enforce_role_based_consultation_access.sql`; `supabase/migrations/20261010083800_harden_table_privileges_against_non_rls_operations.sql`. App visitor invite and Supabase user authentication/RLS are distinct controls. The migrations express ownership and role protections but have not been compared with the hosted database.  
**Unverified:** Publicly reachable Supabase role/data access, migration application status, and whether the intended invite contract covers backend access.  
**Next:** Define contract and execute only authorized, isolated tests using synthetic users and data.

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

| Date (UTC unless noted) | Actor | Event / evidence | Status change |
|---|---|---|---|
| 2026-12-21 | Initial static review | Source bundle commit `cac0245`; first-pass artifacts: `findings-register.md`, `route-authorization-matrix.md`, `azure-principal-scope-matrix.md`, `audit-evidence-matrix.md`, `appsec-assessment-report.md`. | Opened ACD-01, APP-06–10, AZ-02–05; DEP-01 blocked on provenance. |
| 2026-12-21 | Repository owner + GitHub/Azure evidence review | Owner-provided ACA show/revision results identify image digest `b28c193...`; GitHub Actions run #43 deploy job explicitly records matching source SHA and immutable digest; one active ACA revision. | **DEP-01 → CLOSED (verified source/image/deployed-revision match).** |
| 2026-12-21 | Repository owner | Azure `roleAssignmentMode=AbacRepositoryPermissions`; `az acr login` successful; `az acr manifest show-metadata` denied. | ACR registry authorization mode documented; effective reader permission unverified. Not classified as a security defect. |
| 2026-12-21 | Copilot Agent (user-supplied report; independently unexecuted here) | Full page/API/Server Action matrix at `docs/appsec/route-authorization-matrix.md`. Reported `npm run test:node -- test/app test/lib/access-gate test/lib/server test/lib/supabase test/lib/with-api-handler.test.ts`: 209 passing in 21 files; new admin PATCH/DELETE 403 regressions; lint/type/format pass. | ACD-01 source review complete; integration/host testing pending. APP-06 source authorization boundary mapped; hosted grants/RLS unverified. **No vulnerability validated.** |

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
