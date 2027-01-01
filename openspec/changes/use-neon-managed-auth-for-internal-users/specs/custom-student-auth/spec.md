# Spec Delta

## Purpose

Defines custom student authentication using a separate student credential table linked to the authoritative student profile.

## ADDED Requirements

### Requirement: Student credentials use a separate table
The system SHALL store student authentication credentials in a separate student-auth table, not in Neon managed auth.

#### Scenario: Student credential creation
- **WHEN** an authorized workflow creates a student credential
- **THEN** the credential is stored in the student-auth table and linked to the authoritative student profile

### Requirement: Student login uses registration and roll numbers
The system SHALL authenticate students using registration number and roll number according to the architecture's existing student identity rules.

#### Scenario: Valid student login
- **WHEN** a student submits a valid registration number and roll number
- **THEN** the system resolves the authoritative student profile and creates a custom student session

#### Scenario: Invalid student login
- **WHEN** registration number or roll number does not resolve to a valid student credential
- **THEN** the system denies login without revealing which identifier failed

### Requirement: Student credential is unique and linked
The system SHALL enforce one credential record per student and SHALL prevent a student-auth record from linking to a missing or duplicate student profile.

#### Scenario: Duplicate student credential
- **WHEN** a workflow attempts to create a second credential for the same student
- **THEN** the system rejects the duplicate

### Requirement: Student password/PIN changes remain custom
The system SHALL support custom student password/PIN changes and resets without modifying Neon managed-auth accounts.

#### Scenario: Student PIN change
- **WHEN** an eligible student changes their optional PIN
- **THEN** the student-auth table is updated and managed-auth identity is unaffected
