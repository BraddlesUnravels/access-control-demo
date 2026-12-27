# Phase 4 findings and evidence integration checkpoint

## Purpose and scope

This sanitized checkpoint integrates the recorded 2026-12-24 Phase 4 results for APP-06 and ACD-01. The retained loopback harnesses and transcripts contain synthetic fixtures and repository-known demo credentials, but no runtime tokens, cookies, invite values, confirmation links or large archives.

- Assessment commit: `9433dca9881b100e1d40b0236d88abf43944420f`
- Branch at execution: `qa/appsec-assessment`
- Assessment target: owner-controlled local loopback Supabase and Next.js services
- Authorized evidence class: recorded local execution and independently verified file hashes
- Hosted, production, third-party and non-loopback targets: not tested
- Current dispositions: APP-06 CLOSED (MEDIUM, 2026-12-28); ACD-01 OPEN/P1 (LOW standalone, temporarily risk-accepted); DEP-01 CLOSED
- P1 is an investigation/remediation priority, not vulnerability severity.

## Confirmed findings

| Finding | Working severity | Failed requirement | Confirmed result | Demonstrated bound |
| --- | --- | --- | --- | --- |
| APP-06 — direct Supabase signup invitation bypass | MEDIUM | The invitation requirement applies before a provider identity can be created and activated | Direct local Auth signup created an account; confirmation and password login produced a genuine JWT; a student profile was created; direct PostgREST created an actor-owned consultation | No cross-user data, role escalation, administrator authority or physical DELETE |
| ACD-01 — forged `Next-Action` invitation bypass | LOW standalone | Gated GET pages cannot delegate authorization to client-controlled action transport metadata | Arbitrary `Next-Action` GET values rendered `/protected` for an authenticated uninvited student and six selected auth pages without an access invite | No consultation record, demo credential, protected API read/mutation or persistent access without the forged header |

## Evidence lineage

### Authoritative APP-06 execution artifacts

| Artifact | Role | SHA-256 |
| --- | --- | --- |
| `phase4-app06-run.mjs` | Executable local harness retained in this directory | `dee5dabf81c3d59cf8e7cc2af944950432d1315a46296142e060eed6788e3239` |
| `phase4-app06-transcript-6bc7ae64-594c-4621-9bbd-507a5c7d1db5.json` | Primary final 32-case result: 30 PASS, 2 CONFIRMED | `20e0e90bf08dc0dd1b14fe4a1698ecf67e236531699028c82115d6b58d2a9f6d` |
| `phase4-app06-transcript-feedd5db-13d6-45dd-8568-b91dfabae859.json` | Independent final 32-case repeat: 30 PASS, 2 CONFIRMED | `5a80522360d9c02485134f82600c5b275104c9d69e667608fb4f3e066ad356ee` |
| `phase4-app06-gpt-handoff.md` | Sanitized summary and case matrix | `81291a4e5506e7425e93997c5c9e9306b890658453698d8af6634220a010a285` |
| `phase4-app06-provenance.md` | Scope, cleanup and evidence lineage | `8dbae5f2ba3b92787b8021e02b16e93e72476f47d3076d957e856781725885d9` |
| `phase4-app06-gpt-pack-manifest.sha256` | Verified manifest | `272522660fdbbeae778f59af73f457e1a283f82055884a4551522f7799654893` |

`phase4-app06-gpt-pack-manifest.sha256` and independent local file hashing matched for every listed file.

### Preserved APP-06 development history

These records are methodological history, not the final authoritative result.

| Artifact | Observation | SHA-256 |
| --- | --- | --- |
| `phase4-app06-transcript.json` | Initial 28-case run; a missing publishable key was later corrected as a non-secret, non-bypass observation | `5d07231fc02634aedbf0849e4d56c18e3dc29b2817c06b8128978f975bd6155b` |
| `phase4-app06-transcript-ac95ef56-1fb2-49a2-bd00-b64f5e8bfecb.json` | Signup response handling correction; confirmation extraction incomplete | `d676ae9e12a0d78a0d60ece9b1f967b95f6bca1956771d24fdeba02e088e2086` |
| `phase4-app06-transcript-367b8961-5879-4429-97a8-6be6a419c54c.json` | Complete 30-case reproduction | `d075b96cb8d6585e1b497a94e31bcad096c4fbe1bd74d5a4d161c58f03c77515` |
| `phase4-app06-transcript-adee580c-cef4-4a4d-8bb7-878c4afb6128.json` | Independent complete 30-case reproduction | `7ab100473ddbbe0ef65384049d418f18648f488718d8203d00fa6207722fe2b1` |

### ACD-01 focused and impact evidence

