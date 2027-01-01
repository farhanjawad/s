# Spec Delta

## Purpose

Defines shared Zod/OpenAPI contracts and deterministic vectors that Repo 1 and Repo 2 consume without drift.

## ADDED Requirements

### Requirement: Shared contracts must validate API boundaries
The system SHALL provide shared Zod/OpenAPI contracts for print, OMR, webhook, and later cross-service boundaries.

#### Scenario: Valid contract input
- **WHEN** a caller submits data conforming to a shared contract
- **THEN** the API/client accepts the value

#### Scenario: Invalid contract input
- **WHEN** a caller submits data outside a shared contract
- **THEN** validation rejects the value before state changes

### Requirement: Repo 2 must consume generated client contracts
The system SHALL generate or export client-compatible contract types for Repo 2 without duplicating independent request/response definitions.

#### Scenario: Contract update
- **WHEN** a shared contract changes
- **THEN** Repo 2's generated client type reflects the change

### Requirement: Mulberry32 vectors must be shared
The system SHALL publish golden Mulberry32 vectors and seed fixtures from shared contracts for Repo 1 and Repo 2 parity tests.

#### Scenario: Shared vector parity
- **WHEN** both repositories process the shared vectors
- **THEN** their ordered output is identical
