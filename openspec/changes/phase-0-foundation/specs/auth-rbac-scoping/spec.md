# Spec Delta

## Purpose

Defines shared authorization, branch visibility, and PII-safe query behavior that all later app surfaces must use.

## ADDED Requirements

### Requirement: RBAC must authorize actions
The system SHALL resolve normalized roles and permissions and SHALL deny actions not granted to the authenticated principal.

#### Scenario: Missing permission
- **WHEN** an authenticated user requests an action without the required permission
- **THEN** the system denies the action

### Requirement: Branch scope must control row visibility
The system SHALL apply branch scope to visible rows using home branch and active enrollment-batch teaching relationships where the architecture defines cross-branch visibility.

#### Scenario: Cross-branch student visibility
- **WHEN** a student is taught at two branches through active enrollment batches
- **THEN** both branches may see that student's scoped rows

### Requirement: PII-safe queries must exclude guardian PII
The system SHALL provide query/view behavior that excludes guardian PII from teacher and other surfaces that require anonymized data.

#### Scenario: Teacher inquiry query
- **WHEN** a teacher-facing query reads the anonymized inquiry view
- **THEN** guardian phone, identity, and other prohibited PII are absent

### Requirement: Desktop clients must use scoped bearer tokens
The system SHALL authenticate desktop print/OMR clients with scoped bearer tokens and SHALL deny tokens without the required desktop scope.

#### Scenario: Desktop token without print scope
- **WHEN** a desktop client uses a bearer token lacking print/OMR scope
- **THEN** the API denies the request