| Artifact | Role | SHA-256 |
| --- | --- | --- |
| `phase4-nextjs-invite-run.mjs` | Focused Next.js harness retained in this directory; historical manifest hash does not match the retained file at consolidation time | `e2ac00cb981ba0fc2308c2adeb7cf0ef4dd4f98f7e6b0027971168c7bd2b25e8` (historical manifest) |
| `phase4-nextjs-invite-transcript-d24cbb2b-9030-40b5-8b81-c839517f0fcf.json` | Ten-case focused transcript | `9daf06ee15acd6306ae77fff8395091ce15837b88bcf264dd338cb41a9d71195` |
| `phase4-nextjs-invite-evidence-d24cbb2b-9030-40b5-8b81-c839517f0fcf.sha256` | Focused evidence manifest | `bfbdf68611853b8d0de4f5b146ba5fe2e8390366afd1a683e5ab8d4307c3f92e` |
| `assessment-report.md` | Final impact report | `ae23d53743689cbb2bb48c32c3cf99a638f82668aab4c462c8ade6a8914370b8` |
| `impact-assessment-run.mjs` | Impact harness; retained outside this proposed tracked diff | `c03b5f73655bb7af69dbd9d9803f73a96e8d93ba396af9a79c5ef482f5ee68e3` |
| `phase4-app06-impact-transcript-3ab4c821-7890-4a38-902b-7857fc30c8fd.json` | Final eight-case impact transcript | `cc46c24862a78a6b1cfb3d3cb3310ee90d4a5264843dcdb4075519f8517ead98` |
| `phase4-app06-impact-evidence-3ab4c821-7890-4a38-902b-7857fc30c8fd.sha256` | Impact evidence manifest | `2c7c9c8f75b9c4937e2291825d4f8f254ee6e15e4862d2d240552b7e8d212e81` |

The focused and impact manifest entries were recorded as matching during the earlier assessment. The impact archive's internal `SHA256SUMS` also matched. The 28 December consolidation check qualified the focused harness record as described below.

## Portable archive provenance

The verified portable archive is:

- File: `phase4-app06-impact-20261224T2348-ae7f31.tar.gz`
- SHA-256: `103cd81499dd406d8c4aca6791081353381d959640a81c16b4cdeb7ffddccfac`
- Verified local locations:
  - Verified owner-retained download copy (external to the repository): `phase4-app06-impact-20261224T2348-ae7f31.tar.gz`
  - Verified assessment-session backup copy (external to the repository): `phase4-app06-impact-20261224T2348-ae7f31.tar.gz`
- Archive contents: the impact report, impact transcript, executable impact harness, evidence manifest and `SHA256SUMS`.

The archive and its extracted copy are external to this repository change. Their presence and hashes are recorded here without claiming that they are committed.

An earlier untracked `phase4-app06.zip` was reported in an earlier assessment state and then described as missing. A fresh local search found no such file. It was not deleted, recreated or silently replaced by the verified tarball.

## Source-code observations

- `supabase/config.toml` enables general and email signup.
- `app/auth/actions.ts` enforces the invitation within the Next.js signup action; direct provider signup does not traverse that action.
- The initial profiles migration creates a `student` profile for each new Auth user.
- `app/auth/confirm/route.ts` validates provider proof and can establish Supabase authentication cookies; it does not issue an access-gate cookie.
- `lib/access-gate/proxy.ts` defines a Server Action by `Next-Action` header presence and returns early before normal invitation validation.
- `app/protected/page.tsx` requires an authenticated Supabase role context but does not independently require an access-gate session.
- Protected consultation, administrator and demo-account route handlers independently call the access-gate session requirement.

These source observations are consistent with, but are not substitutes for, the recorded execution evidence.

## Recorded execution evidence

### APP-06

- Final primary and independent-repeat runs: 32 cases each.
- Each final run: 30 PASS and two confirmed cases.
- `INV-01`: direct no-invite Auth signup returned a successful provider result and created a user.
- `INV-02`: the confirmed no-invite account authenticated with a genuine JWT and created its own consultation through PostgREST.
- The same final case also received an empty cross-user readback.

Passing controls included owner-only reads, foreign and bulk insert denial, protected-column denial, ownership reassignment and theft denial, profile role escalation denial, physical DELETE denial, tampered-JWT and anonymous denial, administrator write denial, service-role LMS denial and consultation lifecycle restrictions.

### ACD-01

- The focused transcript recorded three provider identity/activation confirmations, six passing controls and one page-bypass confirmation.
- The impact transcript confirmed the actor-provisioning chain, reproduced the `/protected` bypass twice and confirmed the same behavior across six selected invitation-gated authentication pages.
- Unauthenticated `/protected` still required a Supabase login even with the header.
- The browser-rendered workspace showed the actor's own email; the client consultation request returned `401` and exposed no marker.
- Forged-header consultation read/create/update/cancel, administrator read and demo-account read requests all returned `401` without a tested state change.

## Severity rationale

APP-06 is MEDIUM because an unauthenticated network caller can create and activate an uninvited provider identity and use the student-owned data capabilities already granted by RLS. No privilege escalation, cross-user confidentiality loss or administrator write was demonstrated.

ACD-01 is LOW standalone because the observable gain is page/UI presentation and the actor's own authenticated identifier. The `/protected` path still requires a valid provider session, and the tested protected APIs independently enforced the invitation requirement. The issue is nevertheless a real access-control weakness and compounds APP-06 in an end-to-end portfolio scenario.

## Cleanup, remaining limitations and integrity controls

