# Design

Note: The logo file is located in the public/images folder.

## Context

See `proposal.md` for motivation and scope. The architecture defines the existing `printed_papers`, `omr_scans`, `omr_responses`, `exam_attempts`, and `exam_attempt_answers` data, API-gated print flow, local OMR archive/upload flow, and Phase 3 release gates. The desktop source will live in the existing monorepo at `apps/desktop`, alongside the API and shared packages, rather than in a separately maintained repository.

The desktop app is new; existing workspace packages and API implementations should be inspected for reuse before adding parallel code.

The desktop app will use Tauri/Rust for a Windows-first native shell and Rust-side OpenCV/pyzbar or native process integration. Windows is the required release target; Linux is optional where assets and validation are available, and macOS support is deferred to a later phase. Keeping its source in the monorepo avoids a separate source-repository workflow while preserving independent desktop builds and installer releases.

## Goals / Non-Goals

**Goals:**
- Make the API the authority for paper reservation, serials, shuffle seeds, QR tokens, void/reprint history, OMR ingest, and review state.
- Keep desktop generation/scanning local so branch PCs can render Bangla PDFs and scan sheets without browser Chromium; limit the desktop UI to print and scan workflows.
- Preserve a permanent branch-PC WebP archive and a Neon Object Storage dispute copy until authorized manual deletion.
- Allow locally validated OMR scans to queue durably during network outages and sync when connectivity returns; keep staff administration and review in the web console.
- Keep the shared Mulberry32 contract and golden vectors authoritative across `packages/domain` and `apps/desktop`.
- Give staff a bounded review queue that cannot accept ambiguous student/paper identities.

**Non-Goals:**
- Implement online exam runner, student/guardian portal, or Phase 4 ranking/practice behavior.
- Decide the final BDIX deployment, local queue provider, or Phase 5 DNS/VPS cutover.
- Replace the architecture's existing database schema with a separate OMR database.
- Add browser-based OMR scanning or Chromium PDF rendering.
- Define final native packaging/signing details beyond the Windows release gate and optional Linux support.

## Decisions

### Decision: API-gated print reservation is a transaction

`POST /api/print/exams/:examId/batches` will validate bearer scope, `X-Desktop-Version`, exam/set state, and requested count, then atomically insert `N` `printed_papers` rows and return serial, shuffle seed, server-signed QR token, and `orderedExamSetQuestionIds` for each paper. The API will compute each ordered ID list from the selected set using that paper's shuffle seed and the shared Mulberry32 contract. The desktop will persist the returned identity and order as a local paper manifest, use that order for the printed questions, and map scanner fields such as `q1` to the corresponding question ID before archiving the scan. The transaction will use database uniqueness and selected-set constraints to prevent partial batches.

The API will remain authoritative for serial allocation and QR token creation. The desktop app will not synthesize paper identities. A void/reprint operation will transactionally mark the old paper voided and insert a linked replacement with a new serial/QR identity.

Alternatives considered:
- The desktop app allocating serials/seeds: rejected because it would permit duplicate/forged identities and break audit authority.
- API returning only a batch seed: rejected because each paper needs a unique serial and QR identity, and void/reprint must preserve exact paper history.

### Decision: The monorepo desktop app uses a native shell with shared contracts and local Typst

The desktop app will live at `apps/desktop`, with its JavaScript package managed by the existing `apps/*` npm workspace and its native Tauri/Rust project kept inside that app. Windows is the required target; Linux may be built as an additional target, while macOS is deferred. It will use a native process/service layer for Typst, Kalpurush fonts, LaTeX assets, and local file output. The app will consume the shared API contract and Mulberry32 golden vectors; Rust code will use generated or explicitly parity-tested wire types rather than trying to import TypeScript types directly. A reserved paper's returned shuffle seed will be passed to the same Mulberry32 algorithm used by `packages/domain`.

The app will compile question and OMR PDFs only after a successful reservation. It will verify returned serial/QR identity against the generated artifact before reporting a paper as printed.

