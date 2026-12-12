# Final Submission Checklist

## Required evidence

- [x] README with architecture, setup, APIs, testing, security, and **My AI Usage**.
- [x] Detailed report in `docs/TEST_REPORT.md`.
- [x] Eleven genuine desktop screenshots in `docs/screenshots/`, with reviewed paths and captions in README.
- [ ] Genuine mobile responsive-layout and post-booking-success screenshots still need to be captured.
- [x] Project-author AI-use disclosure and reflection in the **My AI Usage** section.
- [x] Five complete closed Codex JSONL records and the supplied ChatGPT public share link are indexed in `prompts/`.
- [ ] Export the Evently Codex session that was active during this audit after it closes; add a local ChatGPT export only if the assessment requires one rather than the supplied public link.
- [x] AI co-author trailers on current documentation and nearly all implementation commits.
- [x] `.gitignore` excludes local environment files, build output, coverage, logs, and dependencies.
- [ ] Check `git status --short` immediately before publishing/bundling.
- [ ] Publish the intended public repository or create the requested Git bundle.

## Attribution review

Five historical commits do not use the current `AI@users.noreply.github.com` attribution:

| Commit | Subject | Available evidence |
| --- | --- | --- |
| `a74772e` | secure password hashing | Legacy `Codex <noreply@openai.com>` trailer: AI involvement evidenced. |
| `09051c8` | failing registration test | Legacy Codex trailer: AI involvement evidenced. |
| `b27b211` | failing health test | Legacy Codex trailer: AI involvement evidenced. |
| `b112115` | backend environment setup | Legacy Codex trailer: AI involvement evidenced. |
| `ec94144` | Express application foundation | No co-author trailer: Git metadata alone does not establish AI involvement. |

The four legacy Codex trailers are evidence of AI involvement but use an older address. Commit `ec94144` has no co-author trailer, and this audit found no separate attribution evidence for it; Git metadata alone does not establish AI involvement. Do not rewrite history solely to alter attribution. Preserve this disclosure and add only original conversation evidence when it becomes available.

## Final manual pass

Restore local browser access, capture the remaining mobile responsive-layout and post-booking-success states, export the active Codex session after it closes, provide a local ChatGPT export only if required, rerun the documented commands if code changes, confirm no secrets are tracked, and ensure the final intended worktree is clean.
