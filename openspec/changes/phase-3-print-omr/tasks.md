Note: The logo file is located in the public/images folder.
# Tasks

## 1. Source Mapping and Shared Foundation

- [x] 1.1 Inspect `apps/api`, `apps/console/(staff)`, `packages/contracts`, `packages/domain`, and `packages/db`; establish `apps/desktop` as the in-monorepo Tauri app path and verify existing-code reuse.
- [x] 1.2 Verify `printed_papers`, `omr_scans`, `omr_responses`, `exam_attempts`, `exam_attempt_answers`, and accepted-scan uniqueness constraints; add migrations only where the architecture's existing schema is incomplete, and verify migration tests pass.
- [x] 1.3 Add shared print/OMR Zod/OpenAPI contracts, desktop-version compatibility values, signed QR key identifiers, stable scan idempotency fields, and compact ingest types; verify contract tests and generated client types pass.
- [x] 1.4 Add shared Mulberry32 golden-vector fixtures to `packages/contracts` and verify `packages/domain` and `apps/desktop` consume the same vectors.
- [x] 1.5 Enforce exactly 10 numeric registration digits and 6 numeric roll digits in database constraints, shared contracts, staff admission, and portal login; verify migration and focused tests.

## 2. API-Gated Print Reservation

- [x] 2.1 Implement scoped bearer authentication and required `X-Desktop-Version` validation for `/api/print/*`; verify missing/unsupported versions and unauthorized callers are rejected before state changes.
- [x] 2.2 Implement atomic `POST /api/print/exams/:examId/batches` reservation for valid exam/set/count; verify N rows and N complete serial/shuffle/QR identities are returned or no rows are created.
- [x] 2.3 Implement unique server-signed QR issuance bound to exam, set, paper, and batch, with a key identifier; verify desktop public-key validation succeeds offline and invalid/mismatched tokens fail.
- [x] 2.4 Implement transactionally linked void-and-reprint; verify reason is required, old paper is voided, replacement has a new serial/QR, and audit link is retained.
- [x] 2.5 Add print API integration tests for auth/version, invalid reservation, atomicity, QR mismatch, void/reprint, and concurrent reservation; verify the test suite passes.

## 3. Desktop Print Engine

- [x] 3.1 Scaffold the Windows-first Tauri/Rust app under `apps/desktop` as an npm workspace member; verify Windows desktop builds start without making ordinary web-app tasks depend on Rust/Tauri tooling.
- [x] 3.2 Implement API-gated batch reservation client behavior; verify local generation refuses to start without a successful reservation.
- [x] 3.3 Bundle the Windows Typst binary, Kalpurush fonts, LaTeX assets, and templates; verify the Windows smoke build renders Bangla conjuncts and vowel signs. Validate Linux as an optional target; defer macOS packaging to a later phase.
- [x] 3.4 Implement question-paper and OMR-sheet templates with serial, QR, 10 registration bubbles, 6 roll bubbles, answer bubbles, and reserved identity; verify generated PDFs contain the exact reserved serial/QR.
- [x] 3.5 Implement shared Mulberry32 shuffle consumption; verify desktop output matches `packages/domain` golden vectors and reserved-paper seeds.
- [x] 3.6 Add generated-artifact identity verification and print-status reporting; verify mismatched serial/QR artifacts are rejected and not marked printed.
- [x] 3.7 Add desktop print unit/integration tests and platform smoke tests; require Windows checks and run Linux checks when available. macOS checks are deferred to a later phase.

## 4. OMR Ingestion API

