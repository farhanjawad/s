Note: The logo file is located in the public/images folder.

# Spec Delta

## Purpose

Defines no-refund payment posting, same-day reversals, Director-approved corrections, cash summaries, and paisa-accurate reconciliation.

## ADDED Requirements

### Requirement: Append-only payment posting
The system SHALL allow authorized staff to post payments without refunds and SHALL prevent updates or deletion of posted student payments.

#### Scenario: Post a payment
- **WHEN** authorized staff posts a valid payment for an enrollment
- **THEN** the system creates an append-only payment record with receipt number, branch, amount, method, actor, and timestamp

#### Scenario: Attempt payment update
- **WHEN** an actor attempts to update or delete a posted student payment
- **THEN** the system rejects the mutation and preserves the original payment

### Requirement: Same-day reversal
The system SHALL allow a same-calendar-day reversal in Asia/Dhaka and SHALL require a reversal reference to the original payment.

#### Scenario: Reverse a payment on the same day
- **WHEN** staff posts a reversal for a payment on the same Asia/Dhaka calendar day
- **THEN** the system creates the reversal and updates the enrollment balance without modifying the original payment

#### Scenario: Reverse after the same day
- **WHEN** staff attempts a normal reversal after the original payment's Asia/Dhaka calendar day
- **THEN** the system rejects the reversal and requires the Director-approved correction path

### Requirement: Director-approved correction
The system SHALL require Director approval and a reason for a correction reversal posted after the same-day window.

#### Scenario: Approve a correction reversal
- **WHEN** a Director approves a correction reversal with a reason
- **THEN** the system records approver, reason, timestamp, and creates the correction reversal

### Requirement: Cash drawer reconciliation
The system SHALL produce a Daily Cash Drawer Summary grouped by branch, receiver, payment method, and Asia/Dhaka date.

#### Scenario: Close a cash drawer
- **WHEN** staff closes a branch cash drawer for a date
- **THEN** the system shows posted payments, reversals, correction reversals, and net collection for that date

### Requirement: Paisa-accurate reconciliation
The system SHALL reconcile fee balances, payments, reversals, corrections, and cross-branch transfers to the paisa.

#### Scenario: Reconcile one month of test data
- **WHEN** authorized staff runs reconciliation for one month of test fees and transfers
- **THEN** every enrollment balance and branch collection summary equals the transaction ledger to the paisa
