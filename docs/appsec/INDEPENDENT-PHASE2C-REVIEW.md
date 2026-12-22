# Independent Phase 2C runner review — 2026-12-22 (AEDT)

**Decision:** CONDITIONAL GO for **Phase 2D environment preparation only**. Container HTTP integration remains **BLOCKED / NOT EXECUTED** pending separate owner approval, prerequisites and a fresh pre-execution check.

**Reviewed:** `appsec-phase2c-review.zip` supplied by the owner; source revision baseline `cac0245260c869661730a27415e222be0ea5ea1c`. No Docker, Supabase, browser, Colima or application HTTP operation was performed during this independent review.

## Direct source observations

- `scripts/container-tests/stage-target.mjs:4-7,49-139`: approved Colima Unix socket paths, context/profile consistency, explicit Docker-host binding and `default` Buildx `docker`-driver checks. Hosted Ubuntu profile remains distinct; real CI execution was not verified.
- `scripts/container-tests/supabase.mjs:7-15,58-105,108-141`: the external Supabase API must be the exact localhost origin before use of the service key; provider fetches reject off-origin requests and redirects.
- `scripts/container-tests/docker.mjs:25-65,67-93`: checks container/image/port collisions and the expected Supabase gateway identity/network/port. The checks have race conditions but later checks and immutable image-ID use reduce the risk of affecting unrelated resources.
- `scripts/container-tests/run-container-tests.mjs:96-130,138-211,250-295,709-735`: required Chromium check and target preflight precede build; container binds to `127.0.0.1`; invite creation occurs after build/health/initial gate denials; teardown targets the container ID created during the run, not a reusable name; CI success marker is emitted only on clean completion.
- `scripts/container-tests/http.mjs:104-166` and runner `:543-566`: fixed scenario labels and sanitized expected/actual HTTP status messages; owner-authenticated readback checks the denied cross-student mutation had no observable row changes.
- `.dockerignore:9-21`: common environment files, `.npmrc`, private keys and SSH directories excluded from normal build context. This is defense in depth, not a guarantee that no secrets can ever enter the build context.
- `.github/workflows/container-stage.yml:31-38,115-152` and `stage-target.mjs:55-75`: source-level compatibility with the existing hosted Ubuntu workflow, CLI 2.114.0, default identifiers/port and expected success marker. CI has not been executed with the patch.

## Independent checks

- `node --check` on all **six** supplied `.mjs` files: PASS.
- `git apply --check` and `git apply --check --whitespace=error` for `runner-changes.patch` against a **clean** checkout at `cac0245`: PASS. Tracked patch covers six files, +446/-196.
- Previous reviewed `findings-log.md` is an exact prefix of the supplied Phase 2C findings log; six lines were appended. `integration-test-evidence.md` updates its live stage summary and appends the Phase 2C section. Earlier dated history is retained.
- Copilot **reported** 39/39 isolated mocked safety tests passing. This reviewer did not independently execute Vitest or any integration test.

## Remaining execution gates and cautions

1. **Browser:** the pinned Playwright 1.62.1 Chromium executable is missing. Install only after explicit owner approval. The runner checks it before starting side effects.
2. **CLI cache:** the runner forces `npx --offline --yes supabase@2.111.0 status`; owner report says that exact npm cache package is missing. It must be provisioned and its offline resolution verified. Otherwise the run fails before the build.
3. **Resources:** Colima has 2 CPUs/2 GiB RAM. Increase to approximately 4 CPUs/6 GiB if the macOS host has capacity. This is a build reliability recommendation, not an established minimum, and requires explicit approval because restarting Colima affects local services.
4. **Packaging:** `stage-target.mjs` is new and not represented in the tracked `runner-changes.patch`. It and the safety test/documentation must be explicitly included in the eventual commit; otherwise the runner imports a missing module on CI. Verify `git status --short` and staged files.
5. **Known residual effects:** build cache and an untagged label-marked image persist; successful test creates a local invite, visit, Auth session metadata and a cancelled consultation; failure may leave partial fixtures or (if cleanup fails) the created container. The suite is not designed for automatic retries or fixture deletion.
6. **Evidence scope:** passing this HTTP suite would provide only app-mediated local gate, role, and ownership results; it would not establish real Server Action dispatch, unsupported method behavior, standalone PostgREST/JWT checks, CSRF security or hosted parity.
7. **Release confidence:** mocked Ubuntu CI selection is not proof of actual CI success. Test the workflow only under an independently approved CI plan, not as part of this local assessment.

## Register disposition

- `ACD-01` OPEN/P1; no observed integration HTTP response yet.
- `APP-06` OPEN/P1; previously reported local PostgreSQL execution retained (7 RLS + 4 validation + 7 implemented access-gate blocks, transaction rollback, exit 0); HTTP/JWT and hosted parity remain unresolved.
- `DEP-01` CLOSED. All other finding IDs/statuses remain unchanged.

**Next authorized boundary:** owner may separately approve Phase 2D environment preparation. Following preparation, repeat the no-collision/local-gateway checks and seek another explicit approval before the first fixture-producing HTTP integration run. No automatic cleanup or retry.