- Recorded cleanup restored three seed users, three profiles and four consultations, with zero non-seed users, zero APP-06 marker rows and zero Mailpit messages.
- Original executable harnesses contain existing repository-known local demo fixture credential literals and perform state-changing local work. They require separate authorization and a disposable loopback environment before execution.
- No original transcript or manifest was modified.
- No archive, runtime token, cookie value, invite value, raw synthetic email, or raw confirmation link is included in retained evidence. The harnesses use repository-known demo fixture passwords and generated synthetic addresses; transcripts sanitize those values.
- Hosted configuration and reachability, deployed migration parity, production/deployment-gateway behavior, a production build and exhaustive route/method coverage remain untested.
- No cross-user or administrator impact was inferred from passing controls.

## 27 December documentation reconciliation

The original Phase 4 observations above are preserved. The owner's controlling [isolated-impact and vulnerability-chain report](../../appendices/ACD-01_APP-06_Isolated-Impact_and_Vulnerability-Chain_Report_2026-12-27.md) and [vulnerability flow diagrams](../../appendices/ACD-01_APP-06_Vulnerability-Flow_Diagrams_2026-12-27.md) are retained verbatim; this addendum reconciles them with the original INV-01, INV-02 and ACD-01 records rather than rewriting those records.

### APP-06 accepted scope

- **[HISTORICAL] INV-01:** Uninvited direct Supabase Auth signup created an account and its default student profile.
- **[HISTORICAL] INV-02:** After the normal confirmation/sign-in sequence, the account's genuine student JWT created an actor-owned consultation through direct PostgREST (`201`). Cross-user readback returned `200 []`.
- **[HISTORICAL]** The protected Next.js consultation APIs independently returned `401` for uninvited access. Signup did not create an `access_gate` invitation session.
- The actor-owned direct PostgREST write is limited to provider-plane/student data operations allowed by the existing RLS model. It is not a protected Next.js API bypass, cross-user disclosure, administrator access or RLS failure.
- The scope clarification for unchanged official report §5.2 is that its no-consultation-read/write wording concerns the protected Next.js consultation interfaces, not the separately recorded actor-owned direct PostgREST `INV-02` operation.

### ACD-01 and combined chain

- **[CURRENT]** The anonymous control returned `307` to `/?next=%2Fprotected`; adding an arbitrary `Next-Action` header changed the result to `307` to `/auth/login`. Neither current request returned protected-page `200`.
- **[HISTORICAL]** A separately authenticated no-invite student returned `200` for the workspace shell with the forged header; protected consultation APIs still returned `401`.
- **[INFERENCE]** APP-06 can satisfy the authenticated-student prerequisite and ACD-01 can bypass the invitation gate for page navigation. The complete chain was not freshly rerun end-to-end on 27 December, and no protected consultation API access, cross-user disclosure, durable invitation, full authentication bypass or administrator takeover was demonstrated.
- **[SOURCE]** The archived 12 December source revision corroborates the mechanism and separate controls, but it has not been independently established as the exact revision serving the 27 December requests.

### Integrity qualification

The recorded 13-file aggregate SHA-256 `de225e9f20b643cec1401b62f878a21f0af35b18bdab27b42af05d713a91d434` remains historical only. Its aggregation recipe was not preserved, so aggregate equivalence was not reverified. All 13 recorded individual hashes and the applicable separate manifests matched during the 27 December preflight; no content mismatch was identified, and the unresolved recipe is not evidence of corruption.

## 28 December consolidation and closure

The owner closed APP-06 as **MEDIUM** on 28 December 2026 after production remediation at `main` / `v2.8.3` commit `aac4a5857d76dc31ae1ef88dc384ef7429e5d53a` was deployed and hosted signup rejection was verified. ACD-01 remains **LOW standalone, OPEN/P1** under temporary owner risk acceptance until completion of the wider assessment. DEP-01 remains **CLOSED**.

The original APP-06 transcripts continue to preserve the limited direct-PostgREST `INV-02` result: one actor-owned consultation `201`, an empty cross-user readback, and no role escalation, administrator access, physical DELETE or RLS failure. The combined APP-06 → ACD-01 chain remains a component-supported inference; it was not freshly rerun end-to-end.

The 28 December integrity review confirmed the supplemental Next.js transcript at `9daf06ee15acd6306ae77fff8395091ce15837b88bcf264dd338cb41a9d71195`. The retained focused harness hashes to `69ff0e9732bdb0af9181fcec7104c048a118b59b49db5e6d1b8c238bb8a4d29d`, not the manifest's recorded `e2ac00cb981ba0fc2308c2adeb7cf0ef4dd4f98f7e6b0027971168c7bd2b25e8`. Both artifacts are preserved unchanged. The primary APP-06 evidence pack hashes match; its source-file hashes are historical to assessment commit `9433dca9881b100e1d40b0236d88abf43944420f`, so the remediated `app/auth/actions.ts` and `supabase/config.toml` no longer match by design.

**Current disposition:** APP-06 **MEDIUM — CLOSED (28 December 2026)**; ACD-01 **LOW standalone — OPEN/P1 with temporary risk acceptance**; DEP-01 **CLOSED**. P1 is priority, not severity.
