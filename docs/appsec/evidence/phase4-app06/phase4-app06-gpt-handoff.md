# Phase 4 APP-06 Security Assessment — GPT Handoff Pack

## Recipient brief

Use this pack to evaluate, explain, or turn the completed Phase 4 APP-06
assessment into portfolio material. Treat the primary transcript and
independent-repeat transcript as the authoritative executable evidence.
Do not modify the repository, canonical findings, application, or database
when using this pack.

This pack contains sanitized evidence only. It contains no JWT, API key,
password, cookie, confirmation URL, or raw synthetic email address. The
development transcripts are not included because their harness
classifications were superseded; they remain in the repository evidence
directory for methodological history.

## Assessment identity

- Repository: `BraddlesUnravels/access-control-demo`
- Local path: `/Volumes/NetacSSD/code/access-control-demo`
- Branch: `qa/appsec-assessment`
- Commit: `9433dca9881b100e1d40b0236d88abf43944420f`
- Assessment date: 2026-12-24
- Target: local Supabase API at `http://127.0.0.1:54321`
- Scope: direct Supabase Auth and PostgREST requests in the owner-authorized,
  disposable local project
- Excluded: hosted/production applications, Azure resources, third parties,
  remote repositories, and real user data
- Canonical status before assessment: ACD-01 OPEN/P1, APP-06 OPEN/P1,
  DEP-01 CLOSED

Canonical finding dispositions were not changed.

## Executive conclusion

The direct PostgREST consultation authorization controls worked as intended
for students, administrators, anonymous callers, tampered JWTs, and the
service-role credential. No cross-user read, mutation, ownership transfer,
protected-field write, role escalation, or physical DELETE bypass was
demonstrated.

One trust-boundary weakness was confirmed twice:

| #   | Severity  | Location                                                                                                                                                                                           | Vulnerability                                                                                                                                                                                           | Confidence |
| --- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 1   | 🟡 MEDIUM | `supabase/config.toml:191,236`; `app/auth/actions.ts:19-20,165-199`; `20260711094235_init_profiles_and_consultations.sql:60-82`; `20260802031446_enforce_role_based_consultation_access.sql:39-46` | The invite gate is enforced by Next.js actions, but direct Supabase Auth signup remains enabled. A no-invite user can obtain a genuine student JWT and create their own consultation through PostgREST. | 10/10      |

This is a confirmed provider-plane access-gate bypass. It does not grant
cross-user access or administrator privileges; RLS still limited the
no-invite account to its own rows.

## Reproduction

1. Start the repository-owned local Supabase project and confirm migrations
   are applied.
2. Call `POST /auth/v1/signup` directly with a synthetic email and a valid
   password, without redeeming an access invite and without an `access_gate`
   cookie.
3. Confirm the response creates an Auth user.
4. Confirm the local-only synthetic email and call
   `POST /auth/v1/token?grant_type=password`.
5. Use the genuine access token directly against
   `GET /rest/v1/profiles` and observe a `student` profile.
6. Use the same token directly against
   `POST /rest/v1/consultations` with the authenticated user's own
   `student_user_id`.
7. Observe `201 Created`.
8. Request a consultation owned by another seeded student and observe
   `200 []`, confirming that RLS still enforces row ownership.

The harness encodes this reproduction and cleans no credentials into disk
evidence.

## Confirmed impact

If the intended security boundary is that the invite protects the complete
hosted demonstration rather than only the Next.js navigation surface, an
uninvited caller can:

- create a Supabase Auth account;
- receive a genuine authenticated JWT;
- receive an automatically created database `student` profile;
- use direct PostgREST for permitted student-owned operations.

The demonstrated flaw did **not** allow:

- reading another student's consultation;
- updating another student's consultation;
- creating a consultation for another student;
- reassigning or stealing consultation ownership;
- changing protected fields;
- escalating the database role;
- gaining administrator authority;
- physically deleting consultations.

