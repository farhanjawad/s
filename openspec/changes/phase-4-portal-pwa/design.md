Note: The logo file is located in the public/images folder.
# Design

## Context

See `proposal.md` for the Phase 4 scope. This workspace currently provides the portal package as a placeholder and the architecture's database, authentication, contract, PDF, UI, and queue foundations. The implementation must therefore establish the portal app and reuse shared domain and database behavior where possible.

Phase 4 is cross-cutting: identity, PWA UI, learning content, guardian views, exam state, Redis autosave, scheduled submission, analytics, and PDF generation all depend on server-authoritative boundaries. It also inherits strict branch/course/batch scoping, snapshot historical truth, UTC timestamps, and the architecture's PII protections.

## Goals / Non-Goals

**Goals:**
- Deliver a professional, accessible, mobile-first portal PWA with consistent loading, empty, error, confirmation, and offline states.
- Establish server-authoritative authentication and selected-child/session scopes shared by every portal read and mutation.
- Support resilient timed exams with batched Redis autosave, reconnect recovery, and exactly-once scheduled submission.
- Reuse snapshotted questions and authoritative attempts for learning, mistake, weak-topic, ranking, and progress workflows.
- Generate the guardian progress PDF from the same shared PDF infrastructure and store only authorized report evidence.

**Non-Goals:**
- Implement BDIX/VPS deployment or local queue migration reserved for Phase 5.
- Replace exam or financial invariants with portal-only validation.
- Expose answer keys or hidden ranking data to live portal responses.
- Design the final native desktop app or browser OMR scanner behavior, already covered by Phase 3.
- Add payment intents or SMS OTP, reserved for later integration phases.

## Decisions

### Decision: Route handlers and server actions are the portal authorization boundary

Portal reads and mutations will enter server actions or route handlers that validate the session, selected student or guardian child, active enrollment, and required branch/course/batch scope. Shared query helpers and PII-safe views will remain the final visible-data boundary. The PWA UI will never be the only scope check.

Alternatives considered:
- Client-side route guards only: rejected because they can be bypassed and do not protect server actions or API requests.
- A separate portal database or identity silo: rejected because Neon remains the source of truth and cross-branch academic relationships must stay consistent.

### Decision: Exam state is stored transactionally and autosave is batched in Redis

An exam attempt will have server-owned status, selected session identity, start time, server deadline, and snapshotted question membership. Redis will hold short-lived answer batches and acknowledgment metadata, while PostgreSQL will remain the durable answer and attempt source. A batch endpoint will validate attempt ownership and deadline, then persist the batch transactionally and return confirmation only after durable state is updated.

Alternatives considered:
- Browser-only answer state: rejected because network loss and competing sessions would allow answer loss or replay.
- Persisting every keystroke directly to PostgreSQL: rejected as unnecessary database pressure for a timed high-concurrency exam.
- Redis as the only answer source: rejected because Redis is not the authoritative historical record.

### Decision: Scheduled submission uses a durable idempotency key

The configured task scheduler will invoke a server endpoint at the exam deadline. The endpoint will reconcile pending Redis batches, flush accepted answers, and transition the attempt to submitted once through a database idempotency constraint or transaction. Duplicate delivery will return the existing final state.

Alternatives considered:
- Browser timers as submission authority: rejected because browser clocks and tabs are not trustworthy.
- Waiting for the next user request to close the exam: rejected because it can delay auto-submission beyond the server deadline.

### Decision: Live responses use a distinct answer-key-free projection

Shared contracts and portal serializers will define a live-exam DTO that contains only snapshot question content, permitted options, attempt/session state, and student-selected values. Correctness, answer keys, hidden explanations, final rankings, and server-only validation data will remain outside the live projection.

Alternatives considered:
- Sending the full exam and hiding answer keys in the UI: rejected because intercepted or cached responses could expose them.
- Separate API schemas per page: rejected because it creates drift; shared projections and contracts will make the safety boundary explicit.

