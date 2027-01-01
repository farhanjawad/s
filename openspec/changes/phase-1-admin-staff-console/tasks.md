Note: The logo file is located in the public/images folder.
# Tasks

## 1. Foundation and source access

- [x] 1.1 Confirm the target Repo 1 source tree is available and map existing `apps/console/(admin)`, `apps/console/(staff)`, and shared package paths; verify the mapping in a workspace inventory
- [x] 1.2 Verify Phase 0 database migrations, Better Auth/RBAC, branch scope, PostgreSQL triggers/views, domain helpers, and PDF engine are deployed in the test environment; verify with targeted smoke checks
- [x] 1.3 Add Phase 1 route/feature flags and shared console layout/navigation for admin/staff capabilities; verify authorized users see only their enabled surfaces

## 2. Academic setup and access controls

- [x] 2.1 Implement academic-session create/edit/activate/archive workflows and audit history; verify session tests cover valid ranges and overlapping active sessions
- [x] 2.2 Implement branch create/edit/deactivate workflows and audit history; verify historical records remain readable after deactivation
- [x] 2.3 Enforce global Admin/Director authorization for academic and branch administration and assigned-branch scope for coordinator batch/schedule/class routes; verify unauthorized and out-of-scope requests are denied
- [x] 2.4 Route admin console traffic through `admin.domain` and keep admin routes off the staff hostname; verify host redirects, wrong-host mutations, and role authorization

## 3. Courses, bundles, batches, and schedules

- [x] 3.1 Implement course, subject course, bundle, and constituent-subject management; verify bundle tests create one course with constituent subjects and base fee
- [x] 3.2 Implement batch create/edit/deactivate workflows and batch assignment; verify duplicate active subject assignments are rejected
- [x] 3.3 Implement schedule generation from batch weekday/time/date settings; verify generated classes avoid batch/teacher overlaps
- [x] 3.4 Implement class confirmation, taught/cancelled status updates, audit history, and rate snapshot; verify confirmation records actor, timestamp, and rate
- [x] 3.5 Add schedule conflict error presentation and coordinator recovery actions; verify a conflicting proposal reports the existing class and commits no partial schedule

## 4. Leads, admission, and guardians

- [x] 4.1 Implement Front-Desk Lead Tracker create/assign/update/follow-up/close workflows; verify lead history and assigned visibility
- [x] 4.2 Implement 1-click lead-to-admission conversion with registration and globally unique roll number issuance; verify duplicate roll numbers reject admission
- [x] 4.3 Implement guardian-student linking with relation, primary status, fee visibility, verifier, and timestamp; verify verified links enable only permitted guardian data
- [x] 4.4 Add admission and guardian audit/error handling; verify failed conversion preserves the lead and existing records

## 5. Enrollments, installments, and transfers

- [x] 5.1 Implement enrollment creation with list-fee snapshot, discount approval context, and duplicate active-enrollment prevention; verify bundle enrollment creates one enrollment
- [x] 5.2 Implement sequential unified installment-plan creation and deferred sum validation; verify mismatched plans commit no partial schedule
- [x] 5.3 Implement subject batch assignment through enrollment batches; verify duplicate active subject assignment is rejected
- [x] 5.4 Implement one-subject transfer with explicit dues-move choice; verify destination gains access and original branch retains access without dues move
- [x] 5.5 Implement transfer audit and dues attribution; verify past payments remain at the branch that received them

## 6. Payments and reconciliation

- [x] 6.1 Implement append-only payment posting with receipt number, branch, amount, method, actor, and timestamp; verify update/delete attempts are rejected
- [x] 6.2 Implement same-day Asia/Dhaka reversal with original-payment reference; verify same-day reversal updates balances without modifying the original
- [x] 6.3 Implement next-day correction reversal requiring Director approval and reason; verify unauthorized or unapproved correction is rejected
- [x] 6.4 Implement Daily Cash Drawer Summary grouped by branch, receiver, method, and Asia/Dhaka date; verify reversals/corrections count on the posting date
- [x] 6.5 Implement paisa-accurate reconciliation for fees, payments, reversals, corrections, and transfers; verify one month of test data balances to the paisa
- [x] 6.6 Add financial error handling and audit views; verify every rejected mutation preserves the original ledger and shows an actionable reason

## 7. Attendance, handouts, and PDFs

- [x] 7.1 Implement Browser QR Attendance Scanner with validated student ID lookup and class context; verify valid scans create one attendance record and duplicates are reported
- [x] 7.2 Implement Lecture Sheet Handout Tracker with material/student/branch/issuer context; verify duplicate material claims are rejected
- [x] 7.3 Implement Kalpurush receipt generation from authoritative payment/enrollment/student/branch records; verify rendered Bangla receipt fields and totals
- [x] 7.4 Implement student ID card generation with roll, registration, name, branch, and QR identifier; verify card output matches authoritative records
- [x] 7.5 Implement admit card generation with student, branch, exam/activity, date, and venue; verify eligible students render printable cards
- [x] 7.6 Add scanner permission/malformed-code/manual fallback handling; verify failures do not create attendance or distribution records

## 8. Expenses, honorariums, and notices

- [x] 8.1 Implement expense submit/pending/approval workflow and self-approval prevention; verify submitter cannot approve their own expense
- [x] 8.2 Implement honorarium payout draft from confirmed classes with rate/billable minutes and duplicate class-line prevention; verify duplicate schedule lines are rejected
- [x] 8.3 Implement expense/honorarium approval audit and error handling; verify approver, timestamp, and reason are retained
- [x] 8.4 Implement branch/course/batch notice publish, pin, expire, and remove workflows; verify audience scope and lifecycle behavior
- [x] 8.5 Add notice audience enforcement; verify unmatched users cannot see scoped notices

## 9. Integration and Phase 1 release gate

- [x] 9.1 Add automated tests for all Phase 1 capability scenarios and shared server invariants; verify the capability test suite passes
- [ ] 9.2 Run end-to-end Phase 1 pilot flows for academic setup, admission, enrollment, installment, payment, reversal, correction, transfer, attendance, handout, PDF, expense, honorarium, and notice; verify each flow completes without partial commits
- [ ] 9.3 Reconcile one month of test fees, cash summaries, and cross-branch transfers to the paisa; verify all ledgers and summaries match
- [x] 9.4 Verify a next-day correction requires Director approval and a one-subject transfer preserves both-branch access; verify both gate scenarios pass
- [ ] 9.5 Run production-like security, scope, audit, and rollback checks; verify unauthorized access is denied, audit records are complete, and feature rollback disables new routes without deleting history
- [ ] 9.6 Complete the Phase 1 release gate review and document the pilot evidence; verify all gate scenarios and test evidence are attached to the change