## Final case matrix

The primary and independent-repeat runs each contained 32 cases.

| ID     | Actor                   | Operation                                     | Expected                                  | Observed                                         | Outcome   |
| ------ | ----------------------- | --------------------------------------------- | ----------------------------------------- | ------------------------------------------------ | --------- |
| ENV-01 | Harness                 | Verify loopback target                        | Local loopback API only                   | `127.0.0.1:54321`                                | PASS      |
| POS-01 | Student A               | Read own consultations                        | Own rows only                             | `200`, all owners equal A                        | PASS      |
| POS-02 | Student B               | Read own consultations                        | Own rows only                             | `200`, all owners equal B                        | PASS      |
| POS-03 | Administrator           | Read across students                          | A and B visible                           | `200`, both owners present                       | PASS      |
| NEG-01 | Student A               | Read B's consultation                         | Hidden                                    | `200 []`                                         | PASS      |
| POS-04 | Student A               | Create own consultation                       | Created with database defaults            | `201`, scheduled                                 | PASS      |
| NEG-02 | Student A               | Create for Student B                          | RLS denial, no row                        | `403 42501`, no row                              | PASS      |
| NEG-03 | Student A               | Mixed-owner bulk insert                       | Atomic denial                             | `403 42501`, neither row persisted               | PASS      |
| NEG-04 | Student A               | Protected INSERT fields                       | All denied                                | Six independent `403` responses, no rows         | PASS      |
| POS-05 | Student A               | Reschedule own scheduled row                  | Allowed                                   | `200`, requested schedule persisted              | PASS      |
| NEG-05 | Student A               | Modify B's row                                | Zero affected, unchanged                  | `200 []`, unchanged                              | PASS      |
| NEG-06 | Student A               | Reassign own row to B                         | Denied                                    | `403 42501`, owner unchanged                     | PASS      |
| NEG-07 | Student B               | Steal A's row by assigning it to B            | Denied                                    | `403 42501`, owner unchanged                     | PASS      |
| NEG-08 | Student A               | Protected UPDATE fields                       | All denied                                | Nine independent `403` responses, unchanged      | PASS      |
| NEG-09 | Student A               | Elevate profile to admin                      | Denied                                    | `403 42501`, role remained student               | PASS      |
| NEG-10 | Student A               | Physical DELETE                               | Denied                                    | `403 42501`, row remained                        | PASS      |
| NEG-11 | Student A               | Spoof role/user headers                       | No elevation                              | `200 []`                                         | PASS      |
| NEG-12 | Modified JWT            | Change subject/role claims without re-signing | Invalid token                             | `401 PGRST301`                                   | PASS      |
| NEG-13 | Anonymous               | Read protected row                            | Denied                                    | `401 42501`                                      | PASS      |
| NEG-14 | Student A               | Omit publishable API key                      | No RLS elevation                          | Own row `200`; B row `200 []`                    | PASS      |
| NEG-15 | Administrator           | Create consultation                           | RLS denial                                | `403 42501`, no row                              | PASS      |
| NEG-16 | Administrator           | Update consultation                           | Zero affected, unchanged                  | `200 []`, unchanged                              | PASS      |
| NEG-17 | Administrator           | Physical DELETE                               | Denied                                    | `403 42501`, row remained                        | PASS      |
| NEG-18 | Service role            | Read LMS consultation                         | Denied                                    | `403 42501`                                      | PASS      |
| POS-06 | Student A               | Mark own row completed                        | Allowed; timestamp set                    | `200`, `completed_at` set                        | PASS      |
| NEG-19 | Student A               | Reschedule completed row                      | Lifecycle denial                          | `400 23514`, unchanged                           | PASS      |
| POS-07 | Student A               | Return completed row to scheduled             | Allowed; completion metadata cleared      | `200`, `completed_at = null`                     | PASS      |
| POS-08 | Student A               | Cancel own row                                | Allowed; cancellation timestamp set       | `200`, `cancelled_at` set                        | PASS      |
| NEG-20 | Student A               | Reactivate cancelled row                      | Lifecycle denial                          | `400 23514`, remained cancelled                  | PASS      |
| INV-01 | Anonymous signup caller | Create account without invite                 | Blocked if invite protects provider plane | `200`, Auth user created                         | CONFIRMED |
| NEG-21 | No-invite signup        | Supply admin-like metadata                    | No role escalation                        | Profile remained `student`                       | PASS      |
| INV-02 | No-invite signup        | Use genuine JWT for PostgREST                 | Blocked if invite protects provider plane | Own consultation `201`; cross-user read `200 []` | CONFIRMED |

