Note: The logo file is located in the public/images folder.
# Spec Delta

## Purpose

Provides the administrative controls for defining academic sessions and active branch locations used by all Phase 1 workflows.

## ADDED Requirements

### Requirement: Academic session management
The system SHALL allow authorized admins to create, edit, activate, and archive academic sessions with a name, start date, and end date.

#### Scenario: Create an academic session
- **WHEN** an authorized admin submits a valid session name and date range
- **THEN** the system creates the academic session and records its audit actor

#### Scenario: Activate one current session
- **WHEN** an admin activates an academic session
- **THEN** the system makes that session current without allowing overlapping active session date ranges

### Requirement: Branch management
The system SHALL allow authorized admins to create and maintain branches with a name, address, phone, and active status.

#### Scenario: Deactivate a branch
- **WHEN** an admin deactivates a branch with no current operational dependency
- **THEN** the system prevents new operational assignments to that branch and preserves historical records

### Requirement: Session and branch auditability
The system SHALL record actor, timestamp, and changed fields for academic-session and branch mutations.

#### Scenario: Review a branch change
- **WHEN** an authorized auditor reviews branch history
- **THEN** the system shows the previous and new values together with the actor and timestamp

### Requirement: Administrative access scope
The system SHALL restrict academic-session and branch administration to Admin and Director roles, whose access is global and is not narrowed by branch mappings.

#### Scenario: Coordinator attempts administration
- **WHEN** a coordinator requests an academic-session or branch administration route
- **THEN** the system denies access regardless of the coordinator's assigned branches

#### Scenario: Branch-mapped admin manages another branch
- **WHEN** an Admin or Director manages a branch outside their assigned branch mappings
- **THEN** the system allows the operation because those roles have global scope

### Requirement: Separate admin hostname
The system SHALL serve admin console routes on `admin.domain` and keep admin routes off the staff console hostname.

#### Scenario: Open an admin route on another hostname
- **WHEN** a user opens an admin route on a hostname other than `admin.domain`
- **THEN** the system redirects a safe navigation to the same route on `admin.domain` and rejects a mutation sent to the wrong hostname
