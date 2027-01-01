# Spec Delta

## Purpose

Defines custom guardian authentication using a separate guardian credential table linked to the authoritative guardian profile.

## ADDED Requirements

### Requirement: Guardian credentials use a separate table
The system SHALL store guardian authentication credentials in a separate guardian-auth table, not in Neon managed auth.

#### Scenario: Guardian credential creation
- **WHEN** an authorized workflow creates guardian credentials
- **THEN** the credentials are stored in the guardian-auth table and linked to the authoritative guardian profile

### Requirement: Guardian login uses phone and password
The system SHALL authenticate guardians using phone and password according to the architecture's guardian identity rules.

#### Scenario: Valid guardian login
- **WHEN** a guardian submits a valid phone and password
- **THEN** the system resolves the authoritative guardian profile and creates a custom guardian session

#### Scenario: Invalid guardian login
- **WHEN** phone or password does not match a valid guardian credential
- **THEN** the system denies login without revealing which identifier failed

### Requirement: Guardian credential is unique and linked
The system SHALL enforce one credential record per guardian and SHALL prevent a guardian-auth record from linking to a missing or duplicate guardian profile.

#### Scenario: Duplicate guardian credential
- **WHEN** a workflow attempts to create a second credential for the same guardian
- **THEN** the system rejects the duplicate

### Requirement: Guardian password reset remains custom
The system SHALL support custom guardian password reset and temporary-password workflows without modifying Neon managed-auth accounts.

#### Scenario: Guardian password reset
- **WHEN** an authorized staff workflow resets a guardian password
- **THEN** the guardian-auth table is updated and managed-auth identity is unaffected
