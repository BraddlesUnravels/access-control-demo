# Local integration test evidence — Next.js authorization and Supabase RLS

**Prepared:** 2026-12-22 (Australia/Melbourne)  
**Assessment:** AppSec Transition / `BraddlesUnravels/access-control-demo`  
**Evidence stage (current):** Owner-supplied local PostgreSQL SQL integration **passed** (§7); diagnostic local Next.js container/HTTP integration **PASSED** (§21); focused real Server Action dispatch **PASSED** (§22); 27 December owner-report reconciliation recorded (§26); 28 December APP-06 closure and evidence consolidation recorded (§27). Earlier preflight, failed-run and planned-test statements remain as dated context.
**Primary investigation IDs:** `APP-06`, `ACD-01`  
**Canonical finding register:** `docs/appsec/findings-log.md` (reconciled, history-preserving)

## 1. Scope and evidence boundaries

Source bundle `main`: `cac0245260c869661730a27415e222be0ea5ea1c` (provided prior project attachment). The owner has provided read-only workstation command output confirming the checked-out revision, local Docker context, running database container, and CLI readiness. The owner confirms all Supabase data are disposable demo/test data. SQL integration results were subsequently supplied and are recorded in §7; HTTP/container results remain unavailable. No hosted services or production endpoints have been tested. Do not record statements about hosted Supabase equivalence based on local test outcomes.

## 2. Safety preflight (owner-supplied evidence reviewed)

| Check                             | Expected / guardrail                                                                                     | Actual evidence                                                                                                                                                                                                                     | Status                                               |
| --------------------------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Git revision, local modifications | Record HEAD and paths; inspect any modified test code                                                    | HEAD `cac0245260c869661730a27415e222be0ea5ea1c`; modified: `package.json`, `supabase/.temp/cli-latest`, `test/app/api/consultations/[id]/route.test.ts`; untracked `docs/appsec/`; SQL scripts and JS runner not listed as modified | PASS for SQL script baseline; record unrelated edits |
| Docker context                    | Must be local Colima; not a remote engine                                                                | `docker context show` → `colima`; `colima status` running, ARM64/VirtioFS                                                                                                                                                           | PASS                                                 |
| Local Supabase stack              | Local containers active; no hosted/production database target                                            | `supabase_db_access-control-demo` up and healthy; support containers up; readiness `OK`                                                                                                                                             | PASS (owner-supplied local command output)           |
| Database fixture scope            | Only synthetic, disposable local users and consultations                                                 | Owner explicitly confirms Supabase contains demo/test data                                                                                                                                                                          | PASS (owner attestation)                             |
| SQL scripts                       | Three files begin a transaction and end in ROLLBACK in supplied bundle                                   | Source bundle inspected at exact HEAD; owner reports no uncommitted SQL test changes                                                                                                                                                | Reviewed; eligible for local test                    |
| SQL runner target                 | `SUPABASE_DB_CONTAINER` default `supabase_db_access-control-demo`                                        | Environment override `<unset>`; default container exists and healthy in Colima                                                                                                                                                      | PASS                                                 |
| Container runner collision        | Review default name `access-control-demo-stage`, port 3100, cleanup scope                                | Static review only                                                                                                                                                                                                                  | Blocked pending check                                |
| Pinned Supabase CLI               | Runner uses `npx --yes supabase@2.110.0` by default (may download) vs owner-reported installed `2.111.0` | Static review only                                                                                                                                                                                                                  | Open                                                 |

## 2A. Local preflight observation — 2026-12-22 (AEDT)

**Evidence class:** Owner-supplied terminal output, not remotely executed by assessor. **Command set:** `git rev-parse HEAD`, `git status --short`, `docker context show`, `colima status`, `docker ps` with name/status filter, `supabase status` with output redirected and readiness reported, and an environment-variable presence check. No secret-bearing `supabase status -o env` output was requested or shared.

- Source revision: `cac0245260c869661730a27415e222be0ea5ea1c`.
- Docker context: `colima`; virtualization: macOS Virtualization.Framework; architecture: `aarch64`; mount: VirtioFS.
- Target: `supabase_db_access-control-demo` (healthy), `SUPABASE_DB_CONTAINER` unset.
- CLI readiness: `Supabase status: OK`; other Supabase containers reported up.
- Fixture classification: owner explicitly confirms demo/test data only.
- Uncommitted: `package.json`, `supabase/.temp/cli-latest`, `test/app/api/consultations/[id]/route.test.ts`; untracked `docs/appsec/`. Local SQL scripts and `scripts/run-rls-tests.mjs` were not in the modified list. The current `package.json` content has not been supplied; invoke the checked-in JS runner directly rather than rely on a possibly modified npm script.

**Interpretation:** Local test environment readiness passes; no actual authorization outcome observed. `APP-06` remains open/P1, no vulnerability severity assigned. `ACD-01` unchanged. `DEP-01` remains closed.

**Approved next test:** `SUPABASE_DB_CONTAINER=supabase_db_access-control-demo node scripts/run-rls-tests.mjs` from the repository root _after_ confirming the executable matches the reviewed commit if the working tree changes. Expected: three SQL suites, 7 + 4 + 8 assertions, explicit PASS summaries, exit code 0, and transactional rollback. A failure should be preserved as raw (sanitized) evidence, not automatically classified as a confirmed exploitable vulnerability. PostgreSQL role impersonation with `set local role` and JWT `sub` GUC simulates an authenticated DB context; passing alone does not validate the real HTTP/PostgREST JWT verification layer.

## 3. SQL suites (historical pre-execution plan; superseded by §7)

| Suite                    | Security assertion focus                                                         | Planned command                               | Exit status | Observed results |
| ------------------------ | -------------------------------------------------------------------------------- | --------------------------------------------- | ----------- | ---------------- |
| `rls_checks.sql`         | Effective grants, RLS, student/admin ownership, lifecycle, unauthorized TRUNCATE | `npm run test:db` invokes suite as first file | Not run     | Not run          |
| `validation_checks.sql`  | Constraint/length validation with transactional inserts                          | Same invocation, second file                  | Not run     | Not run          |
| `access_gate_checks.sql` | Invite privileges, state transitions, redemption, validation                     | Same invocation, third file                   | Not run     | Not run          |

**Important:** All three SQL suites contain writes, even though the supplied versions each end in `ROLLBACK`. The script uses `psql -v ON_ERROR_STOP=1`; early process exit should abort an open connection transaction. This is not authorization for running against non-disposable databases.

## 4. Container and HTTP integration (not yet executed)

