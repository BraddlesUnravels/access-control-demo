# Phase 4 APP-06 Working Evidence Provenance

## Assessment identity

- Repository: `BraddlesUnravels/access-control-demo`
- Branch: `qa/appsec-assessment`
- Commit: `9433dca9881b100e1d40b0236d88abf43944420f`
- Assessment date: 2026-12-24
- Target: local Supabase API at `http://127.0.0.1:54321`
- Scope: direct Supabase Auth and PostgREST requests in the owner-controlled,
  disposable local project
- Hosted, remote, third-party, Azure, and production targets: not tested

## Harness

`phase4-app06-run.mjs`:

- derives local connection values from `supabase status -o env`;
- holds API keys and JWTs only in process memory;
- refuses non-loopback API targets;
- creates unique synthetic marker values;
- uses genuine local Supabase Auth-issued JWTs;
- records sanitized HTTP status, SQL/PostgREST code, owner/row fingerprints,
  and independent before/after readbacks;
- stores no passwords, JWTs, API keys, cookies, confirmation links, or
  confirmation-token values in evidence;
- preserves a separate transcript for every successful run.

Harness SHA-256:
`dee5dabf81c3d59cf8e7cc2af944950432d1315a46296142e060eed6788e3239`

## Primary and independent-verification transcripts

| Role                 | Run                                    | Cases | Result               | SHA-256                                                            |
| -------------------- | -------------------------------------- | ----: | -------------------- | ------------------------------------------------------------------ |
| Primary expanded run | `6bc7ae64-594c-4621-9bbd-507a5c7d1db5` |    32 | 30 PASS, 2 CONFIRMED | `20e0e90bf08dc0dd1b14fe4a1698ecf67e236531699028c82115d6b58d2a9f6d` |
| Independent repeat   | `feedd5db-13d6-45dd-8568-b91dfabae859` |    32 | 30 PASS, 2 CONFIRMED | `5a80522360d9c02485134f82600c5b275104c9d69e667608fb4f3e066ad356ee` |

Both final transcripts confirmed `INV-01` and `INV-02`. All other cases
passed in both runs, including cross-user read/mutation, foreign and bulk
inserts, ownership reassignment and theft, every protected INSERT/UPDATE
column, physical DELETE, profile-role escalation, anonymous/tampered JWT
access, administrator writes, service-role LMS access, and lifecycle controls.

## Development transcripts

The following earlier runs are preserved as methodological history and are
not the authoritative final evidence:

| File                                                                | SHA-256                                                            | Status                                                                                                            |
| ------------------------------------------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `phase4-app06-transcript.json`                                      | `5d07231fc02634aedbf0849e4d56c18e3dc29b2817c06b8128978f975bd6155b` | Initial-run classification later corrected; missing publishable API key is not an authorization secret or bypass. |
| `phase4-app06-transcript-ac95ef56-1fb2-49a2-bd00-b64f5e8bfecb.json` | `d676ae9e12a0d78a0d60ece9b1f967b95f6bca1956771d24fdeba02e088e2086` | Signup response shape corrected; confirmation URL extraction was still incomplete.                                |
| `phase4-app06-transcript-367b8961-5879-4429-97a8-6be6a419c54c.json` | `d075b96cb8d6585e1b497a94e31bcad096c4fbe1bd74d5a4d161c58f03c77515` | Complete 30-case reproduction.                                                                                    |
| `phase4-app06-transcript-adee580c-cef4-4a4d-8bb7-878c4afb6128.json` | `7ab100473ddbbe0ef65384049d418f18648f488718d8203d00fa6207722fe2b1` | Independent complete 30-case reproduction.                                                                        |

## Local database verification

The local stack was freshly started with no pre-existing Supabase containers.
All 12 repository migrations were applied, including:

- `20260802031446_enforce_role_based_consultation_access.sql`
- `20260817135236_harden_consultation_mutation_permissions.sql`
- `20261010083800_harden_table_privileges_against_non_rls_operations.sql`

Before cleanup, the disposable environment contained 10 Auth users, 10
profiles, 14 consultations, and 10 APP-06 marker consultations.

Cleanup used the authorized disposable-environment reset:

- `supabase db reset`: passed;
- post-reset Auth users: 3, with 0 non-seed users;
- post-reset profiles: 3;
- post-reset consultations: 4, with 0 APP-06 marker rows;
- local Mailpit messages before deletion: 7;
- local Mailpit messages after deletion: 0;
- repository migrations after reset: all 12 present.

The local Supabase containers remain available. No canonical assessment
document was modified, committed, pushed, or deployed. The pre-existing
`package.json` and `supabase/.temp/cli-latest` modifications remain unchanged.