The print UI will accept a local JSON object keyed by exam-set question ID, with each value containing the question body supported by the existing renderer. Before generating a reserved paper, the desktop will require a body for every ID in that paper's `orderedExamSetQuestionIds` and render the bodies in that exact order. It will not fall back to unkeyed freeform content. The same ordered IDs will be saved with the local paper manifest for later OMR response mapping.

Alternatives considered:
- Browser/Chromium PDF rendering: rejected by the architecture's zero-Chromium rule and known Bangla shaping failures.
- Server-side PDF generation in `apps/api`: rejected because the desktop app must generate on branch PCs and the architecture reserves API for authority/ingest, not local print compilation.
- A separate desktop source repository: rejected because it adds a second repository and cross-repository coordination burden for a solo maintainer without changing the need for independently packaged desktop releases.

### Decision: OMR ingest uses two-stage evidence and a compact JSON transaction

The local scanner will first write a compressed grayscale WebP to the permanent branch-PC archive. It will then request a short-lived Neon Object Storage pre-signed PUT URL from `/api/omr/*`, upload the WebP copy to the private `assets` bucket, and submit compact JSON describing paper/QR identity, detected roll number, bubble classifications, and local archive reference.

Neon Object Storage does not enforce lifecycle expiration. Cloud OMR objects remain until an authorized operator manually deletes them; deletion does not remove the branch-PC archive or database scan metadata.

The API will validate the QR/paper/exam context and required evidence references, then transactionally create/update `omr_scans` and `omr_responses`. Unclear/multiple classifications remain explicit and queue the scan for review. The API will not convert uncertainty into a definitive answer.

Alternatives considered:
- Upload JSON first and WebP later: rejected because evidence and response ingest could diverge.
- Browser/direct multipart upload: rejected because the architecture requires direct pre-signed Neon Object Storage PUT and desktop-authenticated ingest.
- API receiving raw sheet pixels: rejected because it would increase bandwidth and move local OpenCV work to the cloud.

### Decision: Local OMR validates signed QR before reading bubbles

The API will sign QR payloads with a private key. The desktop app will use trusted public keys, identified by a key ID in the signed payload, to verify QR authenticity offline against the expected exam/batch before processing roll-number or answer bubbles. Public keys needed for offline verification and the expected scan context must be available locally before scanning. The app will read 200-dpi sheets with OpenCV/pyzbar, classify clear/blank/multiple/unclear values, and retain uncertainty rather than forcing an answer. The desktop app will not contain a shared QR-signing secret.

The local archive and a durable outbox record containing the compact scan payload will be committed before any cloud action. The outbox will survive app restarts and expose pending, uploading, and synced states separately from the server-side OMR review state. When connectivity is unavailable, the scanner will retain the scan locally and continue; when connectivity returns, a sync worker will upload the archived WebP and then submit the payload with a stable idempotency key. It will mark the outbox item synced only after both operations are acknowledged. Retries will reuse the same scan identity and must not create duplicate cloud objects or scan rows.

The desktop implementation will use SQLite under the operating system's app-local data directory for transactional outbox records and retain the corresponding WebP files in a sibling archive directory. The storage layer will write and verify the archive before committing its outbox row; an archive or database error must be reported instead of returning a queued-success result.

Alternatives considered:
- Put a shared HMAC signing secret in the desktop client: rejected because an extractable client secret would allow forged paper identities.
- Require online QR verification for each scan: rejected because it would prevent scanning during branch network outages.
- Automatically choose one answer for multiple marks: rejected because it would silently alter exam evidence.

### Decision: Staff review is a state machine over existing OMR rows

The `staff.` queue will query `omr_scans` in `queued`/`needs_review` states, show uncertainty, detected roll number, paper identity, timestamp, and evidence links, and require staff OMR review permission plus branch scope. Staff can match a detected roll number to an authoritative student only when the match is unique.

Acceptance will require consistent paper, student, and response classifications. It will persist reviewer/timestamp and promote the scan to `accepted`. The accepted scan will feed the existing `exam_attempts`/`exam_attempt_answers` authoritative path for OMR/hybrid source. Rejection will require a reason and preserve evidence/responses/audit data.

