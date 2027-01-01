Note: The logo file is located in the public/images folder.
# Proposal

## Why

Phase 4 completes the public student and guardian experience on `apps/portal`: students need one professional, secure PWA for exams and learning, while guardians need a clear multi-child view of attendance, progress, and fees. The platform must deliver these workflows together because they share identity, branch scope, server-authoritative exam state, Redis-backed autosave, scheduled auto-submission, and the existing academic data model.

## What Changes

- Add student and guardian authentication and session management for the `portal.` host, including registration/roll identity, Turnstile protection, optional PIN, single-session exam locks, and guardian child switching.
- Add a professional, responsive PWA shell with accessible navigation, mobile-first learning and exam layouts, strong loading/empty/error states, and clear Bangladesh locale/time formatting.
- Add student schedules, notices, published notes, Weak-Topic Radar, "My Mistakes", next-day practice, Q&A, inquiries, Question Error Reports, Master Classes, and Monthly Guardian Progress Card PDFs.
- Add a server-authoritative online exam runner with a flag-for-review palette, batched Redis autosave, reconnect/recovery behavior, QStash auto-submit, window-end ranking, and negative-marking impact preview.
- Preserve exam security and historical integrity: live responses must never include answer keys, window/clock decisions must use the server, question snapshots must remain immutable, and exams must require a unique active student session.

## Capabilities

### New Capabilities

- `portal-authentication`: Authenticate students and guardians on `portal.` with the identity fields and session policies defined for this phase.
- `portal-pwa-experience`: Provide the responsive, accessible professional PWA shell and shared navigation, content, feedback, and locale behavior.
- `student-learning-dashboard`: Show student schedules, notices, published notes, weak topics, mistake history, practice opportunities, Master Classes, and relevant learning actions.
- `guardian-progress`: Let guardians switch among linked children and view authorized progress, attendance, exam trends, and Monthly Guardian Progress Card PDFs.
- `online-exam-runner`: Run server-authoritative online exams with one active session, review palette, batched autosave, recovery, auto-submit, and answer-key-safe responses.
- `exam-analytics`: Calculate weak-topic radar, mistake history, negative-marking impact, rankings, and next-day practice from authoritative attempt data.
- `portal-engagement`: Provide scoped Master Classes, Q&A, inquiries, and Question Error Reports for student/guardian audiences.

### Modified Capabilities

None.

## Impact

- Affected app: `apps/portal` PWA on the `portal.` host.
- Affected shared surfaces: authentication helpers, Zod/OpenAPI contracts, domain rules, Drizzle/PostgreSQL data access, Redis autosave, QStash scheduling, PDF generation, Neon Object Storage-backed media, and existing console API behavior.
- Affected APIs: portal server actions/routes for identity and session checks, learning content, exam lifecycle, analytics, progress, Q&A, inquiries, reports, and PDF access.
- Affected data: student/guardian identities and links, enrollments, schedules, notices, class notes, exams and attempt snapshots, Redis autosave state, attempt answers, rankings, questions/reports, Master Classes, Q&A/inquiries, and PDF evidence.
- Affected dependencies: Next.js PWA behavior, Better Auth/RBAC or the approved managed identity flow, Turnstile, Redis, QStash, PostgreSQL 18/Drizzle, shared KaTeX/`mhchem` rendering, and `packages/pdf`/Neon Object Storage.
- Security impact: answer keys and unreleased marks must not appear in live responses; guardian data must remain child-scoped; exam actions must use server clocks and session ownership; Q&A/inquiries must remain authorized and PII-safe.
- Source limitation: this workspace has the Phase 4 architecture and a placeholder `apps/portal` package, not an implemented portal source tree. Exact routes, components, and migrations must be verified and extended during implementation.
