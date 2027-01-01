# Proposal
Note: The logo file is located in the public/images folder.

## Why

Architecture.md defines Phase 1 as the first operational release of the coaching-center platform: the admin and staff consoles must support academic setup, admissions, enrollment, finance, attendance, handouts, PDFs, expenses, honorariums, and branch notices. The platform needs these workflows before teacher or student surfaces can operate on complete, reconciled data.

## What Changes

- Add admin/staff console workflows for academic sessions and branches.
- Add course, bundle, and batch management, including schedule generation and class confirmation.
- Add Front-Desk Lead Tracker, 1-click admission, registration/roll-number issuance, and guardian linking.
- Add enrollments with unified installment plans.
- Add no-refund payment posting, same-day reversals, Director-approved correction reversals, and paisa-accurate reconciliation.
- Add Daily Cash Drawer Summary and cash/collection reconciliation.
- Add Kalpurush receipts, student ID cards, and admit cards.
- Add Browser QR Attendance Scanner and Lecture Sheet Handout Tracker.
- Add expense entry and honorarium payout workflows.
- Add branch notices.
- Add Phase 1 release gates for reconciliation, correction approval, and cross-branch transfer visibility.

## Capabilities

### New Capabilities
- `academic-session-branch-management`: Manage academic sessions and active branches.
- `course-bundle-batch-management`: Manage courses, bundles, subjects, batches, and batch assignments.
- `schedule-generation-confirmation`: Generate schedules and confirm or update classes.
- `lead-admission-management`: Track leads, convert them to admissions, issue registration/roll numbers, and link guardians.
- `enrollment-installment-management`: Create enrollments and one unified installment plan per enrollment.
- `payment-reconciliation`: Post no-refund payments, reversals, corrections, and reconcile cash/collections.
- `attendance-handout-tracking`: Record QR attendance and track lecture-sheet/book handouts.
- `receipt-id-admit-card-generation`: Generate Kalpurush receipts, student ID cards, and admit cards.
- `expense-honorarium-management`: Submit expenses and create/approve honorarium payouts.
- `branch-notice-management`: Publish and manage notices for branches, courses, or batches.

### Modified Capabilities

None. The current OpenSpec specification inventory is empty.

## Impact

- Affected surfaces: `apps/console/(admin)` and `apps/console/(staff)` from the architecture's Repo 1 topology.
- Affected shared systems: `packages/db`, `packages/auth`, `packages/domain`, and `packages/pdf`.
- Affected data: academic sessions, branches, courses/bundles, batches, schedules, leads, students, guardians, enrollments, installments, payments, attendance, distributions, expenses, honorariums, notices, and related audit records.
- Affected APIs and integrations: server actions/API routes for admin/staff workflows, Better Auth/RBAC, PostgreSQL invariants, Typst/Kalpurush PDFs, and browser QR scanning.
- Current workspace limitation: this workspace contains the architecture and OpenSpec root but not the target Repo 1 source tree. Implementation paths and existing-code reuse must be verified when the target repository becomes available.
