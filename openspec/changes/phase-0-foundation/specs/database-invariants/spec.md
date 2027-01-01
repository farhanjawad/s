# Spec Delta

## Purpose

Defines the PostgreSQL schema and invariant behavior that every later application phase relies on for integrity, security, and historical truth.

## ADDED Requirements

### Requirement: Platform schemas and migrations must be complete
The system SHALL provide Drizzle schemas and raw PostgreSQL migrations for branches, academics, finance, exams, print/OMR, practice, and reporting data named by the architecture.

#### Scenario: Fresh database migration
- **WHEN** the migration set is applied to a fresh PostgreSQL 18 database
- **THEN** every architecture-defined table, view, constraint, index, and extension required by Phase 0 exists

### Requirement: Schedule overlaps must be rejected
The system SHALL reject overlapping active schedules for the same batch or teacher under the architecture's exclusion rules.

#### Scenario: Overlapping teacher schedule
- **WHEN** a new active schedule overlaps another active schedule for the same teacher
- **THEN** PostgreSQL rejects the insert/update

### Requirement: Payment history must be append-only
The system SHALL prevent ordinary application roles from updating or deleting posted student payments.

#### Scenario: Unauthorized payment update
- **WHEN** the restricted application role attempts to update or delete a posted payment
- **THEN** PostgreSQL rejects the operation

### Requirement: Installment sums must equal enrollment net fee
The system SHALL reject an installment plan whose sum differs from the enrollment's authoritative net fee.

#### Scenario: Inconsistent installment plan
- **WHEN** installments are inserted or changed so their sum differs from net fee
- **THEN** PostgreSQL rejects the deferred constraint transaction

### Requirement: Restricted roles and PII-safe views must exist
The system SHALL provide separate restricted application and maintenance roles, and SQL views that exclude guardian/student PII where the architecture requires PII stripping.

#### Scenario: Application role queries PII-stripped view
- **WHEN** the application role reads a PII-stripped view
- **THEN** the view returns required operational fields without guardian PII

### Requirement: Accepted OMR identity must be unique
The system SHALL prevent multiple accepted OMR scans for the same exam/student or the same printed paper.

#### Scenario: Concurrent accepted scan
- **WHEN** two concurrent reviews attempt to accept the same exam/student or printed paper
- **THEN** PostgreSQL permits only one accepted scan
