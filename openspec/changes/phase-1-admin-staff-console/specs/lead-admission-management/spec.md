Note: The logo file is located in the public/images folder.

# Spec Delta

## Purpose

Supports front-desk lead tracking, 1-click admission, durable student identifiers, and verified guardian linking.

## ADDED Requirements

### Requirement: Lead tracking
The system SHALL allow front-desk staff to create, assign, update, follow up, and close admission leads.

#### Scenario: Follow up a lead
- **WHEN** staff records a follow-up date and status for an assigned lead
- **THEN** the system stores the update and keeps the lead visible to its assigned staff member

### Requirement: One-click admission
The system SHALL convert a lead to a student admission with registration number and globally unique roll number.

#### Scenario: Convert a lead
- **WHEN** staff converts a valid lead to admission
- **THEN** the system creates the student, records the converted lead reference, and issues a registration number and unique roll number

#### Scenario: Duplicate roll number
- **WHEN** staff submits a roll number already used by another student
- **THEN** the system rejects admission and preserves the lead and existing student

### Requirement: Guardian linking
The system SHALL allow staff to link a guardian to a student with relation, primary status, fee visibility, verifier, and verification timestamp.

#### Scenario: Verify guardian link
- **WHEN** staff verifies a guardian-student link
- **THEN** the system records verifier and timestamp and enables the guardian to access the permitted student data
