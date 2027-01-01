# Proposal

## Why

The architecture's OpenSpec build plan defines Phase 2 as the first complete teacher-facing release on `apps/console/(teacher)`. The platform already has database and shared-domain foundations from earlier phases, but teachers still need a bounded set of workflows for publishing class notes, maintaining the question bank, resolving question errors, building exams, entering written marks, managing Master Classes, and handling Q&A and inquiries.

Phase 2 should deliver these workflows together because they share teacher authorization, branch/course/batch scoping, versioned content, and PII-safe inquiry data. The release gate requires that guardian PII remain unreachable from `teacher.` routes or payloads.

## What Changes

- Add teacher class-note authoring and publishing for assigned courses, subjects, chapters, and topics.
- Add a versioned KaTeX/`mhchem` question-bank workflow with draft, review, approval, and archive states.
- Add Question Error Reports triage so teachers can review student reports, resolve them, dismiss them, and record resolution outcomes.
- Add the teacher exam builder for sets A-D, selected-set locking, full question snapshots, and hybrid MCQ/written flags.
- Add written-marks entry for hybrid or written exams, with server-authoritative validation and persisted attempt marks.
- Add Master Class links to courses and batches, with teacher-managed link metadata.
- Add teacher Q&A reply workflows for course/batch threads.
- Add PII-free `teacher_inquiries` replies through the existing anonymized inquiry view.
- Preserve the Phase 2 release gate: every teacher route and payload must exclude guardian PII.

The Phase 2 build-plan row is the scope source. The architecture surface table also lists "marking classes `taught`" as a teacher responsibility, but that behavior is not named in the Phase 2 build-plan deliverables. This proposal treats it as a separate follow-up unless the Phase 2 scope is explicitly expanded.

## Capabilities

### New Capabilities

- `teacher-class-notes`: Author, version, publish, and scope class notes for assigned teaching contexts.
- `teacher-question-bank`: Create, review, approve, archive, and reuse KaTeX/`mhchem` questions and options.
- `question-error-triage`: Review student question reports and resolve or dismiss them with audit data.
- `teacher-exam-builder`: Build hybrid exams with sets A-D, selected-set locking, snapshot locks, and hybrid flags.
- `written-marks-entry`: Enter and persist written marks for exam attempts with server-side validation.
- `master-class-management`: Create and maintain Master Class links associated with courses and batches.
- `teacher-qa`: Reply to Q&A threads in the teacher's scoped teaching contexts.
- `teacher-inquiry-replies`: Reply to anonymized PII-free teacher inquiries without exposing guardian identity.

### Modified Capabilities

None.

## Impact

- Affected app: `apps/console/(teacher)` on the `teacher.` host.
- Affected shared domain/database behavior: `class_notes`, `questions`, `question_options`, `question_media`, `question_reports`, `exams`, `exam_sets`, `exam_set_questions`, `exam_attempts`, `exam_attempt_answers`, `qa_threads`, `qa_messages`, `inquiries`, `inquiry_messages`, `teacher_inquiries`, `master_classes`, and `master_class_course`.
- Affected APIs and server actions: teacher-authenticated routes and actions with role and branch/course/batch scope checks.
- Affected dependencies: Better Auth/RBAC, Drizzle/PostgreSQL 18, shared Zod contracts, KaTeX/`mhchem` sanitization, and Neon Object Storage uploads for note/question media.
- Security impact: `teacher.` routes and payloads must use PII-free inquiry views and must not expose guardian phone, identity, or other guardian PII.
- Source limitation: this workspace contains the architecture and OpenSpec planning root, not the target `Repo 1` implementation. The design and tasks will therefore describe the architecture-grounded implementation boundaries without claiming that existing source files have been inspected.
