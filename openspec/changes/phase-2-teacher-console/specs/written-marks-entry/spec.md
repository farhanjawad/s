Note: The logo file is located in the public/images folder.
# Spec Delta

## Purpose

Lets authorized teachers enter and persist written marks for hybrid or written exam attempts with server-authoritative validation and audit evidence.

## ADDED Requirements

### Requirement: Teacher can enter written marks for scoped attempts
The system SHALL allow an assigned teacher to enter written marks only for attempts belonging to an exam and branch the teacher is authorized to assess.

#### Scenario: Written marks entered
- **WHEN** an authorized teacher submits written marks within the configured maximum
- **THEN** the system stores the marks on the attempt and records the teacher and entry time

#### Scenario: Out-of-scope attempt rejected
- **WHEN** a teacher submits marks for an attempt outside the teacher's authorized exam or branch
- **THEN** the system rejects the request and does not update the attempt

### Requirement: Written marks validation is server authoritative
The system SHALL reject non-numeric marks, negative marks, and marks above the configured written maximum.

#### Scenario: Invalid mark rejected
- **WHEN** a teacher submits a negative mark or a mark above the written maximum
- **THEN** the system rejects the submission and preserves the prior stored mark

#### Scenario: Valid decimal mark accepted
- **WHEN** a teacher submits a decimal mark within the configured maximum
- **THEN** the system stores the decimal mark with the configured precision

### Requirement: Written marks entry is auditable
The system SHALL retain an audit record for each written-mark change and SHALL prevent silent overwrite of a previously finalized entry.

#### Scenario: Mark change audited
- **WHEN** an authorized teacher changes an existing written mark
- **THEN** the system records the prior value, new value, teacher, and change time

#### Scenario: Finalized entry protected
- **WHEN** a teacher attempts to overwrite a finalized written-mark entry without authorization
- **THEN** the system rejects the overwrite