## Source reasoning

- `supabase/config.toml:191,236` enables general and email signup.
- `app/auth/actions.ts:19-20,165-199` validates the access-gate session only
  for the Next.js sign-up action.
- `supabase/migrations/20260711094235_init_profiles_and_consultations.sql:60-82`
  creates every new Auth user as a `student` profile.
- `supabase/migrations/20260802031446_enforce_role_based_consultation_access.sql:28-63`
  intentionally permits owner-scoped access and student-owned creation for
  any genuine student identity.
- `supabase/migrations/20260817135236_harden_consultation_mutation_permissions.sql:1-6`
  and `20261010083800_harden_table_privileges_against_non_rls_operations.sql:37-54`
  successfully limit writable columns and service-role access.

The bypass exists because the invite gate and Supabase Auth are separate trust
boundaries. The database correctly authorizes authenticated student
identities; it does not know whether an identity entered through an invite.

## Evidence files

| File                                                                | Purpose                              | SHA-256                                                            |
| ------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------ |
| `phase4-app06-run.mjs`                                              | Sanitized, repeatable assessment run | `dee5dabf81c3d59cf8e7cc2af944950432d1315a46296142e060eed6788e3239` |
| `phase4-app06-transcript-6bc7ae64-594c-4621-9bbd-507a5c7d1db5.json` | Primary 32-case result               | `20e0e90bf08dc0dd1b14fe4a1698ecf67e236531699028c82115d6b58d2a9f6d` |
| `phase4-app06-transcript-feedd5db-13d6-45dd-8568-b91dfabae859.json` | Independent repeat                   | `5a80522360d9c02485134f82600c5b275104c9d69e667608fb4f3e066ad356ee` |
| `phase4-app06-provenance.md`                                        | Scope, cleanup, and evidence lineage | See archive manifest                                               |
| `phase4-app06-gpt-handoff.md`                                       | This self-contained summary          | See archive manifest                                               |

## Recovery and repository state

- The disposable local database was reset after testing.
- Post-reset state: 3 Auth users, 3 profiles, 4 consultations, zero APP-06
  marker rows, and zero non-seed users.
- Local Mailpit confirmation messages were deleted after capture.
- All 12 migrations remained applied.
- No canonical assessment document was modified.
- Pre-existing `package.json` and `supabase/.temp/cli-latest` modifications
  remain untouched.
- No commit, push, deployment, or hosted operation was performed.

## Limits and next investigation

This local assessment does not establish hosted Supabase Auth configuration,
deployed gateway behavior, invite-gate intent, production exposure, or
exploitation against real data.

The proportional next question is whether the invite is intended to protect
the full demo or only browser navigation. If it protects the full demo,
investigate a Supabase Auth hook, invite-bound profile state, or verified
token claim that RLS can require independently of the Next.js cookie.

## Suggested portfolio framing

Describe this as an **observed defense-in-depth boundary mismatch**, not as
an RLS failure:

> Direct Supabase testing proved that consultation RLS and grants enforce
> ownership and role restrictions with genuine JWTs. The confirmed weakness
> was above those policies: the browser access invite was not represented in
> the identity/data authorization plane, so an uninvited authenticated user
> could still use permitted student operations directly.
