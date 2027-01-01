# Spec Delta

## Purpose

Defines shared Neon managed-auth identity behavior for admin, staff, and teacher subdomains, including one account per email and host-specific authorization.

## ADDED Requirements

### Requirement: Internal subdomains use one managed-auth account pool
The system SHALL use one Neon managed-auth environment for `admin.`, `staff.`, and `teacher.` so one email has one managed-auth account across all three subdomains.

#### Scenario: Same email on all internal subdomains
- **WHEN** an internal user signs in with the same email on admin, staff, or teacher
- **THEN** the system resolves the same managed-auth user identity

### Requirement: Subdomain authorization is independent of account identity
The system SHALL evaluate host-specific role and permission context after managed-auth identity validation and SHALL deny access when the account lacks the required role/permission for that subdomain.

#### Scenario: Teacher account on admin subdomain
- **WHEN** a managed-auth account with only a teacher role visits `admin.`
- **THEN** the system denies admin access

#### Scenario: Multi-role account on valid subdomain
- **WHEN** a managed-auth account has a role valid for the current subdomain
- **THEN** the system may authorize the requested action according to normalized permissions

### Requirement: Internal sessions are host-isolated
The system SHALL preserve host-isolated subdomain sessions so signing in on one internal subdomain does not automatically grant session access on another.

#### Scenario: Sign-in on staff only
- **WHEN** a user signs in on `staff.` and visits `admin.` or `teacher.`
- **THEN** those subdomains do not inherit the staff session

### Requirement: Managed-auth account creation is controlled
The system SHALL prevent unrestricted public signup for internal managed-auth accounts and SHALL provision internal accounts through an authorized administrative workflow.

#### Scenario: Public internal signup
- **WHEN** an unauthenticated caller attempts to self-register an admin/staff/teacher account
- **THEN** the system rejects the signup

#### Scenario: Authorized internal provisioning
- **WHEN** an authorized admin provisions an internal account
- **THEN** the managed-auth account is created and can be linked to an internal profile

### Requirement: Trusted domains include every internal origin
The system SHALL trust every production and preview origin used for internal managed-auth callbacks and redirects.

#### Scenario: Internal callback origin
- **WHEN** managed auth redirects to an `admin.`, `staff.`, or `teacher.` callback origin
- **THEN** the origin is accepted only if it is configured as trusted
