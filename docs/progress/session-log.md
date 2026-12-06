# Session log

| Date       | Work                                     | Verification                                                                                                                                  | Decision                                                                                                       |
| ---------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 2026-11-03 | M0 restore and backend-only M1 source    | Hashes and patch content match; one unreadable document recorded                                                                              | Original repos unchanged; no existing DB used. Clean install and live integration unverified.                  |
| 2026-11-03 | M1 contract candidate and sandbox runner | Prisma/lint/typecheck/build pass; 255 unit + 4 tooling tests pass; isolated tarball consumer runtime/types pass. Reviewer findings corrected. | Clean npm install, live integration, raw unreadable document and registry publication remain acceptance gates. |

## Execution through M4 ? updated environment

# Execution status through M4

M0: supplementary full website snapshot now reads/restores all 1043 files, with staged/unstaged patches equal. Original immutable snapshot remains preserved. Other three original snapshots already verified. No original application source changed.

M1: network and Docker available under updated permissions. Clean npm ci --ignore-scripts passed; Prisma explicitly generated; real PostgreSQL/Redis/digest-pinned MinIO sandbox passes auth/quota integration and full upload/extract/generate/submit/progress workflow. Contracts 1.0.0 retain f93391e681bf and are distributed as identical SHA256-pinned tarballs in each standalone client. Registry publication and incomplete OpenAPI response types remain explicit, not claimed complete.

M2: application-only web/mobile snapshots and fresh local histories; original repos preserved. Web lint/typecheck/24 tests/build; mobile typecheck/42 tests/Expo export, lint 37 warnings and zero errors. Actual clean-clone checks and remote mapping/ACL acceptance still being finalized. User requests existing GitHub repos; only LEARN_website and LEARN_mobile exist for LEARN. Backend destination requested from user. Existing website history contains backend, so ACL/history separation is not accepted merely from a new branch.

M3: four images build and run locally, API/web/compute return HTTP 200 and worker stays running. Independent image/APK and guarded SSM staging workflows prepared. EAS project trankimhieu/learn-mobile created and linked; build 2460bdda-df0c-43d4-b667-2685f0a67851 submitted, status pending. No AWS account/region/target identified; AWS staging, device walkthrough, live rollback/backup drills not performed.

M4: stateless compute pilot implemented, default off. Five HTTP behavior tests and adapter wiring regression pass. Local-vs-remote full sandbox comparison passes. New atomic generation commit prevents cancelled/replayed jobs from writing lessons, verified by two real PostgreSQL tests. Cloud scaling/restart/cancellation/rollback acceptance and metrics baseline pending M3.

Final independent review: guarded FAILED transition preserves CANCELLED after remote timeout and SUCCEEDED after Redis publication failure. Two processor regressions RED->GREEN on real PostgreSQL/Redis/HTTP. Latest matrix:261 unit,6 tooling,20 integration plus23 workflow; local and remote pilot pass. Web/mobile clean clones outside workspace pass npm ci/typecheck/test/build or export; GitHub CI succeeds. Draft PRs website#1 and mobile#1; original main branches unchanged. Cloud and remote history/ACL acceptance pending. See workspace M2_M4_STATUS.md for explicit rulings and deferred minors.

Created private GitHub backend after explicit user approval; published baseline. Image pipeline41593708923 success, refs and compatibility metadata captured manually in docs/migration/release-evidence.json. APK completed, SHA256941bb9f799953f8f92825af13f6ea3b939a8f4065a8c078c1b80036a2b246619, Android v2 signature verified with official apksig8.13.2. Backend CI typecheck caught fixture import.meta under CommonJS; fixed ef20d3d, local fail-fast typecheck20integration+23workflow pass; corrected remote CI pending. Package visibility query denied read:packages scope, so access isolation is still not accepted.

Final CI diagnosis/fix complete: UsageService plan reads now use held transaction to prevent pool starvation. One-connection real regression redP2024->green, local matrix261unit/6tooling/21integration+23workflow per mode. GitHub CI41596070867 SUCCESS and image workflow41596105093 SUCCESS on b725243. Release metadata updated with corrected digests. AWS target still unknown; no staging deployment, source ACL or device acceptance claimed.

