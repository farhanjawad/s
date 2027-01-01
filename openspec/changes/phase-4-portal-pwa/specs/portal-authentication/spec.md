# Spec Delta

## Purpose

Authenticates students and guardians on the portal and keeps every exam and account action bound to the correct person, enrollment, session, and authorization scope.

## ADDED Requirements

### Requirement: Student identity login
The system SHALL authenticate a student using the student's registration number and roll number, with Turnstile verification and optional PIN where configured for the account.

#### Scenario: Valid student credentials
- **WHEN** a student submits a valid registration number, roll number, Turnstile result, and optional PIN
- **THEN** the system establishes a portal session scoped to that student's authorized profile and active enrollments

#### Scenario: Invalid student credentials
- **WHEN** credentials or the human verification result are invalid
- **THEN** the system rejects the login without revealing whether a registration number or roll number exists

### Requirement: Guardian identity and child switching
The system SHALL authenticate guardians and expose only linked children that remain eligible for the guardian's current authorization.

#### Scenario: Guardian with multiple children
- **WHEN** an authenticated guardian switches between linked children
- **THEN** all subsequent portal reads and mutations use the selected child's authorization scope

#### Scenario: Removed or ineligible child link
- **WHEN** a selected child link is removed or no longer eligible
- **THEN** the system clears the selection and prevents further reads or actions for that child

### Requirement: Single active exam session
The system SHALL permit only one active exam session for a student attempt and SHALL reject competing starts or submissions from another session.

#### Scenario: First session starts
- **WHEN** a student starts an eligible online exam
- **THEN** the system creates or resumes one owned active exam session and records server-authoritative start and deadline values

#### Scenario: Competing session is detected
- **WHEN** the same student attempt is started or used from a different session
- **THEN** the system rejects the competing session and preserves the original active attempt state
