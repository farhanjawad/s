# Design

## Context

Architecture.md defines Phase 1 as the admin/staff console release over the Phase 0 foundation. The current workspace contains the architecture and OpenSpec root but not the target Repo 1 source tree, so this design uses the architecture's stated topology and constraints rather than existing code paths. The target implementation is `apps/console/(admin)` and `apps/console/(staff)` in Repo 1, with shared behavior in `packages/db`, `packages/auth`, `packages/domain`, and `packages/pdf`.

The Phase 1 behavior is captured in the capability deltas under `specs/`. This design explains the implementation approach and boundaries without restating every requirement.

## Goals / Non-Goals

**Goals:**
- Deliver complete admin/staff console workflows for the entire Architecture.md Phase 1 row.
- Enforce financial, scheduling, RBAC, branch-scope, and audit invariants in shared/server-authoritative layers.
- Keep UI workflows transactional and observable, with explicit errors and audit records.
- Preserve historical truth for fees, rates, payments, transfers, and generated documents.
- Meet the Phase 1 release gate: paisa-accurate reconciliation, Director-approved next-day corrections, and cross-branch access after one-subject transfer.

**Non-Goals:**
- Implement teacher console, student/guardian portal, desktop print/OMR, or Phase 2-5 behavior.
- Replace the Phase 0 database/auth/domain foundations.
- Define final visual component structure or exact route names; those are resolved when the target Repo 1 source becomes available.
- Add commercial scale, BDIX deployment, SMS OTP, bKash/Nagad, or optional video providers.

## Decisions

### Server-authoritative invariants

All material mutations will be enforced by PostgreSQL constraints/triggers and shared server/domain services, never by console UI alone. The database remains the source of truth for schedule non-overlaps, installment sums, append-only payments, unique identifiers, branch visibility, and financial balances.

Alternatives considered: UI-only validation or ORM-only checks. These were rejected because any console route or future app could bypass them and corrupt data.

### Shared command/query boundaries

Admin/staff routes will call shared server services or Server Actions that validate session, role permission, and branch scope before loading or mutating data. The UI will remain a thin workflow layer. Shared query helpers will apply `withBranchScope()` and equivalent branch visibility rules.

Alternatives considered: direct route-specific Drizzle queries. Rejected because duplicated scope logic would create inconsistent visibility and security gaps.

### Transactional workflow writes

Admission conversion, enrollment creation, installment plan creation, payment posting, reversal/correction, and transfer operations will use database transactions. A workflow succeeds only when all linked records and audit entries commit together.

Alternatives considered: independent writes with compensating cleanup. Rejected because partial commits would create unreconciled records.

### Financial ledger rules

Student payments remain append-only. Same-day reversals use Asia/Dhaka calendar-day comparison. After the window, only a Director-approved correction reversal is accepted. The original payment is never updated or deleted. Daily summaries and balance queries derive from the ledger so reversals and corrections count on the day posted.

Alternatives considered: mutable payment rows or refund records. Rejected by the architecture's no-refund/append-only requirement.

### Unified enrollment fee plan

One enrollment owns one net fee and one sequential installment plan. Bundle enrollments create one enrollment and one unified plan, even when multiple subjects are assigned. A deferred constraint trigger verifies installment sum equals net fee.

Alternatives considered: separate plans per subject. Rejected because bundles and transfers require one unified balance and one branch-owned due ledger.

### Schedule generation and confirmation

Schedule generation reads batch weekday/time/date settings and proposes classes in a transaction. PostgreSQL exclusion constraints reject teacher/batch overlaps. Confirmation snapshots the applicable teacher rate and records confirmer/timestamp. Cancelled classes remain historical and are excluded from active conflict checks.

Alternatives considered: generate and validate entirely in application code. Rejected because concurrency and future route bypasses could still create overlaps.

### Branch visibility and transfer behavior

Cross-branch student visibility follows active enrollment batches and `home_branch_id`. A one-subject transfer adds destination visibility without removing original visibility. Unpaid dues move only when staff explicitly requests a dues move; past payments remain at the receiving branch.

Alternatives considered: move all visibility and dues together. Rejected because it would break the architecture's explicit dues-move rule and historical payment attribution.

### QR attendance and handouts

The browser scanner reads Student ID QR codes and sends a validated student identifier plus class/material context to server workflows. The server resolves the student, validates scope, and writes attendance/distribution records. Database uniqueness prevents duplicate attendance and duplicate material claims.

Alternatives considered: client-side duplicate detection. Rejected because concurrent scans and future clients could bypass it.

### PDF generation

Receipts, ID cards, and admit cards use the shared Typst/Kalpurush PDF engine. Documents are rendered from authoritative server records, with receipt/payment identifiers and current student/branch data. Browser print remains available for counter staff where the architecture permits.

Alternatives considered: React PDF or Chromium. Rejected by the architecture's Bangla shaping and zero-Chromium constraints.

## Risks / Trade-offs

- [Target Repo 1 source unavailable] → Confirm existing route/service/component structure when the target repository is available; keep this change's capability boundaries stable and adapt task paths.
- [Cross-cutting financial and scheduling invariants] → Phase 0 database migrations and triggers must be deployed and tested before Phase 1 workflows.
- [Concurrent admission or payment writes] → Use database uniqueness, transaction locking, and constraint errors surfaced as actionable user errors.
- [Paisa precision and timezone errors] → Use integer/minor-unit or exact decimal handling and Asia/Dhaka date conversion at the server boundary.
- [QR scanner compatibility] → Support camera permission failures, malformed codes, and fallback manual lookup; server validation remains authoritative.
- [PDF Bangla rendering] → Test Kalpurush/Typst output on Vercel preview before release and keep browser print fallback for counter staff.
- [Large Phase 1 scope] → Release by capability slice, but keep shared financial/scope foundations and release gates as blocking integration checks.

## Migration Plan

1. Verify Phase 0 migrations, roles, RBAC, branch scope, triggers, views, and PDF engine are present and healthy.
2. Deploy backward-compatible database migrations for any Phase 1-specific additions, then verify constraints in a test database.
3. Enable admin/staff routes behind feature flags or staged release.
4. Run seed/test scenarios for academic setup, admissions, enrollments, installments, payments, reversals, corrections, transfers, attendance, handouts, PDFs, expenses, honorariums, and notices.
5. Reconcile one month of test fees, cash summaries, and transfers to the paisa.
6. Verify a next-day correction requires Director approval and a one-subject transfer preserves both-branch access.
7. Pilot with a branch, then expand. Rollback disables new Phase 1 routes/features and retains database records; destructive rollback is not used because financial/audit history must remain.

## Open Questions

None for the planning scope. Exact target Repo 1 file paths, existing component patterns, and route names are intentionally deferred until the target source is available; these do not change the capability contracts or Phase 1 approach.
