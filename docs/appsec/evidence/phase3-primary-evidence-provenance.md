# Phase 3 Primary Evidence Provenance

## Artifact

- Primary transcript: `phase3-successful-run-primary.txt`
- SHA-256: `b1ddc069ac645aed263095d9f891339634afb354e9676de4d1c4cfde2bd45265`
- Size: 12,470 bytes
- Source records: Copilot session `906a51c0-7855-4028-a93f-b49825588dfd`, tool output item `i000135`
- Linked invocation: session item `i000134`, tool call `call_iI62wFKlIKkXLxnkdf6Vjbnk`
- Post-run verification: session item `i000141`

The primary transcript contains the original retained output from the successful
run. It is not reconstructed from `integration-test-evidence.md`,
`findings-log.md` or the evidence audit. The final newline was removed so the
packaged file length matches the retained tool-output character count.

## Invocation

The original command retained with `i000134` / `call_iI62wFKlIKkXLxnkdf6Vjbnk`
was:

```text
cd /Volumes/NetacSSD/code/.appsec-worktrees/acd-server-actions-20261223 &&
env -u DEBUG -u NODE_DEBUG -u NODE_OPTIONS -u NODE_USE_ENV_PROXY
DOCKER_CONTEXT=colima
CONTAINER_NAME=access-control-demo-appsec-20261226
CONTAINER_IMAGE=access-control-demo:appsec-20261226
CONTAINER_PORT=3114
SUPABASE_CLI_VERSION=2.111.0
node --env-file=/Volumes/NetacSSD/code/access-control-demo/.env.local
scripts/container-tests/server-action-authorization.mjs
```

Line breaks above are presentation-only. The retained command was one shell
command with the same arguments and values.

## Execution record

| Field                          | Retained value                                                         |
| ------------------------------ | ---------------------------------------------------------------------- |
| Tool started (UTC)             | `2026-12-23T04:44:29.176Z`                                             |
| Tool completed (UTC)           | `2026-12-23T04:45:53.700Z`                                             |
| Local time (AEDT)              | `2026-12-23 15:44:29`–`15:45:53`                                       |
| Duration                       | 84.524 seconds                                                         |
| Tool success / process result  | `true`; original output ends with exit code `0`                        |
| Source checkpoint              | `46dfda57cb40f4d29740b0dc584408f749224665`                             |
| Worktree                       | `/Volumes/NetacSSD/code/.appsec-worktrees/acd-server-actions-20261223` |
| Base URL                       | `http://127.0.0.1:3114`                                                |
| Container                      | `access-control-demo-appsec-20261226`                                  |
| Image identity used by harness | `access-control-demo:appsec-20261226`                                  |
| Application health             | `200/ok`                                                               |
| Stage invite insert            | `201`                                                                  |
| Progressive `EVIDENCE` records | 12                                                                     |
| Final aggregated results       | 15, all `PASS`                                                         |
| Cleanup output                 | `PASS owned container cleanup`                                         |

## Runtime content

The transcript preserves:

- All 12 progressive `EVIDENCE` JSON records.
- The complete final JSON with 15 case results.
- HTTP statuses, normalized redirect targets, result-marker Booleans and
  authentication/access-cookie mutation Booleans.
- The successful-run environment labels, checkpoint and loopback origin.
- Health, stage-invite insertion and owned-container cleanup output.
- The Copilot shell completion marker reporting exit code `0`.

## Redaction and hygiene

The original retained successful-run output did not contain passwords,
invitation codes, Supabase keys, authentication tokens, cookie values or raw
Server Action request bodies. Consequently, no runtime field was redacted from
the primary transcript and the preserved values remain identical to the
retained session output.

The environment-file path is retained because it identifies configuration
input; its contents are not present.

## Post-run cleanup verification

Session item `i000141` retains the output of the command that checked:

1. The named run-owned container with `docker container ls -a`.
2. A listener on loopback port `3114` with `lsof`.
3. The run-labelled image.
4. `HEAD` and worktree status.

The output contained no container or listener line, returned the residual
stage-image ID, confirmed
`46dfda57cb40f4d29740b0dc584408f749224665`, and showed only the Phase 3
harness as untracked at that point. The command completed with exit code `0`.

## Provenance limitations

- The primary transcript is a retained Copilot session record, not an
  independently exported terminal log generated outside Copilot.
- The final image digest and cryptographic build-input manifest were not
  retained.
- Three stage invite inserts were logged as `201` across the initial and
  corrective runs, but no retained database inventory proves a final
  invite/visit fixture count.
- The package does not assert independently verified account, recovery-mailbox
  or password persistence absence.