AWS access-check workflow: user requested creating and pushing .github/workflows/aws-check.yml. Isolated branch ci/aws-access-check starts at cached origin/main a0f66db to exclude 10 unrelated local commits. Workflow has workflow_dispatch only, contents:read and id-token:write, and two STS identity checks. Initial GitHub network probe failed; gh auth status reports invalid credentials. No cloud check executed.

Staging release publication: copied existing delivery implementation from aceca40 without application changes or CloudFormation templates. Removed superseded GHCR/per-service staging entry points. Planner tests: 4 pass; 5 Linux/flock host tests skipped on Windows. Bash syntax passes. Docker daemon access denied locally; no cloud deploy executed. User reports both STS identity jobs pass.

Review correction: API readiness returns HTTP200 even for degraded dependencies. Added strict ready-status public probe and updated host probe. Observed host regression fail before fix; targeted suite now7 pass,5 Linux-only skips. Independent reviewer confirms readiness issue resolved and3 readiness tests pass. Cloud runtime remains unverified.

Submit idempotency: requested so the mobile offline outbox can resend exercise submissions. Branch feat/submit-idempotency from origin/main 1138b13 in a separate worktree (local checkout has unrelated uncommitted infra edits). Error code kept as existing CONFLICT plus meta.reason to avoid a contracts hash change. User asked to stop at PR; no deploy.

Text import (R3): user chose full on-device extraction for mobile; original-file upload stays disabled on mobile and unchanged for web. Branch feat/text-import from origin/main 83b22ab. Contracts bumped to 1.1.0 within major 1. No deploy.

SM-2 shared (2026-11-13): refactor only. Moved `sm2.ts` + `sm2.test.ts` into `apps/api/src/core/srs`, updated the single import in reviews.service. Baseline reviews tests (25) green before and after; full unit run 315 green; typecheck, eslint and prettier clean on touched paths. No contracts or schema change.

Flashcards ticket 02: contracts first (flashcard.ts + 4 unit tests), then integration test written red (404 on missing routes) before the module. Dev API must run from this worktree for the integration suite (the main-tree backend lacks the migrations and routes). Verified: tsc, 315+ unit tests, integration 9/9, contracts:consumer passed.

Flashcard review ticket 03: wrote core/srs/review.test.ts first (red), then reviewCard; integration test red on 404 before routes. Refactored reviews.service onto reviewCard guarded by existing 25 tests. Dev API must be stopped before `prisma generate` (query engine DLL lock on Windows).

On today ticket 04: integration test red on 404, then dueCards scoped by deckId|null. Merged flashcard integration tests into one file after the combined run exhausted the register rate limit; tsx watch restarts the dev API when test files are saved, so rerun the suite after saving.

Tickets 06+07: tests red first (flashcards.test.ts in packages/ai, worker flashcard-generate.integration.test.ts, API blocks in flashcards.integration.test.ts), then prompt/validator/mock, processor, API. Worker must run for the browser flow: `npm run dev:worker` with the sandbox env. `JobError`/`JobCancelledError` moved to processors/job-errors.ts and shared by both processors.

Feedback: integration tests red first (404), then the domain. The feedback block creates its course through Prisma because earlier blocks exhaust the FREE course quota of the shared user.

Logo sync (2026-12-06): the README logo (commit 0ae1ea3) existed only as `apps/mobile/assets/logo/learn-logo.svg`; neither app referenced it. Added the text-free mark `learn-mark.svg`, rewrote `LogoMark` in web (`features/shell/logo-mark.tsx`) and mobile (`components/mascot/index.tsx`) to that artwork, updated web `app/icon.svg`, and regenerated all mobile icon PNGs with `npm run icons -w apps/mobile` (new `scripts/gen-icons.mjs`). Brand colors are fixed at both themes via `--paper` / `palette.paper`. Verified: web typecheck/lint/test 222/build, mobile typecheck/lint 0 errors/test 366/test:tooling/export, PNG pixel checks (cream tile, navy blob, eye cutouts). Not deployed; web shows the mark only in favicon, privacy, 404 and `/dev/ui` — the app shell has no logo by design.

