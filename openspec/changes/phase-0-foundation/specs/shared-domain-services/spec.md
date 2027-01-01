# Spec Delta

## Purpose

Defines pure shared domain services that later phases can reuse without coupling business behavior to a specific app or vendor.

## ADDED Requirements

### Requirement: Mulberry32 must be deterministic and parity-testable
The system SHALL provide a pure Mulberry32 PRNG and golden vectors that produce identical ordered output for a given seed across Repo 1 and Repo 2.

#### Scenario: Shared golden vector
- **WHEN** Repo 1 and Repo 2 process the same seed and vector
- **THEN** both produce identical output

### Requirement: Task scheduling must be provider-independent
The system SHALL expose a task-scheduler interface that can run one-shot scheduled work through QStash or a local queue provider without changing callers.

#### Scenario: QStash scheduling
- **WHEN** a caller schedules a one-shot task through the QStash provider
- **THEN** the task is delivered at the requested server-authoritative time

### Requirement: QStash webhooks must verify signed raw bodies
The system SHALL verify the raw-body SHA-256 JWT signature before accepting a QStash webhook.

#### Scenario: Valid signed webhook
- **WHEN** a webhook has a valid signature for its raw body
- **THEN** the system accepts the webhook

#### Scenario: Tampered webhook
- **WHEN** the raw body or signature is altered
- **THEN** the system rejects the webhook

### Requirement: Video provider access must be abstracted
The system SHALL expose a video-provider interface so later phases can switch providers without changing callers.

#### Scenario: Provider substitution
- **WHEN** the configured video provider is changed
- **THEN** callers continue using the same provider interface
