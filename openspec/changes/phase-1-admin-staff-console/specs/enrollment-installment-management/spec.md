Note: The logo file is located in the public/images folder.

# Spec Delta

## Purpose

Defines enrollment creation and unified installment plans for courses and bundles across Phase 1 staff workflows.

## ADDED Requirements

### Requirement: Enrollment creation
The system SHALL create one active enrollment per student and course, snapshot the list fee, and record discounts with approval context.

#### Scenario: Enroll a student in a bundle
- **WHEN** staff enrolls a student in a bundle course
- **THEN** the system creates one enrollment and one unified fee plan for the bundle

#### Scenario: Duplicate active enrollment
- **WHEN** staff attempts another active enrollment for the same student and course
- **THEN** the system rejects the duplicate and preserves the existing enrollment

### Requirement: Unified installment plan
The system SHALL create a sequential installment plan whose total equals the enrollment net fee.

#### Scenario: Create valid installments
- **WHEN** staff submits installment amounts for an enrollment
- **THEN** the system accepts the plan only when the sum equals the enrollment net fee to the paisa

#### Scenario: Reject mismatched installments
- **WHEN** installment amounts do not equal the enrollment net fee
- **THEN** the system rejects the plan and stores no partial installment schedule

### Requirement: Enrollment transfer visibility
The system SHALL preserve branch access for both branches after a one-subject transfer while moving unpaid dues only when staff explicitly requests it.

#### Scenario: Transfer one subject
- **WHEN** staff transfers one subject to another branch without moving dues
- **THEN** the original branch retains access to the student's active batch and the destination branch gains access
