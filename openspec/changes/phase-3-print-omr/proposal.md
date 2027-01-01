# Proposal

Note: The logo file is located in the public/images folder.

## Why

Phase 3 turns the Phase 2 exam-builder output into a deterministic physical-print and OMR workflow. The architecture requires API-gated print reservations, Windows-first Bangla PDF generation, local OMR scanning with durable evidence, and staff review before offline exam responses can become authoritative.

This phase is now necessary because printed papers and scanned responses must be reconciled with the same exam sets, question snapshots, shuffle seeds, and student identities that the platform already stores. A bounded Phase 3 release should prove that a real printed/bubbled/scanned sheet can be audited end-to-end and that the desktop app's Mulberry32 shuffle matches `packages/domain`.

## What Changes

- Add authenticated, versioned `/api/print/*` operations for atomic batch reservation, paper identity/QR issuance, and void-and-reprint recovery.
- Include each reserved paper's shuffled exam-set question ID order in the reservation response; have the desktop render from a local JSON question bank keyed by those IDs so printed question order and scanned answers share an authoritative mapping.
- Add a focused Windows-first Tauri Print & Scan Station at `apps/desktop` in the existing monorepo. It uses Typst with Kalpurush and LaTeX, emits question and OMR PDFs, and applies the shared Mulberry32 shuffle contract. Linux is a best-effort additional target; macOS support is planned for a later phase. Installers remain independently versioned and released. Staff administration and OMR review remain in the web console.
- Add authenticated `/api/omr/*` operations for pre-signed Neon Object Storage WebP uploads and compact JSON ingest.
- Add a local desktop OMR engine that verifies signed QR codes offline, reads bubbled roll numbers with OpenCV/pyzbar, flags uncertain bubbles, and preserves a permanent branch-PC archive.
- Enforce numeric student identifiers with exactly 10 registration digits and 6 roll digits across database, staff admission, portal login, and generated OMR sheets.
- Add a durable local sync queue so scans can be archived during connectivity outages and uploaded to Neon Object Storage and ingested by the API after connectivity returns.
- Add a `staff.` OMR review queue for queued/uncertain scans, identity matching, accepted/rejected outcomes, and audit data.
- Preserve the Phase 3 release gate that Mulberry32 shuffle output matches between `packages/domain` and the desktop app; validate the integrated print-to-accepted-attempt flow.

## Capabilities

### New Capabilities

- `print-batch-api`: Authenticate desktop print clients, validate the desktop version, atomically reserve paper batches, issue serial/shuffle/QR identities, and support void-and-reprint.
- `desktop-print-generation`: Generate question and OMR PDFs on Windows, with optional Linux support, using Typst, Kalpurush, LaTeX, deterministic Mulberry32 shuffling, and shared contracts.
- `omr-ingestion-api`: Issue short-lived Neon Object Storage upload authorization and ingest compact OMR JSON into the API with validation and persistence.
- `local-omr-scanning`: Read signed QR codes and bubbled roll numbers locally, classify bubble confidence, archive compressed WebP permanently, and upload cloud evidence.
- `omr-review-queue`: Let authorized staff review queued/uncertain OMR scans, match student identity, accept or reject scans, and retain review audit data.
- `student-identifiers`: Keep registration and roll identifiers as digit strings with fixed lengths of 10 and 6 digits.

### Modified Capabilities

None. The current OpenSpec specification inventory is empty.

## Impact

- Affected web/backend surfaces: `apps/api` Hono routes, shared Zod/OpenAPI contracts, `packages/contracts`, `packages/domain`, `packages/db`, and `apps/console/(staff)` on the `staff.` host.
- Affected desktop surface: `apps/desktop` in this monorepo, including the Windows Tauri shell, Typst, Kalpurush, LaTeX, OpenCV/pyzbar, local WebP storage, Neon Object Storage upload, and API client behavior. Linux is optional; macOS is planned later. Desktop installers are distributed separately from the web apps; a separate source repository is not required.
- Affected APIs: `/api/print/*`, `/api/omr/*`, bearer-token authentication, `X-Desktop-Version`, pre-signed Neon Object Storage PUT URLs, and compact OMR JSON ingest.
- Affected data: `students` identifier constraints, `printed_papers`, `omr_scans`, `omr_responses`, `exam_attempts`, `exam_attempt_answers`, `exams`, `exam_sets`, `exam_set_questions`, and review/audit fields.
- Affected dependencies: Better Auth/RBAC or scoped bearer tokens, PostgreSQL 18/Drizzle, Neon Object Storage, shared Mulberry32 vectors/contracts, Typst, Kalpurush, OpenCV, pyzbar, and Windows native packaging with optional Linux support.
- Security and evidence impact: desktop clients must use scoped bearer authentication; QR payloads must be signed by the server and verifiable offline with a public key; Neon Object Storage uploads must be short-lived and constrained; branch-PC archives and cloud evidence must remain traceable until authorized manual deletion.
- Source path: `apps/desktop` is established as the in-monorepo Tauri application; it is Windows-first, with optional Linux support and macOS deferred.