Alternatives considered:
- Automatic acceptance on clear scan: rejected because the architecture requires staff review before a scan becomes authoritative.
- Staff editing raw bubble labels freely: rejected because raw detector output and uncertainty evidence must remain traceable.

### Decision: Database uniqueness protects accepted OMR identity

The existing database constraints will remain the authority: one accepted scan per `(exam_id, student_id)` and one accepted scan per `printed_paper_id`. Staff acceptance will be transactionally checked so concurrent reviews cannot create two accepted scans for the same student/paper.

Alternatives considered:
- Application-only uniqueness checks: rejected because concurrent staff actions could bypass them.
- Allowing multiple accepted scans: rejected because it would make exam attempt source ambiguous.

### Decision: Student identifiers use fixed-width digit strings

Registration numbers are exactly 10 ASCII digits and roll numbers are exactly 6 ASCII digits. They remain strings throughout the database, shared contracts, staff admission, portal login, OMR ingestion, and printed bubble grids so leading zeroes are preserved. A data-repair step must reissue identifiers that do not match these widths before the database constraints are applied; linked student records are retained.

Alternatives considered:
- Numeric database types: rejected because they discard leading zeroes.
- Variable-length identifiers: rejected because OMR bubble grids and login matching require stable widths.

## Risks / Trade-offs

- [Cross-language contract drift] → Keep API contracts authoritative in the existing shared contract/OpenAPI sources and verify generated Rust bindings or explicit parity tests against them.
- [Desktop build tooling in the monorepo] → Keep Rust/Tauri tooling scoped to `apps/desktop`; ensure ordinary web-app tasks do not require desktop toolchains.
- [Offline outbox corruption or duplicate sync] → Persist archive references and stable scan/idempotency identities durably; test process restarts and retries across upload and ingest boundaries.
- [Public-key rotation while a branch PC is offline] → Include a key ID in signed QR payloads and retain trusted verification keys needed for locally issued papers; define key retirement and update policy before rollout.
- [Typst binary/font distribution differs by OS] → Make Windows packaging and Bangla rendering the required gate, validate Linux when available, and defer macOS packaging to a later phase.
- [OpenCV/pyzbar packaging is native and platform-sensitive] → Isolate scanner dependencies behind a native service, add CI smoke tests, and retain local archive on failure.
- [Neon pre-signed URL misuse] → Constrain object path, content type, expiry, and authenticated scan identity; reject mismatched object paths.
- [Local archive loss before cloud upload] → Keep local archive first and expose retry; never claim cloud evidence until upload succeeds.
- [Concurrent staff acceptance] → Use database uniqueness and transaction checks; return a conflict when another accepted scan wins.
- [Unverified implementation paths] → Inspect the current web/backend source and workspace conventions before adding the desktop app under `apps/desktop`.

## Migration Plan

1. Add/verify database schema and constraints for print reservations, OMR scans/responses, and review state.
2. Deploy shared contracts and API print/OMR routes behind feature/config flags.
3. Add API tests for auth/version, atomic reservation, void/reprint, QR mismatch, pre-signed upload, ingest validation, and concurrent acceptance.
4. Release the `apps/desktop` print engine with API-gated reservation and shared Mulberry32 vectors.
5. Release the desktop scanner with local archive, Neon Object Storage upload, and compact JSON ingest.
6. Deploy `staff.` OMR review queue after API ingest is stable.
7. Verify shared shuffle parity and the print-to-accepted-attempt flow before declaring Phase 3 complete.
8. Release desktop installers independently from web deployments, using desktop-specific versioning and release jobs while keeping source and shared contracts in this monorepo.
9. Rollback: disable desktop/API feature flags and stop new reservations/ingest; retain persisted paper/scan evidence and review rows. Do not delete rows during rollback.

## Open Questions

- The exact desktop UI packaging and generated Rust contract tooling should be selected during implementation, after inspecting existing workspace conventions.
