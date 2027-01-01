Note: The logo file is located in the public/images folder.
# Design

## Context

See `proposal.md` for motivation and scope. The architecture defines `apps/console/(teacher)` as the Phase 2 target, with host-only cookies, Better Auth/RBAC, `withBranchScope`, PostgreSQL 18 invariants, shared contracts, sanitized KaTeX/`mhchem`, direct Neon Object Storage uploads, and a PII-free `teacher_inquiries` SQL view. This workspace contains the architecture and OpenSpec planning root, not the target `Repo 1` source, so the design names architecture boundaries rather than existing files or functions.

Phase 2 crosses the teacher console, shared database/domain packages, contracts, content rendering, storage, and security. It also has a release gate that guardian PII must be unreachable from `teacher.` routes or payloads.

## Goals / Non-Goals

**Goals:**

- Deliver the eight teacher-facing capabilities from the proposal through server-authoritative workflows.
- Enforce teacher role, assignment, branch, course, subject, chapter, topic, batch, and exam scope at every mutation and read boundary.
- Preserve question versions, exam snapshots, mark audit history, and PII-free inquiry replies.
- Reuse shared contracts and domain logic so teacher actions, portal behavior, and future desktop flows agree on validation and state transitions.
- Keep content rendering safe for KaTeX/`mhchem`, Markdown, media, and links.

**Non-Goals:**

- Implementing Phase 3 desktop print/OMR or Phase 4 portal exam-running behavior.
- Changing the overall authentication model or adding a new identity provider.
- Implementing "marking classes `taught`", which the Phase 2 build-plan row does not list and the proposal treats as a follow-up.
- Replacing database invariants with client-only validation.
- Designing the full portal Q&A or guardian inquiry experience.

## Decisions

### Decision: Server actions/API routes are the authorization boundary

Every teacher read and mutation will enter through a server action or route handler that validates the session, Teacher role/permission, and the exact assigned teaching scope. The UI will not be trusted to hide unauthorized actions. Shared query helpers will apply branch/course/batch scope, and database constraints/views will remain the final invariant boundary.

**Alternative:** Client-side route guards plus direct database queries. Rejected because the architecture requires server-authoritative RBAC and strict data scoping; client checks are bypassable and direct queries increase leakage risk.

### Decision: Assignment scope is resolved from authoritative teaching assignments

The server will resolve current teacher assignments and branch/course/subject/batch relationships before allowing class-note, question-bank, exam, written-mark, Master Class, Q&A, or inquiry operations. Assignment resolution will be centralized so all Phase 2 workflows use the same scope semantics.

**Alternative:** Per-page hard-coded branch/course checks. Rejected because duplicated checks would drift and would not consistently cover subject/chapter/topic/batch relationships.

### Decision: Question versions and exam snapshots are immutable historical records

Questions will use explicit states (`draft`, `in_review`, `approved`, `archived`) and a new version for edits to an approved question. Exam set selection/lock will write the complete question JSON to `exam_set_questions.snapshot`; later source-question edits will not alter the locked snapshot.

**Alternative:** Mutable questions with live references. Rejected because the architecture explicitly requires snapshot historical truth and stable exam payloads.

### Decision: Exam set selection permits one selected set

The exam builder will enforce a single selected set per exam at the server/database boundary. Sets A-D will remain distinct; selecting a set will lock its snapshot only after the set is complete and valid.

**Alternative:** Let the UI enforce one selected set. Rejected because concurrent requests could select multiple sets and the database must remain authoritative.

### Decision: Written marks use server validation plus audit history

Written-mark mutations will validate numeric type, configured written maximum, attempt/exam scope, and authorization on the server. The database will retain prior/new values, teacher, timestamp, and reason for changes; finalized entries require explicit authorization to overwrite.

**Alternative:** Update only the current attempt total. Rejected because it loses audit evidence and allows silent overwrites.

### Decision: PII-free inquiry access uses the existing SQL view only

Teacher inquiry routes and payloads will query `teacher_inquiries`, never guardian or direct inquiry source tables for PII. The view will remain the only supported teacher inquiry read path. Replies will be appended to the inquiry through a server mutation that preserves anonymized attribution.

**Alternative:** Filter PII in application code. Rejected because the architecture requires PII-stripped SQL views to prevent any route or payload from exposing guardian PII.

### Decision: Content safety uses shared sanitization and safe rendering

Question and note Markdown will pass through shared sanitization with raw HTML stripped and KaTeX `trust: false`. Q&A and inquiry replies will use the same safe renderer. Media references will be validated and direct Neon Object Storage uploads will use short-lived pre-signed URLs.

**Alternative:** Render raw Markdown/HTML. Rejected because executable HTML and unsafe KaTeX can compromise the console and users.

### Decision: Shared contracts define Phase 2 inputs and outputs

The `packages/contracts` Zod/OpenAPI definitions will own request/response schemas, state enums, and validation limits used by teacher server actions/routes and UI forms. Shared domain logic will own state-transition and mark-validation rules where reuse is expected.

**Alternative:** Duplicate validation in each route and form. Rejected because it creates drift and inconsistent behavior across console, portal, and future desktop flows.

## Risks / Trade-offs

- [The target `Repo 1` source is unavailable in this workspace] → Implementation tasks will identify the expected app/package boundaries but the apply phase must inspect the actual repository before editing. If source is unavailable, the apply phase should stop and ask for the target repository.
- [Teacher assignment scope can be complex across branch, course, subject, batch, and transfer history] → Centralize scope resolution and test assigned, transferred, cross-branch, and out-of-scope cases.
- [Question review state transitions may be bypassed by concurrent requests] → Enforce transitions in shared domain logic and database constraints/transactions.
- [Exam set locking may race with source-question edits] → Lock and snapshot in a transaction; database constraints should prevent changing locked set membership or source references.
- [Written marks can be overwritten or entered with inconsistent precision] → Use server validation, configured precision, audit records, and explicit finalization authorization.
- [Guardian PII could leak through a newly added route or payload] → Add route/payload tests for PII absence and make `teacher_inquiries` the only inquiry read path.
- [Direct Neon Object Storage uploads can be abused without tight scope] → Generate short-lived pre-signed URLs only after server authorization and bind the object key to the authorized note/question context.
- [Eight capabilities create a broad Phase 2 release] → Keep each capability independently testable and deployable; use feature flags or staged route release if the actual repository supports it.

## Migration Plan

1. Confirm the target `Repo 1` repository and inspect existing Phase 0/1 database, auth, contracts, and console patterns.
2. Add backward-compatible database migrations for any missing Phase 2 fields, indexes, constraints, views, and audit records; do not alter existing Phase 0/1 behavior.
3. Add shared contracts and domain rules for Phase 2 state transitions, scope, and mark validation.
4. Add server authorization/query helpers and PII-free teacher inquiry access.
5. Add teacher console routes/UI for each capability, using shared contracts and safe rendering.
6. Run migration and focused tests on preview credentials before production; never deploy during an exam window.
7. Roll back by disabling Phase 2 routes/features and reverting only the deploy, while keeping backward-compatible migrations in place. If a migration cannot be reversed safely, restore the database from the pre-release backup and re-deploy the prior application.

## Open Questions

None. The Phase 2 build-plan row is treated as the scope source; marking classes `taught` remains a separate follow-up because it is not in that row.