The supplied runner (not the owner's current working tree) builds and runs a production-mode Next.js image, checks invite rejection/redemption, signs in two students and an administrator, checks role and ownership boundaries and performs consultation mutations. It creates a persistent stage invite and student consultation changes and uses `docker rm --force` on its default application container. It must **not** be run until disposable fixture and collision checks have passed.

## 5. Evidence protocol for subsequent runs

For each test, record: date/time and timezone; source revision and modified files; exact non-secret command; local target identification; intended actor/role; expected status/data; actual status/data; exit code; any sanitized error output; evidence category (source, mock, SQL integration, framework HTTP, hosted); interpretation; and finding-ID status transition.

Sanitize logs: omit API keys, `supabase status -o env` values, passwords, invites, cookies, JWTs, identifiers unrelated to testing and personal data. Preserve negative and failed cases as carefully as passing tests.

## 6. Disposition at preflight (historical; superseded by §7)

`APP-06`: P1, local environment preflight passed; SQL integration untested, severity unassigned.  
`ACD-01`: P1, framework HTTP untested, severity unassigned.  
Other findings: unchanged.  
`DEP-01`: CLOSED (unchanged).

## 7. Executed local PostgreSQL authorization tests — 2026-12-22 (AEDT)

**Evidence:** Terminal output pasted directly by the owner. Exact run date assumed from current conversation; exact execution time not supplied. **Command issued at previous checkpoint:** `SUPABASE_DB_CONTAINER=supabase_db_access-control-demo node scripts/run-rls-tests.mjs` (guarded by `docker context show == colima`). **Reported exit:** `SQL suite exit code: 0`. Source baseline `cac0245260c869661730a27415e222be0ea5ea1c` was confirmed in the immediately preceding environment preflight. Database classification: disposable local demo/test data. The application owner executed the tests; assessor did not access the local database directly.

| Suite                    | Expected                                                                            | Actual                                                                                                                   | Result                                            |
| ------------------------ | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| `rls_checks.sql`         | Seven blocks checking RLS, grants, ownership, write/role restrictions and lifecycle | All seven numbered blocks completed, `RLS CHECK RESULT: ALL 7 CHECKS PASSED`; `ROLLBACK`                                 | PASS                                              |
| `validation_checks.sql`  | Four blocks checking database-bound text validation                                 | All four numbered blocks completed, `VALIDATION CHECK RESULT: ALL 4 CHECKS PASSED`; `ROLLBACK`                           | PASS                                              |
| `access_gate_checks.sql` | Intended access-gate privilege, constraint, redemption and validation checks        | All **seven present numbered blocks** completed; summary prints `ALL 8 CHECKS PASSED`, but no check 6 exists; `ROLLBACK` | PASS for executed checks; **count/report defect** |
| Overall runner           | Nonzero on unhandled SQL error; zero on successful execution                        | `SQL suite exit code: 0`                                                                                                 | PASS                                              |

**Actual control observations:** `anon` denied `TRUNCATE consultations`; `authenticated` denied `TRUNCATE profiles`; students could not see another owner's probe row or mutate another student's consultation; admins could see appropriate rows but were prevented from student-only writes; protected insertion and update columns were denied; consultation state timestamps/lifecycle restrictions were enforced; oversized names/reasons rejected; bad/expired/revoked invites and sessions rejected; direct reads of access-gate tables denied to browser-facing roles. Positive controls (allowed student insert, completed/cancelled timestamping, repeated valid redemption preserving expiry) also completed as expected. No unexpected authorization acceptance appeared in the supplied transcript.

**Check count correction (source inspected):** `access_gate_checks.sql` uses these `\echo` markers: `1/6`, `2/6`, `3/6`, `4/6`, `5/6`, `7/7`, `8/8`. There are **seven** top-level `DO` blocks and seven corresponding PASS notices, and a hard-coded eight-check summary. Total completed top-level test blocks across all suites is **18** (7+4+7), not the reported 19. Individual assertions inside blocks are more numerous and have not been enumerated. Correct the test-progress labels and summary in a separately reviewed source change; do not silently amend execution evidence.

**Scope limits:** PostgreSQL role/GUC simulations exercise local authorization policy and SQL runtime. They do not independently verify JWT signature or user/session handling through a real Supabase HTTP request, PostgREST role switching, Next.js framework dispatch, or Azure/hosted Supabase parity. These areas remain untested. Database statements were rolled back; nontransactional side effects, if any, were not assessed.

**Finding transition:** `APP-06` → OPEN/P1, **local PostgreSQL controls integration-validated for the tested conditions**; outstanding JWT/PostgREST/invite-contract/hosted configuration questions. `ACD-01` → unchanged, HTTP/framework tests pending. No validated security vulnerability or severity assignment. Other register entries unchanged, `DEP-01` CLOSED.

## 8. Next controlled phase — container HTTP preflight and side-effect review (not executed)

**Inspected source:** `scripts/container-tests/run-container-tests.mjs`, `docker.mjs`, `supabase.mjs`, `http.mjs`, `browser-smoke.mjs`, `docker/Dockerfile`, `supabase/config.toml` in the supplied bundle at the baseline commit. The current working-tree runner/helpers were not supplied as a diff; confirm they are unchanged before execution.

**Side effects:** Runner calls `npx --yes supabase@2.110.0 status -o env` unless `SUPABASE_CLI_VERSION` is overridden (potential package download). It uses a local Supabase service-role key to **persistently create** one invite before building, then Docker-builds `linux/amd64` and may overwrite the chosen image tag. It force-removes the selected container before and after execution; default name `access-control-demo-stage` and default host port `3100`. It logs into three seeded demo accounts, creates one new consultation, completes and cancels it; **these DB records persist** unless separately cleaned. Failure mid-run may leave DB fixtures behind; cleanup in `finally` removes the application container, not the invite/consultation. Browser smoke requires Playwright Chromium. Build is CPU/RAM intensive under ARM64 Colima AMD64 emulation. No need to expose or print secret values.

**Proposed guardrail:** Choose dedicated `CONTAINER_NAME=access-control-demo-appsec-20261222`, `CONTAINER_IMAGE=access-control-demo:appsec-20261222`, `CONTAINER_PORT=3110`; verify there is no existing container/image tag or port listener, and that the local Supabase project and secrets are correct, before authorizing the runner. Require `ACCESS_GATE_DISABLED=false` and two >=32 character test-only secrets; confirm these by presence/length only. Avoid printing `supabase status -o env` or credential values. Check `package.json` modification compatibility with `npm ci`. Record any failure without retrying destructively or changing production resources.

**Expected HTTP behaviour (NOT OBSERVED):** No invite → login 307, consultation API 401; invalid invite → unlock 401; valid invite → unlock 200 plus cookie, login 200, unauthenticated protected page 307; student/admin authenticated protected page 200; student admin API 403, admin student API 403, admin read API 200; student foreign-row PATCH 404; student create POST 201, completion PATCH 200, cancellation DELETE 200 and repeat DELETE 200; admin readback sees cancelled record. Browser smoke verifies demo-account form filling and password visibility toggle. Further real HTTP Server Action, HEAD/OPTIONS/405 and direct PostgREST/JWT coverage would still remain even if this suite passes.

## 9. Copilot read-only HTTP runner preflight — 2026-12-22 (AEDT)

**Execution state:** BLOCKED, NOT EXECUTED. Source version `cac0245260c869661730a27415e222be0ea5ea1c`. Evidence is an owner-provided Copilot Agent report, not independently observed runtime execution.

| Control                     | Observation                                                                                                                                                        | Implication                                                                                                                             |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Local target                | Supabase CLI 2.111.0 reportedly returns `http://127.0.0.1:54321`; DB healthy; Docker context `colima`                                                              | Current preflight points locally, but runner needs fail-closed enforcement at execution                                                 |
| Browser                     | Pinned Playwright Chromium/headless shell reportedly absent                                                                                                        | Hard prerequisite before browser smoke                                                                                                  |
| Build capacity              | Colima 2 CPU / 2 GiB RAM; nine Supabase containers use ~885 MiB in reported snapshot; AMD64 image on ARM64                                                         | Recommend capacity review; no build failure measured                                                                                    |
| Publish exposure            | Runner builds `${hostPort}:3000`, not `127.0.0.1:${hostPort}:3000`                                                                                                 | Restrict Docker publish to loopback                                                                                                     |
| Existing-resource collision | Dedicated `access-control-demo-appsec-20261222` container, image `access-control-demo:appsec-20261222`, and port 3110 reportedly unused                            | Point-in-time only; recheck immediately before any run; avoid force removing unrelated resources                                        |
| Persistent fixtures         | Stage invite created before build; successful execution redeems invite, creates access visit, establishes sessions, creates a consultation and leaves it cancelled | Approved disposable database only; preserve evidence and track residual fixtures                                                        |
| Credentials/logs            | Gate secrets passed as container environment arguments; failures may print command output, response bodies and container logs                                      | Never save raw failure output without sanitization; don't disclose keys, tokens, passwords or cookies                                   |
| Local docs                  | Copilot reports missing `findings-log.md` and `integration-test-evidence.md` in current checkout                                                                   | Reconcile the complete canonical register and this evidence document from the generated package without overwriting newer local history |

**Observed HTTP assertions:** None. Existing source-defined expected statuses remain listed in §8 and are not test results. Prior successful owner-supplied SQL integration (§7) is unaffected.

**Next controlled milestone:** First restore canonical documentation continuity, then have Copilot prepare a minimal safety patch/diff and read-only acceptance check. Obtain explicit approval before Playwright download, Colima modification, Docker build, fixture creation, or HTTP execution. No cleanup/retry authorization is implied.

## 10. Phase 2B safety patch — static review only

The package is present in the checkout; see `findings-log.md` §12. The §9 observations describe the pre-patch runner. The proposed runner checks the local target, browser executable and collisions before building, publishes on loopback, and creates the invite only after application and Auth health checks. It builds by immutable image ID and records the requested tag as an image label rather than overwriting a tag. Normal cleanup targets only the newly created container ID; images, build cache and database fixtures are not removed.

**BLOCKED / NOT EXECUTED:** No integration exit status or actual HTTP statuses were collected. The expected statuses in §8 are not results. No Docker build, fixture write, browser installation or resource adjustment was performed. The owner-supplied SQL result in §7 and the route matrix's SQL addendum remain unchanged.

Offline checks: 15 isolated runner-safety unit cases passed using mocked Docker/fetch boundaries. Runner syntax, scoped formatting/lint and TypeScript checks passed. Build failure, health timeout and cleanup ordering were reviewed in source, not exercised against a daemon.

## 11. Independent source review of Phase 2B safety patch — 2026-12-22 (AEDT)

**State:** BLOCKED / NOT EXECUTED. An uploaded patch applied cleanly to a separate checkout at `cac0245`. Five patched JavaScript modules passed independent syntax checks and the diff passed `git diff --check`; Copilot-reported 15 isolated safety cases were **not independently rerun**. No actual container, HTTP, Playwright or database test was executed by this reviewer.

**Positive controls in source:** Strict local API URL check (`http://127.0.0.1:54321`) before service-key fixture use; explicit `127.0.0.1` port publishing; name/image/port collision checks; invite creation after application and Auth health; cleanup of the one created container ID; sanitized HTTP result printing and no raw HTTP response bodies on mismatches.

**Blockers before execution:** (1) Hard-coded Colima socket does not match the user's previously reported custom Colima socket path without further verification. (2) Named `colima` Buildx builder is not independently verified as local. (3) The modified shared runner conflicts with the existing Ubuntu CI workflow, CLI version and diagnostic success-text contract. Resolve these prior to approval.

**Other caveats:** Browser binary not installed at earlier preflight; 2 GiB Colima memory is a build-reliability concern; offline npm CLI package availability has not been verified; build image/cache and persistent invite/consultation/Auth fixtures remain after execution as designed; a 404 cross-student PATCH assertion is not paired with a post-request unchanged-record check. All these are testing limitations, not demonstrated application vulnerabilities.

**Finding dispositions:** APP-06 retains the positive owner-reported local SQL integration evidence and stays open for JWT/PostgREST and hosted parity; ACD-01 remains open awaiting actual HTTP behavior; DEP-01 remains closed; other investigations unchanged.

## 12. Phase 2C runner corrections — 2026-12-22 (AEDT)

**Scope:** Copilot inspected local metadata and the working tree at `cac0245` with uncommitted changes. This is a response to `INDEPENDENT-REVIEW.md`, not a rerun of Phase 2B or an independent approval.

| Boundary                 | Evidence and result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Local daemon             | `docker context show` returned `colima`. `docker context inspect` and `colima status --profile default --json` independently returned `unix:///Volumes/NetacSSD/colima/default/docker.sock`; the path is a socket. The selector requires the configured context and default Docker profile to agree on one of two exact Unix endpoints (standard home path or this verified custom path).                                                                                                                                                                                            |
| Builder                  | `docker buildx ls` showed `colima` running; unqualified `default` and `desktop-linux` could not connect to their respective sockets. `docker buildx inspect colima` reported driver `docker`, endpoint `colima`. With `--host` set to the verified Colima socket, `docker context inspect default` resolved to that socket and `docker buildx inspect default` reported a single running `docker` node, endpoint `default`, BuildKit `v0.30.0`. The runner's read-only selector returned this **host-pinned `default`**, not a separately configured builder. No bootstrap or build. |
| CI                       | Unmodified `.github/workflows/container-stage.yml`: hosted Linux configuration uses CLI `2.114.0`, the stage container/image identifiers, port `3100`, and the default local Linux socket. Both profiles retain collision, loopback and created-ID cleanup guards. The success marker `Container integration stage passed:` is emitted only after the stage and cleanup succeed. Checked statically and with mocked target selection; no hosted result.                                                                                                                              |
| HTTP evidence definition | Each HTTP status assertion uses a fixed scenario label, not a URL, fixture ID or response body. The second student's initial list supplies a scheduled row. After the expected foreign PATCH `404`, the owner must get `200` from the list endpoint and see the same full row by ID, including lifecycle fields and timestamps. All existing status expectations were compared with the baseline and are unchanged. **None observed over HTTP.**                                                                                                                                     |

**Isolated validation:** `npm run test:node -- test/scripts/container-runner-safety.test.ts`: **39/39 passed**, exit 0. Cases include both legitimate socket paths, context/profile and pinned-endpoint mismatches, remote and lookalike endpoints, builder overrides, wrong drivers, multiple nodes, missing/inactive metadata, CI defaults, sanitized failures, and changed/missing owner readback. The suite uses test doubles for CLI and fetch; it did not build, contact the application, or run SQL. `node --check` on the runner modules, TypeScript, scoped ESLint and Prettier checks passed.

**Remaining gates:** The pinned Playwright Chromium executable is unavailable; read-only npm cache listings showed neither a `supabase@2.111.0` npx entry nor its package tarball. Offline CLI execution was not attempted. Colima still reports 2 CPUs / 2 GiB on ARM64; the owner must decide build capacity for `linux/amd64`. Before any run, confirm the executable and offline CLI, dedicated names and free port, local project/gateway and disposable seed data, enabled gate and two test-only secrets. Obtain explicit owner approval for environment preparation and for the build and persistent effects (image/cache, invite/visit, Auth sessions and consultation). No automatic retry or fixture deletion is authorized.

**Decision: BLOCKED / NOT EXECUTED.** No integrated HTTP statuses, integration exit code, new SQL evidence or hosted observations. `APP-06` OPEN/P1 (local SQL verification completed, §7); `ACD-01` OPEN/P1 (HTTP pending); `DEP-01` CLOSED. See `findings-log.md` §14. No finding reclassified.

## 13. Independent Phase 2C patch verification — 2026-12-22 (AEDT)

**Stage:** Offline static/source verification only; container HTTP integration still **BLOCKED / NOT EXECUTED**. Supplied file set: six current `.mjs` modules, `runner-changes.patch`, safety-test source, `.dockerignore`, `package.json`, workflow, and assessment documents. See `INDEPENDENT-PHASE2C-REVIEW.md` for line-specific inspection and limitations.

**Independently performed:** `node --check` passed on all six JavaScript modules; patch applied cleanly to clean `cac0245` via `git apply --check`, and whitespace checks passed (six tracked files; +446/-196). Historical findings log text from the previous independent review is preserved as a complete prefix; evidence history was retained with a changed current-stage line and an appended Phase 2C section.

**Secondary evidence:** Copilot-reported 39/39 isolated mocked safety tests passed. Not independently rerun. No real container, HTTP statuses, auth login, PostgreSQL operation or CI build was executed by this reviewer.

**Preconditions for next stage:** owner-approved installation of pinned Playwright Chromium; npm cache provisioning for `supabase@2.111.0` and offline verification; Colima capacity decision; explicit inclusion of newly added `stage-target.mjs` in any commit; fresh local resource and gateway checks. A passing local HTTP suite would not constitute independent PostgREST/JWT, Server Action, unsupported method, CSRF or hosted-environment validation. No finding status changed.

## 14. Phase 2D-1 read-only preflight — 2026-12-22 (AEDT)

**Evidence class:** Copilot-reported read-only command results and source inspection, followed by independent review. The independent decision is **GO for documentation reconciliation and preparation planning only**; this is not execution approval.

**Repository state:** HEAD was `cac0245260c869661730a27415e222be0ea5ea1c`. Modified tracked files: `.dockerignore`; `package.json`; `browser-smoke.mjs`, `docker.mjs`, `http.mjs`, `run-container-tests.mjs`, and `supabase.mjs` under `scripts/container-tests/`; `supabase/.temp/cli-latest`; and `test/app/api/consultations/[id]/route.test.ts`. Untracked files: `docs/appsec/INDEPENDENT-REVIEW.md`, `appsec-findings-log-reconciled.md`, `findings-log.md`, `integration-test-evidence.md`, and `route-authorization-matrix.md`; `scripts/container-tests/stage-target.mjs`; and `test/scripts/container-runner-safety.test.ts`. The new runner and safety test were unstaged. All established finding IDs and historical entries were retained.

| Area                | Current Copilot-reported observation                                                                                                                                                           | Evidence limit                                                                |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Docker/Colima       | Context and default profile agreed on the approved custom Unix socket. Host-pinned Buildx `default` had one running local `docker` node. Colima reported 4 CPUs, 2.5 GiB RAM and 100 GiB disk. | Point-in-time metadata; no bootstrap or build                                 |
| Supabase            | Expected nine project containers were running. Port `54321` was published on wildcard IPv4 and IPv6. Runner source requires exactly `http://127.0.0.1:54321`.                                  | External reachability not established; no HTTP probe or database operation    |
| Browser             | Playwright `1.62.1` and matching Chromium executable were present.                                                                                                                             | Launch readiness not tested                                                   |
| Supabase CLI        | npm npx and tarball cache entries for `supabase@2.111.0` were present.                                                                                                                         | Offline execution not independently captured                                  |
| Gate configuration  | `.env.local` contained an enabled gate and two test-only secrets of sufficient length.                                                                                                         | Values undisclosed; required variables were not exported in the current shell |
| Dedicated resources | No dedicated container, appsec-stage-labelled image or port `3110` listener was found.                                                                                                         | Point-in-time collision check only                                            |
| Build cache         | Existing Buildx cache was observed.                                                                                                                                                            | Ownership not established; no deletion                                        |
| Runner safeguards   | Copilot found all six Phase 2C safeguards, Ubuntu CI defaults and the success marker source-present.                                                                                           | Source inspection, not a test rerun                                           |

**Owner-confirmed information:** After the cache inspection, the owner confirmed `supabase@2.111.0` CLI availability. No independently captured offline command or exit-code evidence is included here.

No assessment test, Docker build, browser launch, database mutation, infrastructure change, dependency installation, secret export or HTTP request was performed. No integrated HTTP result exists. HTTP integration remains **BLOCKED / NOT EXECUTED**, subject to a fresh preflight and separate owner approval. `ACD-01` remains **OPEN/P1**; `APP-06` remains **OPEN/P1** with completed local PostgreSQL control verification; `DEP-01` remains **CLOSED**. Other dispositions are unchanged.

## 15. Phase 2D Colima RAM increase verification — 2026-12-22 (AEDT)

**Stage:** Read-only post-resize verification and historical-patch restoration (`appsec-phase2d-history-preservation.patch`). No staging, commits, Docker builds, installs, SQL queries, Supabase resets or HTTP integration requests were performed. Phase 2D-1 (§14) remains unchanged as the earlier 2.5 GiB point-in-time record.

| Check                        | Read-only result                                                                                                                                                                                                                                         | Exit | Evidence limit                                                                                |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | --------------------------------------------------------------------------------------------- |
| Patch restoration            | `git apply --check --verbose` and `git apply --verbose` restored `findings-log.md` §15 and `integration-test-evidence.md` §13 cleanly; §16 / §14 preserved                                                                                               | `0`  | Restored text references `INDEPENDENT-PHASE2C-REVIEW.md`, which is absent from `docs/appsec/` |
| Colima profile & allocation  | `colima status --profile default --json` and `colima list --json`: `Running`, `aarch64`, `docker`, **4 CPUs**, **`4294967296` bytes (4 GiB RAM)**, **`107374182400` bytes (100 GiB disk)**, socket `unix:///Volumes/NetacSSD/colima/default/docker.sock` | `0`  | Allocation metadata only                                                                      |
| Docker context & daemon      | `docker context show` = `colima`; `docker context inspect colima` matches socket; host-pinned `docker info`: `ncpu=4`, `mem_bytes=4094013440` (~3.81 GiB visible)                                                                                        | `0`  | No build or runtime stress test                                                               |
| Host-pinned Buildx `default` | Single running node `default`, Driver `docker`, Endpoint `default`, BuildKit `v0.30.0`, hostname `colima` (no `--bootstrap`)                                                                                                                             | `0`  | Read-only inspection only                                                                     |
| Supabase container recovery  | All 9 local containers `Up 10 minutes`. `db`, `kong`, `auth`, `studio`, `pg_meta`, `storage`, `realtime`, `inbucket` report `healthy`; `rest` reports `running` / `health=none`                                                                          | `0`  | Docker healthcheck state only; no HTTP or SQL probe executed                                  |
| Port bindings (gateway/DB)   | `kong`: `0.0.0.0:54321->8000/tcp`, `[::]:54321->8000/tcp`; `db`: `0.0.0.0:54322->5432/tcp`, `[::]:54322->5432/tcp`                                                                                                                                       | `0`  | Wildcard host binding unchanged; external reachability not established                        |

HTTP integration remains **BLOCKED / NOT EXECUTED**. `ACD-01` remains **OPEN/P1**; `APP-06` remains **OPEN/P1** (local PostgreSQL verification completed, §7); `DEP-01` remains **CLOSED**. See `findings-log.md` §17. No finding reclassified.

## 16. Phase 2D preparation completion — 2026-12-23 (AEDT)

**Milestone:** Phase 2D preparation completed; HTTP execution separately authorized but not yet performed.

| Boundary               | Authorized preparation evidence                                                                                                                                     | Exit | Result |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---: | ------ |
| Approved source        | Clean detached worktree `/tmp/acd-appsec-f429ff7` at `f429ff719f6180466e0e8e4ee775b07358ba6243`; tracked and untracked source clean                                 |  `0` | PASS   |
| Dependency linkage     | `/tmp/acd-appsec-f429ff7/node_modules` symlinked to `/Volumes/NetacSSD/code/access-control-demo/node_modules` and its resolved target was verified                  |  `0` | PASS   |
| Browser readiness      | Pinned Playwright `1.62.1` launched and closed Chromium successfully                                                                                                |  `0` | PASS   |
| Supabase CLI readiness | Offline `supabase@2.111.0` executed successfully; exact local API origin `http://127.0.0.1:54321` and required key presence were confirmed without recording values |  `0` | PASS   |

**Evidence source:** Owner-authorized preparation results supplied for this assessment phase, with the source SHA, exact detached worktree path and target identities above. These were preparation checks only: no HTTP suite, Docker build, application-container start, invite redemption, authentication session, consultation mutation or cleanup operation was performed.

**Residual-artifact expectation:** The detached worktree, verified dependency symlink, and existing browser/npm cache entries remain. No new application container, dedicated image, persistent invite, access-gate visit, Auth session, consultation, build-cache entry or cleanup residue was expected from preparation. The original repository's `package.json` and `supabase/.temp/cli-latest` modifications remained untouched.

**Disposition:** `ACD-01` **OPEN/P1**, `APP-06` **OPEN/P1**, and `DEP-01` **CLOSED**; all other investigations unchanged. The preparation milestone does not establish HTTP authorization behavior or alter any finding status.

## 17. Phase 2D credential-output interruption and recovery — 2026-12-23 (AEDT)

**Previous outcome:** **BLOCKED — NOT EXECUTED.** Copilot reported that a direct installed-CLI preflight printed local Supabase development credential material in its terminal transcript because output formatting bypassed the expected redaction pattern. The owner clarified that the credentials are development/demo values. The assessment does not infer external compromise or classify this preparation incident as an application authorization vulnerability.

**Copilot-reported side-effect boundary:** No HTTP runner invocation, Docker image build, application-container creation, browser smoke, synthetic fixture creation or modification, or application authorization observation occurred. No infrastructure or application resource was changed during the interrupted attempt according to that report.

| Recovery check                 | Evidence class                                                   | Actual result                                                                                                                                                                                   | Exit |
| ------------------------------ | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---: |
| Frozen source identity         | Read-only Git comparison                                         | Main HEAD and detached `/tmp/acd-appsec-f429ff7` worktree both `f429ff719f6180466e0e8e4ee775b07358ba6243`; detached tracked/untracked status clean                                              |  `0` |
| Reviewed helper continuity     | Independently compared frozen file to `f429ff7`                  | `scripts/container-tests/supabase.mjs` matched the approved checkpoint byte-for-byte; helper was not modified                                                                                   |  `0` |
| Corrected credential preflight | Single authorized read-only execution from the detached worktree | `getSupabaseEnvironment({ cliVersion: '2.111.0', dockerHost: 'unix:///Volumes/NetacSSD/colima/default/docker.sock' })` verified exact `http://127.0.0.1:54321` origin and required key presence |  `0` |

The corrected command printed only `PASS: Local Supabase origin and required key presence verified.`; no credential value, raw CLI output or exception detail appeared in the new terminal output or this evidence. The helper captured stdout/stderr in memory and performed its existing exact-origin and key-presence checks.

**Worktree convention:** The existing `/tmp/acd-appsec-f429ff7` detached worktree remains unchanged and valid for this checkpoint. Permanent assessment evidence stays in the main repository at `/Volumes/NetacSSD/code/access-control-demo/docs/appsec/`. Future isolated assessment executions will use `/Volumes/NetacSSD/code/.appsec-worktrees/<descriptive-worktree-name>/`; the directory was not created and no worktree was moved, recreated, deleted or unregistered.

**Outstanding blocker:** Supabase ports remain published on wildcard IPv4/IPv6 host bindings. Trusted or appropriately isolated network status has not been established, so the separately authorized HTTP execution was not started and remains conditional. No recovery step changed `ACD-01` (**OPEN/P1**), `APP-06` (**OPEN/P1**), other investigations, or `DEP-01` (**CLOSED**).

## 18. Phase 2D isolated-network confirmation and execution authorization — 2026-12-23 (AEDT)

**Owner confirmation:** The repository owner explicitly confirmed on 2026-12-23 (AEDT) that the Mac is connected to an isolated private network. This satisfies the previously outstanding trusted/appropriately-isolated-network condition for the one authorized local HTTP integration attempt.

**Authorized scope:** Use the existing reviewed runner from clean detached worktree `/tmp/acd-appsec-f429ff7` at `f429ff719f6180466e0e8e4ee775b07358ba6243`, through the previously approved allowlisted Node launcher. The attempt is limited to the local Colima Docker target, local Supabase project `access-control-demo`, and loopback application endpoint `127.0.0.1:3110`. No retry, hosted target, deployment, CI run, application modification or unapproved cleanup is authorized.

This entry records authorization and clears the network-condition blocker only. It does not establish any HTTP execution result or change `ACD-01`, `APP-06`, `DEP-01` or any other finding disposition.

## 19. Phase 2D single-attempt preflight failure — 2026-12-23 (AEDT)

**Overall result:** **BLOCKED — NOT EXECUTED.** The fail-closed preflight exited `1` before the reviewed Node launcher invoked `scripts/container-tests/run-container-tests.mjs`. No HTTP request, Docker build, container start, access-invite creation, authentication session, consultation mutation, or browser smoke occurred.

**Sanitized procedure and source identity:** From `/tmp/acd-appsec-f429ff7`, an allowlisted inline Node preflight imported the reviewed `stage-target.mjs`, `docker.mjs`, and `supabase.mjs` helpers. It checked main and frozen revisions, clean frozen status, the dependency symlink, the exact Colima target, `access-control-demo` Supabase identity, local origin/key presence, project gateway identity, dedicated-resource collisions and port `127.0.0.1:3110`. The main and frozen revision was `f429ff719f6180466e0e8e4ee775b07358ba6243`; the frozen tracked/untracked status was clean. The preflight did not print credentials or raw Supabase environment output.

| Preflight boundary             | Expected                                                                                                                   | Observed / stage reached                                                                                                                                                                                           |                 Exit |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------: |
| Frozen source and dependencies | Main and detached HEAD match the approved SHA; detached worktree clean; dependency symlink resolves to main `node_modules` | All checks passed                                                                                                                                                                                                  | `0` within preflight |
| Docker context target          | `getStageTarget()` accepts the approved `colima` context and pinned socket                                                 | `docker context show` under the approved launcher-equivalent allowlisted environment returned `default`; `getStageTarget()` raised `Unexpected active Docker context`                                              |                  `1` |
| Local Supabase                 | Exact `http://127.0.0.1:54321` origin, required key presence and matching project gateway                                  | Not reached in this fresh preflight because execution stopped at the Docker-context guard                                                                                                                          |              Not run |
| Dedicated resources            | No named container, dedicated image/tag/label or listener on port `3110`                                                   | Post-failure read-only check found no `access-control-demo-appsec-20261222` container, no `access-control-demo:appsec-20261222` tag or stage label, and port `3110` available; this check did not mutate resources |                  `0` |
| HTTP stages                    | Access gate, browser, authentication, role, ownership and lifecycle assertions                                             | Not reached; runner was not invoked                                                                                                                                                                                |              Not run |

The exact pinned Colima and default-context socket endpoints were both `unix:///Volumes/NetacSSD/colima/default/docker.sock`, but the approved launcher-equivalent environment made `docker context show` report `default`. The reviewed helper requires `colima`, so the fail-closed gate stopped the attempt rather than bypassing or changing the launcher or runner.

**HTTP status evidence:** None. No expected-versus-observed application status pair exists because the runner was not invoked. **Ownership/state assertions:** None executed. **Browser smoke:** Not run. **Success marker:** Absent. **Preflight exit:** `1`; **runner exit:** not applicable.

**Cleanup and residuals:** No owned application container was created, so no cleanup operation was required. No new application image, image label, Buildx cache entry, access invite, access-gate cookie, Auth session or consultation fixture was created by this attempt. Existing local Supabase containers/fixtures, npm cache, Playwright cache and detached worktree/dependency symlink remain. The pre-existing main-repository `package.json` and `supabase/.temp/cli-latest` modifications remain untouched.

**Limitation and stop condition:** The single authorized local attempt could not proceed past the required preflight. No runner, launcher environment, source file, fixture, Docker resource or configuration was modified to bypass the failure, and no retry was performed. `ACD-01` remains **OPEN/P1**; `APP-06` remains **OPEN/P1**; `DEP-01` remains **CLOSED**; all other dispositions remain unchanged. Independent AppSec review is required before any further attempt.

## 20. Phase 2D corrected-launcher execution — 2026-12-23 (AEDT)

**Overall result:** **FAIL.** The single authorized HTTP integration execution ran from clean `/tmp/acd-appsec-f429ff7` at `f429ff719f6180466e0e8e4ee775b07358ba6243`. The corrected inline child environment omitted `DOCKER_HOST`, retained `DOCKER_CONTEXT=colima`, verified active context `colima` and endpoint `unix:///Volumes/NetacSSD/colima/default/docker.sock`, preserved allowlisted gate-secret transfer, and invoked the unchanged reviewed runner once. Launcher exit was `1`; the runner success marker was absent.

| Stage / scenario                          |   Expected |                                      Observed |
| ----------------------------------------- | ---------: | --------------------------------------------: |
| Preflight, image build, container startup |       PASS |                                          PASS |
| Application health                        | 2xx / `ok` |                                  `200` / `ok` |
| Supabase Auth health                      |        2xx |                                         `200` |
| Public entry page                         |      `200` |                                         `200` |
| Login without invite                      |      `307` |                                         `307` |
| Consultation list without invite          |      `401` |                                         `401` |
| Invalid invite                            |      `401` |                                         `401` |
| Stage invite insert                       |      `201` |                                         `201` |
| Valid invite redemption                   |      `200` |                                         `200` |
| Invited login page                        |      `200` |                                         `200` |
| Browser smoke                             |       PASS |                                          PASS |
| Invite without login                      |      `307` | No HTTP response; authentication stage failed |

The execution did not reach authenticated sessions, student/admin role checks, cross-student ownership denial, owner readback, consultation creation/lifecycle, or administrator readback. No ownership or mutation-state assertion was therefore observed beyond the earlier unauthenticated access-gate denials.

**Cleanup:** The runner reported `PASS owned container cleanup`. Read-only verification found no `access-control-demo-appsec-20261222` container and no listener on `127.0.0.1:3110`. The dedicated tag was absent, but one image carrying the expected dedicated stage label remained. The existing Buildx/npm/browser caches remain and no ownership of pre-existing cache entries is inferred.

**Local fixture residue:** One `access_invites` row labelled `Container stage integration` remained after the successful `201` insert; the reviewed runner has no invite cleanup stage. No consultation fixture was created because execution stopped before the lifecycle stage. No fixture was deleted or reset, and no retry was performed.

This failed run does not establish an application authorization defect. It only establishes the recorded pass/fail boundary above. `ACD-01` remains **OPEN/P1**; `APP-06` remains **OPEN/P1**; `DEP-01` remains **CLOSED**; all other dispositions remain unchanged pending independent AppSec review.

## 21. Phase 2D diagnostic timeout execution — 2026-12-23 (AEDT)

**Overall result:** **PASS.** One additional authorized run used diagnostic worktree `/Volumes/NetacSSD/code/.appsec-worktrees/acd-http-diagnostic-20261223` at baseline `f429ff719f6180466e0e8e4ee775b07358ba6243`. The only source modifications were a defaulted per-request timeout and safe failure classification in `scripts/container-tests/http.mjs`, plus a `20_000` ms override solely for `Invite without login` in `scripts/container-tests/run-container-tests.mjs`. Syntax, formatting, diff checks, dependency linkage, exact file hashes and the two-file-only source boundary passed. The frozen `/tmp/acd-appsec-f429ff7` worktree remained untouched and clean.

The corrected launcher omitted `DOCKER_HOST`, retained `DOCKER_CONTEXT=colima`, verified `docker context show` as `colima` and endpoint `unix:///Volumes/NetacSSD/colima/default/docker.sock`, and enforced the baseline plus exact diagnostic file hashes. It used container `access-control-demo-appsec-20261223`, image label `access-control-demo:appsec-20261223`, and loopback port `127.0.0.1:3111`; dedicated resource and port checks found no collision.

| Scenario                |                                                                                  Expected |                 Observed |
| ----------------------- | ----------------------------------------------------------------------------------------: | -----------------------: |
| Health                  |                                                                            2xx / Auth 2xx | App `200/ok`; Auth `200` |
| Access gate             | Public `200`; login without invite `307`; list without invite `401`; invalid invite `401` |              All matched |
| Invite flow             |                                       Insert `201`; redemption `200`; invited login `200` |              All matched |
| Browser smoke           |                                                                                      PASS |                     PASS |
| Invite without login    |                                                     `307` with 20-second timeout override |                    `307` |
| Authenticated pages     |                                                                Student `200`; admin `200` |             Both matched |
| Student ownership scope |                                             Both student lists `200`, distinct owner sets |                   Passed |
| Role boundaries         |                    Student→admin `403`; admin→student `403`; admin cross-owner list `200` |              All matched |
| Cross-student mutation  |                                       PATCH `404`; owner readback `200` and row unchanged |                   Passed |
| Lifecycle               |                           Create `201`; complete `200`; cancel `200`; repeat cancel `200` |              All matched |
| Administrator readback  |                                                           `200` and cancelled row visible |                   Passed |

No request-failure classification was emitted because the previously failing request returned `307` within the 20-second bound. Runner and launcher exit codes were both `0`, and the container-integration success marker was present.

**Cleanup and persistence:** The runner reported `PASS owned container cleanup`. Post-run verification found no `access-control-demo-appsec-20261223` container, no dedicated image tag and no listener on `3111`; one untagged stage-labelled image remained, as did one newly created access-invite fixture. The created consultation reached and remained `cancelled`, including successful idempotent repeated cancellation; no fixture deletion or reset was performed. Existing previous-run fixtures/images and caches were untouched. A separate reason-pattern consultation count failed to return a usable read-only result, so fixture disposition relies on the successful `201`/completion/cancellation/readback assertions rather than that follow-up count.

This evidence validates the tested local HTTP paths and ownership/state assertions only. It does not alter `ACD-01`, `APP-06`, `DEP-01`, or another finding disposition; hosted, JWT/PostgREST, CSRF and untested boundaries remain outstanding for independent review.

## 22. Phase 2D credential-preflight recovery re-verification — 2026-12-23 (AEDT)

**Task boundary:** Read-only recovery evidence only. No HTTP runner, Docker build, container creation, browser smoke, fixture operation, reset, hosted request or later assessment phase was executed. This entry appends a current provenance check without rewriting the earlier interruption, authorization or diagnostic records.

| Check | Evidence class | Actual result | Exit |
|---|---|---|---:|
| Main repository state | Read-only Git output | Detached main worktree at `46dfda57cb40f4d29740b0dc584408f749224665`; pre-existing modifications remained in `package.json` and `supabase/.temp/cli-latest` and were not changed by this task | `0` |
| Frozen source state | Read-only Git output | `/tmp/acd-appsec-f429ff7` remained detached, clean and at `f429ff719f6180466e0e8e4ee775b07358ba6243` | `0` |
| Reviewed helper continuity | Git blob comparison | `scripts/container-tests/supabase.mjs` in the frozen worktree and the reviewed `f429ff7` blob both hashed to `88c2bb63326e0ee3abdeba04f62be0034685ecef`; the file was not modified | `0` |
| Corrected credential preflight | Single authorized in-memory execution | `getSupabaseEnvironment({ cliVersion: '2.111.0', dockerHost: 'unix:///Volumes/NetacSSD/colima/default/docker.sock' })` verified exact origin `http://127.0.0.1:54321` and required key presence | `0` |

**Credential handling:** The corrected command printed only `PASS: Local Supabase origin and required key presence verified.` and the fixed `PRECHECK_EXIT=0` line. No credential value, invitation, raw CLI environment output, cookie, token, password or exception detail appeared in the new output or this evidence. The helper captured CLI stdout/stderr in memory.

**Interruption provenance:** The earlier Copilot report remains the source for the original credential-material appearance and the owner's development/demo classification. This re-verification did not infer external compromise or establish an application vulnerability.

**Worktree convention:** Permanent assessment evidence remains under `/Volumes/NetacSSD/code/access-control-demo/docs/appsec/`. The existing `/tmp/acd-appsec-f429ff7` worktree remains valid and was not moved, recreated, deleted or unregistered. Future isolated assessment executions use `/Volumes/NetacSSD/code/.appsec-worktrees/<descriptive-worktree-name>/`. This task did not create or alter that directory.

**Network and execution boundary:** This recovery task did not revalidate host publication bindings or trusted/isolated network status. The original handoff's unresolved-network statement is therefore retained as its point-in-time record; it does not supersede any later owner-confirmation or execution evidence already present in this document. No HTTP integration was run during this re-verification.

**Disposition:** `ACD-01` remains **OPEN/P1**; `APP-06` remains **OPEN/P1**; all `APP-07`–`APP-10`, `AZ-02`–`AZ-05` dispositions are unchanged; `DEP-01` remains **CLOSED**. No vulnerability, severity or finding-status change was established.

## 23. Phase 3 Server Action framework authorization — 2026-12-23 (AEDT)

**Overall result:** **PASS.** The focused production-container harness executed from baseline checkpoint `46dfda57cb40f4d29740b0dc584408f749224665` in `/Volumes/NetacSSD/code/.appsec-worktrees/acd-server-actions-20261223`, with the Phase 3 harness and documentation present as worktree changes. The test application was built once for the successful run as an `linux/amd64` Next.js production image, published only on `127.0.0.1:3114`, and connected to the established local Supabase stack. Application health returned `200/ok`; the Supabase-backed stage invite insertion returned `201`. The original successful-run output is retained separately in `docs/appsec/evidence/phase3-successful-run-primary.txt`.

**Dispatch provenance and attacker capability:** Playwright loaded the actual rendered login, sign-up, forgot-password and update-password forms with a valid invitation. Each operation was submitted through the form so Next.js supplied a fresh build-specific `Next-Action` identifier and the framework-generated request body. The harness retained those payloads in memory, replayed them without changing the action identifier or protocol, and used separate cookie states for no invitation, a tampered invitation, and a valid invitation. Raw action identifiers, payloads, invite values, cookies and tokens were not logged or recorded. The sign-out form was captured from the real protected page after one permitted synthetic-student login.

**Final command class:** The final run invoked `scripts/container-tests/server-action-authorization.mjs` with `node --env-file=...`, the approved local Colima context, `CONTAINER_NAME=access-control-demo-appsec-20261226`, `CONTAINER_IMAGE=access-control-demo:appsec-20261226`, `CONTAINER_PORT=3114`, and the pinned offline Supabase CLI version. The harness enforced the local target, dedicated-name, loopback-port and image-label safeguards from the established Phase 2D helpers. No credential values, invitation values, cookies, tokens or raw action bodies were emitted.

| Action                       | Actor / invitation and authentication state                            | Security requirement                                   | Expected                                      | Actual                                                                                                                                                                    | Outcome | Evidence type                          |
| ---------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------ | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | -------------------------------------- |
| `signInAction`               | No invitation; no Supabase authentication                              | Invitation is required before authentication           | Deny before login                             | Action RSC response `200`, framework redirect target `/`; no action error marker; no auth/access-gate cookie mutation                                                     | PASS    | Real local Server Action HTTP dispatch |
| `signInAction`               | Tampered invitation; no Supabase authentication                        | Invalid invitation is rejected                         | Deny before login                             | Action RSC response `200`, framework redirect target `/`; no action error marker; no auth cookie mutation                                                                 | PASS    | Real local Server Action HTTP dispatch |
| `signInAction`               | Valid invitation; no Supabase authentication                           | Valid invite alone does not authenticate               | Safe form validation; no session creation     | `200`; invalid-email action result rendered; no auth/access-gate cookie mutation                                                                                          | PASS    | Real local Server Action HTTP dispatch |
| `signInAction`               | Valid invitation; existing synthetic student initially unauthenticated | Permit only valid credentials after invitation         | Authenticate and enter protected area         | `/protected` reached and Supabase auth cookie established by the actual action                                                                                            | PASS    | Real local Server Action HTTP dispatch |
| `signUpAction`               | No invitation; no Supabase authentication                              | Invitation is required before account creation         | Deny before sign-up                           | Action RSC response `200`, framework redirect target `/`; no action error marker; no auth cookie mutation                                                                 | PASS    | Real local Server Action HTTP dispatch |
| `signUpAction`               | Tampered invitation; no Supabase authentication                        | Invalid invitation is rejected                         | Deny before sign-up                           | Action RSC response `200`, framework redirect target `/`; no action error marker; no auth cookie mutation                                                                 | PASS    | Real local Server Action HTTP dispatch |
| `signUpAction`               | Valid invitation; no Supabase authentication                           | Invalid input cannot create an account                 | Safe form validation; no account/auth effect  | `200`; invalid-email action result rendered; no auth/access-gate cookie mutation                                                                                          | PASS    | Real local Server Action HTTP dispatch |
| `requestPasswordResetAction` | No invitation; no Supabase authentication                              | Invitation is required before recovery initiation      | Deny before recovery request                  | Action RSC response `200`, framework redirect target `/`; no action error marker; no auth cookie mutation                                                                 | PASS    | Real local Server Action HTTP dispatch |
| `requestPasswordResetAction` | Tampered invitation; no Supabase authentication                        | Invalid invitation is rejected                         | Deny before recovery request                  | Action RSC response `200`, framework redirect target `/`; no action error marker; no auth cookie mutation                                                                 | PASS    | Real local Server Action HTTP dispatch |
| `requestPasswordResetAction` | Valid invitation; no Supabase authentication                           | Invalid input cannot initiate recovery                 | Safe form validation; no recovery/auth effect | `200`; invalid-email action result rendered; no auth/access-gate cookie mutation                                                                                          | PASS    | Real local Server Action HTTP dispatch |
| `updatePasswordAction`       | No invitation; no Supabase authentication                              | Invitation and authenticated user are required         | Deny before password update                   | Action RSC response `200`, framework redirect target `/`; no action error marker; no auth cookie mutation                                                                 | PASS    | Real local Server Action HTTP dispatch |
| `updatePasswordAction`       | Tampered invitation; no Supabase authentication                        | Invalid invitation is rejected                         | Deny before password update                   | Action RSC response `200`, framework redirect target `/`; no action error marker; no auth cookie mutation                                                                 | PASS    | Real local Server Action HTTP dispatch |
| `updatePasswordAction`       | Valid invitation; no Supabase authentication                           | A current authenticated user is required               | Reject before password mutation               | `200`; expired/invalid reset-session result rendered; no auth/access-gate cookie mutation                                                                                 | PASS    | Real local Server Action HTTP dispatch |
| `signOutAction`              | No invitation; synthetic student authenticated                         | Invitation is intentionally not required for sign-out  | Clear current session and redirect            | Action response `200`, framework redirect target `/auth/login`; Supabase auth-cookie clear headers observed; after restoring the gate cookie, `/protected` returned `307` | PASS    | Real local Server Action HTTP dispatch |
| `signOutAction`              | No invitation; no Supabase authentication                              | Sign-out may run without invitation or current session | Safe idempotent dispatch; no session creation | `307` redirect to `/auth/login`; no auth/access-gate cookie mutation                                                                                                      | PASS    | Real local Server Action HTTP dispatch |

**Security conclusion:** No unauthorized authentication was observed, and missing or tampered invitations prevented the tested action-specific markers from being reached. Next.js represented invitation denials as `200` React Server Component action responses with the framework redirect target `/`, not as `401`/`403`; operation-specific validation or reset-session errors were absent from those responses. Valid-invitation negative cases reached the intended invalid-input or invalid-session paths without an authentication-cookie mutation. `signOutAction` remained independent of the invitation gate and the observed session cookie was absent after sign-out.

`issuedSupabaseAuthCookie` means that a Supabase authentication-cookie `Set-Cookie` mutation was observed. It does not distinguish issuance from deletion. For authenticated sign-out, the final aggregate reports `true` because the response carried a cookie mutation; the separate post-action cookie inspection established that no `sb-*` cookie remained.

**Side effects and cleanup:** One disposable stage invite insert returned `201` in each of the initial harness attempt, the corrected harness attempt and the successful retained-evidence attempt. The two earlier attempts were classified as harness failures: a 14-character password triggered the application's 15-character minimum instead of the expected unauthenticated-session path; then a raw `;replace` suffix in Next.js's action redirect header failed a harness string comparison. Both corrective reruns were explicitly owner-authorized, and no unapproved automatic retry occurred. Each run reported `PASS owned container cleanup`; no corresponding container or loopback listener remained. Three stage-labelled untagged images were independently listed after the runs. No retained post-run database inventory independently proves the final invite/visit fixture count. No user-creation, recovery-delivery or password-changing request was intentionally submitted; the sign-up and recovery cases used invalid input, and the password-update case lacked an authenticated user. The tests did not independently inspect user tables, mailbox delivery or password state.

**Limitations / not tested:** No authenticated-user password mutation was attempted because that required separate owner approval. No valid recovery request, recovery email or account creation was attempted, and no independent account, mailbox or password-state verification was performed. Direct JWT/PostgREST, hosted endpoint, CSRF and broader route/method coverage were not performed. Positive login/logout required explicit approval for the final retained-evidence run and used only the existing synthetic demo account. An immutable final image digest or other cryptographic build-input manifest was not retained, so this evidence does not establish immutable build provenance.

**Disposition:** `ACD-01` remains **OPEN/P1**. Phase 3 closes the real-framework Server Action invitation gap for the five defined actions in this local build, but does not close hosted coverage, authenticated password mutation, CSRF, direct Supabase/PostgREST (`APP-06`) or other untested route/method boundaries. `APP-06`, `DEP-01` and all unrelated findings remain unchanged.

## 24. Phase 4 direct Supabase signup and PostgREST matrix — 2026-12-24 (AEDT)

**Overall result:** **CONFIRMED VULNERABILITY — APP-06, MEDIUM.** The owner-authorized local assessment used checkpoint `9433dca9881b100e1d40b0236d88abf43944420f`, a freshly started loopback Supabase project at `http://127.0.0.1:54321`, and synthetic disposable actors. No hosted or production target was contacted.

| Evidence | Run / cases | Result |
| --- | --- | --- |
| Primary final transcript `6bc7ae64-594c-4621-9bbd-507a5c7d1db5` | 32 | 30 PASS; `INV-01` and `INV-02` CONFIRMED |
| Independent repeat `feedd5db-13d6-45dd-8568-b91dfabae859` | 32 | 30 PASS; the same two cases CONFIRMED |
| Earlier complete development repeats `367b8961-5879-4429-97a8-6be6a419c54c` and `adee580c-cef4-4a4d-8bb7-878c4afb6128` | 30 each | 28 PASS and the same two invitation-boundary confirmations |

**Exploit chain:** Direct `POST /auth/v1/signup` created an uninvited Auth user; email confirmation through the public application verification route issued Supabase Auth cookies without an access-gate cookie; password authentication returned a genuine JWT; PostgREST returned the automatically created `student` profile; and an own-owned consultation insert returned `201`. The two final runs independently reproduced the chain.

**Source observation versus execution evidence:** Source at this checkpoint enables general and email signup in `supabase/config.toml`, checks the invitation inside the Next.js signup action in `app/auth/actions.ts`, confirms provider proof in `app/auth/confirm/route.ts`, and creates a student profile for every new Auth user in the initial profiles migration. These observations explain the tested path; the transcript records establish that the local provider accepted it.

**Controls found sound in the tested matrix:** cross-student consultation reads returned no row; foreign and mixed-owner inserts were denied; protected insert/update columns and ownership reassignment were denied; profile escalation was denied; physical DELETE, anonymous and tampered-JWT access, administrator writes and service-role LMS access were denied; and lifecycle transitions remained enforced. No administrator escalation, cross-user read or cross-user mutation was demonstrated. The direct no-invite actor remained limited to student-owned operations under RLS.

**Cleanup:** The disposable environment was reset. The recorded post-reset state contained the three seed users, three profiles and four consultations, zero non-seed users, zero APP-06 marker rows, and zero Mailpit messages; all 12 migrations remained present. These are recorded execution facts from the retained evidence, not a task-time test rerun.

**Limits:** This phase did not establish hosted Supabase signup, gateway, migration, invite-contract or production behavior. It did not retest the complete matrix in Phase 4's later impact run. Artifact hashes and provenance, including the non-authoritative development transcripts, are indexed in `docs/appsec/evidence/phase4-app06/phase4-findings-integration.md`.

**Disposition:** APP-06 remains **OPEN/P1**, severity **MEDIUM**. ACD-01, DEP-01 and every unrelated finding retain their prior dispositions until the later focused Next.js milestone below.

## 25. Phase 4 Next-Action invitation-bypass impact assessment — 2026-12-24 (AEDT)

**Overall result:** **CONFIRMED VULNERABILITY — ACD-01, LOW standalone.** Focused execution at `9433dca9881b100e1d40b0236d88abf43944420f` established a page-invitation bypass using arbitrary `Next-Action` values on GET requests. The original focused transcript completed 10 cases: 6 PASS, 3 provider-identity confirmations, and one confirmed bypass. The final impact transcript completed 8 cases: 3 PASS, 1 actor-provisioning confirmation, two bypass confirmations and 2 defense-in-depth passes.

| Boundary | Confirmed observation |
| --- | --- |
| `/protected` without a forged header | Authenticated no-invite request returned `307` to the invite entry |
| `/protected` with forged `Next-Action` GET | Authenticated student received `200` twice; workspace and the actor's own email rendered |
| Unauthenticated `/protected` with forged header | Redirected to login; no unauthenticated workspace rendered |
| Selected gated auth pages | Six standard requests returned `307`; the same forged-header requests returned `200` and rendered their expected UI |
| Hydrated workspace data | The client called `/api/consultations`; response was `401` and the marker was absent |
| Consultation/admin/demo APIs | Forged-header GET, POST, PATCH and DELETE cases returned `401`; before/after state remained unchanged; no marker or demo credential was returned |

**Exploit boundary:** `lib/access-gate/proxy.ts:21-22,69-70` treats header presence as sufficient proof of a Server Action request and returns before invitation-cookie validation or normal page denial. `/protected` independently verifies the Supabase identity/role but not the visitor invite. The tested route handlers independently call `requireAccessGateSession()` and continued to deny the request.

**Confirmed standalone impact:** An uninvited actor could render invitation-gated page interfaces and, when separately authenticated, view the protected workspace shell and that actor's own email. The bypass did not persist after removing the forged header. Severity is LOW because `/protected` still required a valid provider session and the independently guarded data APIs held.

**Residual limitations:** No unauthorized consultation record, demo credential, protected Next.js API read or mutation, cross-user disclosure, administrator authority or cross-user write was demonstrated. Hosted behavior, a production build, deployment gateway differences, direct PostgREST retesting and unrelated route/method, CSRF, token, dependency and container surfaces were not tested.

**Evidence and provenance:** The original Next.js harness/transcript manifest verified at `phase4-nextjs-invite-*`; the final impact archive verified internally and as a portable archive at SHA-256 `103cd81499dd406d8c4aca6791081353381d959640a81c16b4cdeb7ffddccfac`. The detailed sanitized index is `docs/appsec/evidence/phase4-app06/phase4-findings-integration.md`. The earlier reported `phase4-app06.zip` was not present in the verified local search and was not recreated or substituted.

**Disposition:** ACD-01 remains **OPEN/P1**, severity **LOW** standalone; APP-06 remains **OPEN/P1**, severity **MEDIUM**; DEP-01 remains **CLOSED**. All other findings and previous milestones remain unchanged. No application source, test, database policy or deployment was changed during this documentation phase.

## 26. 27 December evidence reconciliation — 2026-12-27 (AEDT)

**Task class:** Documentation reconciliation only; no new HTTP, Auth, PostgREST, database, application or hosted test was performed. The owner-authoritative [isolated-impact and vulnerability-chain report](appendices/ACD-01_APP-06_Isolated-Impact_and_Vulnerability-Chain_Report_2026-12-27.md) and [vulnerability flow diagrams](appendices/ACD-01_APP-06_Vulnerability-Flow_Diagrams_2026-12-27.md) are retained verbatim.

### Evidence-grade reconciliation

| Grade | Accepted observation | Reconciliation limit |
| --- | --- | --- |
| `[CURRENT]` | Anonymous `GET /protected` without `Next-Action` returned `307` to `/?next=%2Fprotected`; the same request with an arbitrary `Next-Action` value returned `307` to `/auth/login`. | Neither request returned protected-page `200` HTML. This establishes the changed invitation-gate decision, not a full authentication bypass. |
| `[HISTORICAL]` | APP-06 `INV-01` provisioned an uninvited Auth user/student profile. After normal confirmation/sign-in, `INV-02` used a genuine student JWT for an actor-owned direct PostgREST consultation insert (`201`); cross-user readback returned `200 []`. | The direct PostgREST operation did not demonstrate protected Next.js consultation API access. No application invitation session was created. |
| `[HISTORICAL]` | A permitted, authenticated no-invite student historically received the `/protected` workspace shell (`200`) with the forged header, while protected consultation, administrator and demo-account APIs returned `401` without invitation. | The shell observation is not the 27 December anonymous response and did not expose consultation records. |
| `[SOURCE]` | Archived 12 December source explains the `Next-Action` early return, signup/profile behavior and independently protected API controls. | The archived revision was not independently established as the exact revision serving the 27 December requests. |
| `[INFERENCE]` | The APP-06 student-session prerequisite and ACD-01 page-gate bypass compose to the historically observed workspace-shell outcome. | The complete APP-06 → ACD-01 chain was not freshly rerun end-to-end on 27 December. |

### APP-06 test-surface distinction

The Phase 4 record supports a limited direct-provider effect:

1. `INV-01` established unauthorized account/student-profile provisioning.
2. Normal email confirmation/sign-in remained required to obtain an authenticated session.
3. `INV-02` established one actor-owned consultation creation through direct PostgREST with a genuine student JWT (`201`), within the existing student-owned RLS permissions.
4. Cross-user direct PostgREST readback returned an empty result; no role escalation, administrator access or physical deletion was demonstrated.

**Terminology clarification:** The historical §24 label “Exploit chain” describes APP-06's standalone sequence of direct signup, confirmation/sign-in, and actor-owned PostgREST use. It is not the combined APP-06 → ACD-01 vulnerability chain, which additionally requires ACD-01's invitation-gate bypass to reach the historically observed protected workspace shell. The original §24 wording and execution record remain unchanged.

Protected Next.js consultation routes independently rejected uninvited requests with `401`. “PostgREST actor-owned `201`” must therefore not be restated as “protected Next.js API bypass,” cross-user disclosure, administrator takeover or RLS failure.

**Official report §5.2 scope clarification:** The unchanged report's statement that APP-06 in isolation did not demonstrate consultation-data read/write is limited, for reconciliation purposes, to the protected Next.js consultation interfaces. It does not erase the separately accepted historical direct-PostgREST `INV-02` result.

### ACD-01 and combined-chain interpretation

The 27 December `[CURRENT]` pair is a control-versus-variant redirect observation: interception at the invitation gate versus progression to the independent login decision. The earlier authenticated shell `200` remains `[HISTORICAL]`; the complete chain remains `[INFERENCE]` from supported component outcomes. Downstream protected API access was not demonstrated, and the observed chain did not disclose another user's records or administrator capability.

### Integrity limitation

The historical 13-file aggregate SHA-256 `de225e9f20b643cec1401b62f878a21f0af35b18bdab27b42af05d713a91d434` was not reverified because its aggregation recipe is unavailable. All 13 individual file hashes and the separate 11-entry and focused Next.js manifests were checked during preflight and matched their recorded values. This is a methodological limitation, not evidence of file-content corruption.

**Disposition:** APP-06 **MEDIUM, OPEN/P1**; ACD-01 **LOW standalone, OPEN/P1**; DEP-01 **CLOSED**. P1 denotes priority, not severity.

## 27. 28 December APP-06 closure and evidence consolidation — 2026-12-28 (AEDT)

**Owner disposition:** APP-06 is **MEDIUM — CLOSED** after production remediation on `main` / `v2.8.3` at `aac4a5857d76dc31ae1ef88dc384ef7429e5d53a` and owner-verified hosted signup rejection. ACD-01 remains **LOW standalone, OPEN/P1** under temporary risk acceptance until the wider assessment is complete. DEP-01 remains **CLOSED**.

**Consolidated evidence:** The primary APP-06 pack, all methodological transcripts, the supplemental Next.js invite transcript and their harnesses/manifests are retained in `docs/appsec/evidence/phase4-app06/` without rewriting their historical contents. The two 27 December owner reports remain unchanged. The recorded direct-PostgREST `INV-02` actor-owned `201`, its cross-user empty result and the combined-chain limitations remain preserved as supplemental historical evidence.

**Integrity qualification:** The supplemental transcript matches `9daf06ee15acd6306ae77fff8395091ce15837b88bcf264dd338cb41a9d71195`. Its retained harness currently hashes to `69ff0e9732bdb0af9181fcec7104c048a118b59b49db5e6d1b8c238bb8a4d29d`, while the historical manifest records `e2ac00cb981ba0fc2308c2adeb7cf0ef4dd4f98f7e6b0027971168c7bd2b25e8`; neither file was changed to force agreement. The primary APP-06 pack evidence hashes still match; its `app/auth/actions.ts` and `supabase/config.toml` hashes are tied to the pre-remediation assessment commit `9433dca9881b100e1d40b0236d88abf43944420f`.

**Execution boundary:** This section records owner decisions and Git consolidation only. No hosted request, application execution, database operation, build, dependency installation, test or formatter was run. Production `main` and all application, migration, schema and test files remain unchanged by the consolidation.