- [x] 4.1 Implement authenticated `/api/omr/*` pre-signed Neon Object Storage PUT authorization constrained to expected object path, WebP content type, expiry, and scan identity; verify unauthorized/mismatched requests receive no URL.
- [x] 4.2 Implement compact OMR JSON validation for exam, paper, QR, detected roll number, response records, local archive reference, and Neon object key; verify mismatched identity persists no scan/response rows.
- [x] 4.3 Implement transactionally persisted `omr_scans`/`omr_responses` with clear/blank/multiple/unclear classifications and initial review state; verify uncertain classifications remain explicit and queue for review.
- [x] 4.4 Implement evidence association for Neon object key, local archive reference, timestamp, uploader, and review state; verify missing evidence is rejected and valid evidence is traceable.
- [x] 4.5 Add OMR API integration tests for pre-signed constraints, valid/mismatched ingest, uncertainty preservation, evidence traceability, and concurrent ingest; verify the test suite passes.

## 5. Local OMR Scanner

- [x] 5.1 Implement offline public-key QR signature validation against the expected exam/batch before any bubble processing; verify invalid, untrusted-key, and mismatched sheets are rejected and not uploaded.
- [x] 5.2 Implement 200-dpi OpenCV/pyzbar six-digit roll-number and answer-bubble reading with clear/blank/multiple/unclear confidence; verify clear sheets read correctly and uncertain values remain explicit.
- [x] 5.3 Implement permanent branch-PC grayscale WebP archive and durable local outbox record before any cloud action; verify archive/outbox failure prevents false success and successful writes survive app restart.
- [x] 5.4 Wire the durable outbox to a sync worker that reads the local WebP archive, uploads it through the API-issued URL, and ingests compact JSON mapped by the saved question-ID manifest; queue offline scans and mark them synced only after both operations succeed.
- [x] 5.5 Make upload and ingest retries idempotent using a stable scan identity; verify restart/retry across upload and ingest failures does not create duplicate cloud objects or scan rows.
- [x] 5.6 Add scanner unit/integration tests with golden fixtures for six-digit roll numbers and the generated OMR layout, plus platform smoke tests; require Windows checks and run Linux checks when available. macOS checks are deferred to a later phase.

## 6. Staff OMR Review Queue

- [x] 6.1 Implement `staff.` OMR review queue querying queued/needs_review scans with permission and branch scope; verify unauthorized users are denied and actionable rows show uncertainty, roll, paper, timestamp, and evidence.
- [x] 6.2 Implement unique authoritative student matching from detected roll number; verify ambiguous/no match remains unresolved and cannot be accepted.
- [x] 6.3 Implement transactional acceptance requiring consistent paper/student/classifications and persisting reviewer/timestamp; verify concurrent acceptance cannot create duplicate accepted student/paper scans.
- [x] 6.4 Implement rejection with required reason and retained evidence/responses/audit; verify rejected scans remain traceable and no authoritative attempt is created.
- [x] 6.5 Feed accepted OMR/hybrid scans into the existing `exam_attempts`/`exam_attempt_answers` authoritative path; verify accepted scan creates/updates the correct OMR/hybrid attempt and response records.
- [x] 6.6 Add staff queue integration tests for permission, branch scope, unique/ambiguous matching, acceptance, rejection, concurrency, and attempt creation; verify the test suite passes.

## 7. Phase 3 Release Gates

- [x] 7.2 Run desktop-to-domain Mulberry32 parity against shared golden vectors and reserved-paper seeds; verify `apps/desktop` and `packages/domain` output is identical.
- [x] 7.3 Include per-paper `orderedExamSetQuestionIds` in print reservations, render from a local JSON question bank keyed by those IDs, persist and use that mapping in desktop print/scan flows, then run end-to-end print -> local archive -> Neon Object Storage upload -> JSON ingest -> staff review -> accepted attempt checks on Windows and on Linux if released; macOS is deferred to a later phase. Verify missing question bodies block generation and answer IDs, paper identity, and evidence are preserved across the independently released desktop app and web services.
- [x] 7.4 Document rollout/rollback commands and feature flags; verify disabling new reservations/ingest stops new work while existing paper/scan evidence remains intact.

## Workflow follow-up

- Archive this change only after the project's review requirements are satisfied.
- Verify the archived result and main-spec inventory.