### Decision: PWA UI uses a shared design system and exam-safe interaction patterns

The portal will use `packages/ui` tokens and primitives where available, with explicit responsive shell, navigation, card/table, dialog, toast, skeleton, empty, and retry patterns. Exam mode will reduce non-essential navigation, maintain visible progress and autosave state, use 44px or larger touch targets, expose keyboard navigation, preserve focus, and respect reduced-motion preferences.

Alternatives considered:
- Independent screen-specific styling: rejected because inconsistent interaction and accessibility will lower operational quality.
- A dense desktop-style exam layout on mobile: rejected because it reduces answer accuracy and review usability.

### Decision: Analytics are derived from released snapshots and attempts

Weak-topic, mistake, negative-marking, and rank views will consume shared domain calculations and authoritative attempts, exam snapshots, and release state. Insufficient or unreleased evidence will be omitted or marked unavailable. Guardian PDFs will read the same selected-child progress projections and `packages/pdf` rendering.

Alternatives considered:
- Calculating analytics directly in portal components: rejected because it would diverge from reuse across staff, teacher, and guardian surfaces.
- Returning raw answer rows to the portal: rejected because it increases PII and answer-key leakage risk.

### Decision: PWA degradation is explicit, not success-shaped

The UI will distinguish connected, synchronizing, synchronized, offline, and submission-failed states. It will avoid claiming saved or submitted status until the server acknowledges persistence. Cached shell behavior may remain available, but authoritative mutations and live content will still require server responses.

Alternatives considered:
- Local persistence of complete exam state as the source of truth: rejected because stale or competing local state could replace server authority.
- Silent offline retries with success toast: rejected because it can mislead students at the deadline.

## Risks / Trade-offs

- [No implemented portal source exists] → Scaffold `apps/portal` from the established Next.js/Turborepo patterns, but verify exact framework conventions and package boundaries before implementation.
- [High exam concurrency with Redis and PostgreSQL] → Add bounded batch sizes, atomic Redis flush behavior, database transaction checks, queue retry limits, and focused load tests.
- [Guardian and student PII leakage] → Use exact selected-child scope, PII-safe views, serialized DTOs, and route/payload tests for guardian, student, and cross-branch access.
- [Browser network loss near deadline] → Never trust browser state; auto-submit from server scheduling and show final acknowledgment only after server confirmation.
- [Incorrect or delayed weak-topic ranking] → Use only released attempts and insufficient-evidence states; keep calculations in shared domain rules.
- [PWA cache serves stale protected content] → Treat cache as shell or non-authoritative fallback, apply authentication checks to protected routes, and avoid caching answer-key-sensitive or live-exam payloads.
- [Professional UI can become overly complex] → Use shared primitives and a small state taxonomy: idle, loading, pending, success, empty, offline, and error.

## Migration Plan

1. Confirm existing `apps/portal`, shared UI, auth, contract, database, Redis, and task-scheduler conventions in the actual implementation repository.
2. Add only backward-compatible portal identity, child-link, attempt, analytics, and PDF fields or views required by Phase 4.
3. Add shared portal contracts, answer-key-free live exam projections, and server authorization helpers.
4. Scaffold the professional PWA shell and shared responsive/accessibility patterns.
5. Implement learning, guardian, engagement, and analytics surfaces behind feature flags.
6. Implement exam lifecycle, Redis autosave, reconnect behavior, and exactly-once scheduled submission with isolated integration tests.
7. Run migration, security, exam-integrity, PWA, and accessibility verification before pilot release.
8. Roll back by disabling portal exam and new feature flags, retaining durable attempts and Redis snapshots, and re-deploying the prior portal build. Do not delete historical attempt or content rows.

## Open Questions

None. The architecture's build-plan rows define the Phase 4 scope; framework and exact source details remain implementation discovery rather than design-changing ambiguities.
