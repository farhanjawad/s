# Tasks

## 1. Source Mapping and Portal Foundation

- [x] 1.1 Locate the existing Next.js portal source or scaffold `apps/portal` within the repository, then verify exact route, layout, and package boundaries.
- [x] 1.2 Verify the current Next.js, React, PWA, auth, database, Redis, task-scheduler, UI, contract, and PDF dependencies; document any required manifest change and verify package installation succeeds.
- [x] 1.3 Define portal environment/configuration keys for Turnstile, Redis, QStash or the configured scheduler, origin hosts, and PWA assets; verify missing required configuration fails closed.
- [x] 1.4 Add shared portal Zod/OpenAPI DTOs for auth, child selection, learning, guardian, exam, analytics, Q&A, inquiry, and report workflows; verify contract tests pass.

## 2. Authentication and Shared Scope

- [x] 2.1 Implement student registration/roll login with Turnstile and optional PIN; verify valid, invalid, and rate-limited attempts behave as specified.
- [x] 2.2 Implement guardian authentication and linked-child resolution; verify unauthorized, removed, inactive, and multi-child selections are denied or isolated correctly.
- [x] 2.3 Implement centralized portal session/child/attempt scope helpers and server route guards; verify cross-student and cross-child reads and mutations are rejected.
- [x] 2.4 Implement single active exam session ownership and competing-session checks; verify one session owns an active attempt and conflicting starts are rejected.

## 3. Professional PWA Shell and Shared UX

- [x] 3.1 Scaffold a responsive portal PWA shell with shared navigation, locale, loading, empty, error, retry, confirmation, offline, and accessibility patterns; verify keyboard and mobile smoke checks pass.
- [x] 3.2 Add installable PWA metadata and asset configuration; verify the app launches in standalone mode and protected routes retain authentication behavior.
- [x] 3.3 Add shared responsive data-table/card, status, focus, dialog, toast, skeleton, and reduced-motion primitives; verify component tests and accessibility checks pass.
- [x] 3.4 Define Asia/Dhaka date, deadline, rank, percentage, and currency formatting helpers; verify timezone and locale unit tests pass.

## 4. Student Learning Dashboard

- [x] 4.1 Implement the authenticated student learning overview for active schedules, notices, and published notes; verify branch and enrollment scope tests pass.
- [x] 4.2 Implement weak-topic radar from released authoritative attempt data; verify insufficient evidence, cross-student, and unreleased-result cases return no unsafe signal.
- [x] 4.3 Implement "My Mistakes" views from snapshotted questions and released responses; verify no answer key or unrelated student data is returned.
- [x] 4.4 Implement next-day practice eligibility and practice launch links; verify ineligible attempts and out-of-scope topics cannot create practice.

## 5. Guardian Progress

- [x] 5.1 Implement guardian selected-child switching and server-enforced child scope; verify navigation and every child-specific endpoint stay isolated.
- [x] 5.2 Implement guardian progress summaries for attendance, exam trends, ranks, schedules, and fee context; verify guardian PII and unrelated-child data are absent.
- [x] 5.3 Implement Monthly Guardian Progress Card PDF generation with Kalpurush and shared PDF infrastructure; verify authorized PDF content and denied out-of-scope requests pass.
- [x] 5.4 Add guardian route, payload, and PDF integration tests; verify the focused guardian test suite passes.

## 6. Online Exam Runner

- [x] 6.1 Add or verify database migrations and constraints for server-owned exam attempts, session identity, deadlines, snapshots, and finalization idempotency; verify migration tests pass.
- [x] 6.2 Implement live exam question DTOs that contain no answer key or unreleased ranking fields; verify payload and intercepted-request tests return only permitted data.
- [x] 6.3 Implement exam start/resume and server-authoritative availability and deadline checks; verify early, late, eligible, and competing-session cases pass.
- [x] 6.4 Implement batched Redis autosave with flush, confirmation, reconnection, and pending-state reporting; verify answer durability and network-loss integration tests pass.
- [x] 6.5 Implement the exam flag-for-review palette and question navigation states; verify keyboard and state-transition tests pass.
- [x] 6.6 Implement exactly-once scheduled auto-submit and deadline reconciliation, including pending Redis flush; verify duplicate scheduler delivery and reconnection cases remain idempotent.
- [x] 6.7 Implement protected submission and snapshot ranking behavior; verify no ranking or answer-key disclosure occurs before server release.

## 7. Exam Analytics and Portal Engagement

- [x] 7.1 Implement shared weak-topic, mistake, negative-marking, and window-end ranking calculations; verify unit and release-state tests pass.
- [x] 7.2 Implement negative-marking impact preview with prohibited-preview behavior; verify no speculative result is exposed when preview is disabled.
- [x] 7.3 Implement Master Class, scoped Q&A, inquiry, and Question Error Report routes; verify safe rendering and cross-course/user scope tests pass.
- [x] 7.4 Implement guardian-safe inquiry routing and PII-safe payload views; verify guardian PII cannot reach portal or engagement responses.

## 8. Phase 4 UI/UX and Release Verification

- [x] 8.1 Complete all portal exam and learning loading, empty, offline, retry, submit-confirmation, and error states; verify automated UI tests and a mobile manual accessibility pass.
- [x] 8.2 Run security tests for live answer-key absence, single-session ownership, guardian child isolation, PII absence, and branch/course/batch scope; verify the test suite passes.
- [x] 8.3 Run PWA, typecheck, lint, build, and test gates for `apps/portal` and affected shared packages; verify every required command passes or a documented baseline issue is recorded.
- [x] 8.4 Document rollout, feature flags, rollback, and Redis/task-scheduler recovery procedures; verify disabling new portal features stops new work while preserving existing attempt and content data.

## Workflow follow-up

- Archive this change only after the project's review requirements are satisfied.
- Verify the archived result and main-spec inventory.
