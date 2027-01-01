Note: The logo file is located in the public/images folder.

# Spec Delta

## Purpose

Supports expense submission, approval controls, and honorarium payout drafting and approval for Phase 1 operations.

## ADDED Requirements

### Requirement: Expense entry
The system SHALL allow authorized staff to submit expenses with category, amount, date, branch, description, and submitter.

#### Scenario: Submit an expense
- **WHEN** staff submits a valid expense
- **THEN** the system records it as pending approval with submitter and timestamp

### Requirement: Expense approval
The system SHALL restrict expense approval to Admin and Director roles, prevent an expense submitter from approving their own expense, and record approver, timestamp, and reason.

#### Scenario: Self-approval attempt
- **WHEN** the submitter attempts to approve their own expense
- **THEN** the system rejects approval and preserves the pending state

#### Scenario: Approve an expense
- **WHEN** an Admin or Director approves another user's pending expense with a reason
- **THEN** the system records the approver, timestamp, and reason

### Requirement: Honorarium payout
The system SHALL draft honorarium payouts from confirmed class records and prevent duplicate payout lines for the same class schedule.

#### Scenario: Draft a payout
- **WHEN** an authorized coordinator drafts honorarium payouts for confirmed classes
- **THEN** the system creates payout lines with teacher, class, rate, billable minutes, and total

#### Scenario: Duplicate payout line
- **WHEN** a payout draft includes a class schedule already assigned to a payout line
- **THEN** the system rejects the duplicate line and keeps the existing payout

### Requirement: Honorarium approval
The system SHALL restrict honorarium payout approval to Admin and Director roles and SHALL retain the approver, timestamp, and reason.

#### Scenario: Approve an honorarium payout
- **WHEN** an Admin or Director approves a draft payout with a reason
- **THEN** the system records the approval details and preserves the payout lines
