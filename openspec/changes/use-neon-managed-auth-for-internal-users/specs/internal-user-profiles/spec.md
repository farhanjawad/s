# Spec Delta

## Purpose

Defines application profile and RBAC linking for managed-auth internal identities without storing login credentials in application tables.

## ADDED Requirements

### Requirement: Managed-auth user ID links to internal profile
The system SHALL link a managed-auth user ID to one internal profile record containing employee/staff/teacher data and active status.

#### Scenario: Linked internal profile
- **WHEN** a managed-auth account has a valid internal profile link
- **THEN** application routes resolve the account to the authoritative profile

#### Scenario: Unlinked managed-auth account
- **WHEN** a managed-auth account has no internal profile link
- **THEN** the system denies internal application access

### Requirement: Internal roles and branch assignments remain normalized
The system SHALL store internal roles, permissions, branch assignments, and multi-role memberships in normalized application records independent of managed-auth login data.

#### Scenario: Multi-role internal user
- **WHEN** an internal profile has admin and teacher roles
- **THEN** the system resolves both role assignments and evaluates each against the current subdomain

### Requirement: Subdomain role context is enforced
The system SHALL map roles/permissions to valid subdomains and SHALL deny a role/permission on a host where it is not allowed.

#### Scenario: Staff role on teacher subdomain
- **WHEN** a staff-only role is used on `teacher.`
- **THEN** the system denies the action

### Requirement: Profile changes do not alter managed-auth identity
The system SHALL allow internal profile, role, branch, and active-status changes without changing the managed-auth account ID or email identity.

#### Scenario: Role reassignment
- **WHEN** an authorized admin changes a user's role or branch assignment
- **THEN** the managed-auth user ID remains unchanged and authorization reflects the new assignment

### Requirement: Deactivation denies internal access
The system SHALL deny internal application access when the linked profile is inactive, even if the managed-auth account remains valid.

#### Scenario: Inactive internal profile
- **WHEN** a managed-auth account signs in but its internal profile is inactive
- **THEN** the system denies internal application access
