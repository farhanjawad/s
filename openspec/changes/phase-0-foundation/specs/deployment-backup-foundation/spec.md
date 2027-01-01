# Spec Delta

## Purpose

Defines Vercel release setup, Neon Object Storage buckets, encrypted backup, yearly archival, and operational prerequisites that make later phases deployable and recoverable.

## ADDED Requirements

### Requirement: Neon Object Storage buckets must be private and declared
The system SHALL declare private `assets` and `backups` buckets in `neon.ts` so they are provisioned consistently on Neon branches.

#### Scenario: Branch storage setup
- **WHEN** the declared Neon config is applied to a branch
- **THEN** private `assets` and `backups` buckets are available on that branch

### Requirement: Vercel projects must be configured for three apps
The system SHALL define Vercel project setup for `apps/portal`, `apps/console`, and `apps/api`, including root directories and required environment boundaries.

#### Scenario: Preview deployment
- **WHEN** a branch deploys an app project
- **THEN** the correct root directory, environment, and host routing configuration are used

### Requirement: Nightly database backup must be encrypted and uploaded
The system SHALL run a nightly GitHub Actions backup against `DATABASE_DIRECT_URL`, encrypt the PostgreSQL dump with GPG, and upload it to the private Neon `backups` bucket.

#### Scenario: Successful nightly backup
- **WHEN** the scheduled backup runs
- **THEN** an encrypted dump is uploaded to Neon Object Storage with a traceable timestamp

#### Scenario: Backup failure
- **WHEN** dump, encryption, or upload fails
- **THEN** the workflow fails explicitly and reports the failure

### Requirement: Yearly archival must preserve and prune safely
The system SHALL export `activity_log` and `omr_responses` older than 12 months to gzipped NDJSON in the private Neon `backups` bucket under the maintenance role before pruning.

#### Scenario: Successful archival
- **WHEN** the yearly archive command runs
- **THEN** qualifying rows are exported to Neon Object Storage and only after successful export are pruned

#### Scenario: Export failure
- **WHEN** export or upload fails
- **THEN** the command does not prune rows

### Requirement: Operational setup must be reproducible
The system SHALL provide documented, scriptable setup for Vercel, Neon Object Storage, QStash, and required environment variables.

#### Scenario: New environment setup
- **WHEN** an operator follows the setup script/documentation
- **THEN** the required services and environment boundaries can be recreated
