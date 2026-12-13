# AI conversation history index

This index identifies assessment-related AI records retained for the Evently submission. It is an index only; it does not reproduce, summarize, convert, or omit conversation messages.

## Codex sessions

The following are the five complete, closed Codex sessions located for this repository. They are preserved in their original JSONL saved format under `prompts/codex/`. Each record and line is retained; only permitted credentials, email addresses, personal names, and local filesystem paths were redacted. The export copies passed JSONL validation and a credential-pattern scan before staging.

| Session file | AI tool | Development purpose | Export status |
| --- | --- | --- | --- |
| `codex/rollout-2026-12-11T19-11-52-01a26556-bba4-7510-a3b5-6dde7010eef4.jsonl` | Codex | Evently implementation, review, verification, and documentation work | Preserved, with permitted redactions |
| `codex/rollout-2026-12-11T19-14-55-01a26559-8434-78e3-9a90-6e085280e6ed.jsonl` | Codex | Evently backend testing, database investigation, and verification work | Preserved, with permitted redactions |
| `codex/rollout-2026-12-11T22-40-32-01a26615-c54a-7ca2-86e3-df4aa0eb1f23.jsonl` | Codex | Evently backend test-database follow-up | Preserved, with permitted redactions |
| `codex/rollout-2026-12-12T09-46-08-01a26877-26bc-7f33-b091-3e9e210f0ea6.jsonl` | Codex | Evently full-stack verification and workflow testing | Preserved, with permitted redactions |
| `codex/rollout-2026-12-12T11-31-56-01a268d8-0213-7ed0-9f93-bfc5da955da1.jsonl` | Codex | Evently final validation and documentation work | Preserved, with permitted redactions |

An additional Evently-related Codex session, `rollout-2026-12-12T13-17-12-01a26938-62a0-7990-9055-e0d0ccd4b595.jsonl`, was active and locked during this audit. It is not included here because it was not yet a complete saved session. Export it after it closes and add it to this index without editing its conversation content except for permitted redactions.

## Antigravity session

| Session file | AI tool | Development purpose | Export status |
| --- | --- | --- | --- |
| `antigravity/session-e6b5f335-5c13-4d68-ac9d-afd969197ce3.jsonl` | Antigravity | Evently cookie-auth frontend migration (Stage 3B–3D), Vercel proxy config (Stage 4), startup JWT validation fix, live browser & coverage verification, and documentation updates | Snapshot exported with permitted redactions prior to final commit |

## ChatGPT record

The project author supplied one public ChatGPT share link. It is listed in [chatgpt/SHARE_LINKS.md](chatgpt/SHARE_LINKS.md); no local ChatGPT export was available to preserve in this repository. The stated purpose is assessment problem analysis, architecture and design, development guidance, and error or bug resolution.

## Audit scope

Only Evently-related Codex sessions were included. Unrelated conversations and records associated with other projects were excluded. No Git history was rewritten.
