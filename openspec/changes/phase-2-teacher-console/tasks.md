Note: The logo file is located in the public/images folder.
# Tasks

## 1. Confirm target repository and baseline

- [x] 1.1 Locate the actual `Repo 1` checkout and verify `apps/console/(teacher)`, `packages/db`, `packages/auth`, `packages/domain`, `packages/contracts`, `packages/ui`, and `packages/pdf` exist; verify the architecture paths are present or record exact deviations.
- [x] 1.2 Run the target repository's baseline type-check/test command and record any pre-existing failures before Phase 2 edits; verify the baseline command exits successfully or failures are documented.
- [x] 1.3 Inspect existing Phase 0/1 auth, RBAC, assignment, branch scope, route, server-action, and test patterns; verify the implementation plan names the exact existing patterns to reuse.

Verification:
- Repository root: `D:\Scientica`.
- Present: `packages/db`, `packages/auth`, `packages/domain`, `packages/contracts`, `packages/ui`, `packages/pdf`, and the existing admin/staff console route groups.
- Exact deviation: `apps/console/(teacher)` does not exist yet and must be created.
- Baseline: `npm run typecheck` and `npm test` pass; no pre-existing failures were observed.
- Reuse patterns: `getConsolePrincipal`, role-based layout guards, `hasSurfaceRole`, `withBranchScope`, `teacher_assignments`, server actions with `Pool`, and migration/node:test coverage.

## 2. Shared contracts, scope, and database foundation

- [x] 2.1 Add centralized server-side teacher assignment scope resolution for branch/course/subject/chapter/topic/batch/exam contexts; verify assigned, transferred, cross-branch, and out-of-scope cases with tests.
- [x] 2.2 Add Phase 2 Zod/OpenAPI contracts for notes, questions, reports, exams, marks, Master Classes, Q&A, and inquiry replies; verify contract tests cover valid inputs, invalid inputs, and state enums.
- [x] 2.3 Add shared domain rules for question state transitions, exam set selection/locking, written-mark validation, and safe state changes; verify unit tests cover valid and invalid transitions.
- [x] 2.4 Add backward-compatible database migrations/indexes/constraints/audit fields required by Phase 2; verify migrations apply to a preview database and Phase 0/1 behavior remains unchanged.
- [x] 2.5 Add or verify the PII-free `teacher_inquiries` SQL view and deny direct guardian PII reads from teacher routes; verify a database/query test returns no guardian PII.

## 3. Teacher class notes

- [x] 3.1 Implement scoped class-note draft creation and editing; verify assigned-context drafts succeed and unassigned contexts are rejected.
- [x] 3.2 Implement publish/unpublish and immutable published-version behavior; verify publishing exposes the intended version and new drafts preserve prior published content.
- [x] 3.3 Implement note media upload authorization and safe Markdown/rendering; verify unsafe HTML is stripped/rejected and out-of-scope upload URLs are denied.
- [x] 3.4 Add teacher console note routes/UI and focused tests; verify a teacher can author/publish in assigned context and cannot access unassigned notes.

## 4. Versioned question bank

- [x] 4.1 Implement draft question creation with sanitized KaTeX/`mhchem`, options, media, and metadata; verify unsafe content is rejected and assigned-context drafts succeed.
- [x] 4.2 Implement controlled draft/in_review/approved/archive transitions and approved-version immutability; verify skipped transitions fail and edits create new draft versions.
- [x] 4.3 Add question-bank console routes/UI for create, review, approve, archive, and reuse; verify approved questions can be selected without mutation and archived questions remain historical.
- [x] 4.4 Add question-bank tests and documentation; verify unit/integration tests cover state transitions, unsafe content, scope, and immutable reuse.

## 5. Question Error Reports triage

- [x] 5.1 Implement scoped report listing/detail reads with PII-free payloads; verify out-of-scope reports are denied and guardian PII is absent.
- [x] 5.2 Implement resolve/dismiss mutations with resolver, time, and outcome note; verify open reports transition correctly and audit fields are stored.
- [x] 5.3 Add triage console routes/UI and focused tests; verify assigned teachers can triage authorized reports and cannot mutate out-of-scope reports.

## 6. Teacher exam builder

- [x] 6.1 Implement scoped draft exam creation with MCQ/written/hybrid flags; verify assigned-context exams succeed and unassigned contexts fail.
- [x] 6.2 Implement sets A-D and single-selected-set enforcement; verify four distinct sets exist and concurrent/multiple selection attempts cannot select two sets.
- [x] 6.3 Implement selected-set lock and full immutable question snapshot transaction; verify locked snapshots remain unchanged after source-question edits.
- [x] 6.4 Add exam-builder console routes/UI and tests; verify a teacher can build/lock a valid hybrid exam and cannot edit a locked set.

## 7. Written marks entry

- [x] 7.1 Implement scoped written-mark mutation with numeric, maximum, attempt, exam, and authorization validation; verify invalid/out-of-scope submissions leave prior marks unchanged.
- [x] 7.2 Implement audit history and finalized-entry overwrite protection; verify changes record prior/new values, teacher, time, and reason and unauthorized overwrites fail.
- [x] 7.3 Add written-marks console routes/UI and focused tests; verify valid decimal marks persist with configured precision and invalid marks fail.

## 8. Master Class management

- [x] 8.1 Implement scoped Master Class create/update with HTTPS URL and metadata validation; verify assigned contexts succeed and malformed URLs/out-of-scope contexts fail.
- [x] 8.2 Implement course/batch visibility and link association; verify eligible users see links and unenrolled/out-of-scope users do not.
- [x] 8.3 Add Master Class console routes/UI and tests; verify teacher-managed links remain scoped to associated courses/batches.

## 9. Teacher Q&A and PII-free inquiries

- [x] 9.1 Implement scoped Q&A thread reads and reply mutations with safe rendering; verify assigned-context replies append and out-of-scope threads/replies are denied.
- [x] 9.2 Implement PII-free teacher inquiry reads through `teacher_inquiries` only; verify guardian PII is absent and direct PII source reads fail.
- [x] 9.3 Implement anonymized inquiry reply mutations and safe rendering; verify authorized teachers append replies and unrelated teachers cannot read/mutate.
- [x] 9.4 Add Q&A/inquiry console routes/UI and focused tests; verify reply history, scope, safe rendering, and PII-free payloads.

## 10. Integration, security, and release verification

- [x] 10.1 Run route/payload PII tests for every Phase 2 teacher route and payload; verify guardian phone, guardian identity, student phone, and other guardian PII are absent.
- [x] 10.2 Run focused unit/integration tests for all eight capabilities and the shared scope/contracts/domain rules; verify no Phase 2 spec scenario is untested or has a documented gap.
- [x] 10.3 Run target repository type-check, lint, build, and test commands; verify the Phase 2 change passes or any failures are pre-existing/documented.
- [x] 10.4 Run preview migration and end-to-end smoke tests for assigned/out-of-scope flows; verify the release gate passes and no Phase 0/1 behavior regresses.
- [x] 10.5 Update directly related user/developer documentation for teacher Phase 2 workflows and release/rollback notes; verify documented commands and URLs match the target repository.

## Workflow follow-up

- Archive the change after project review requirements are satisfied.
- Verify the archived result and main specs.
