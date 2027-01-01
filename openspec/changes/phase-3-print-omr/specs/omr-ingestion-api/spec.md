# Spec Delta

## Purpose

Defines API behavior for short-lived Neon Object Storage upload authorization and validated compact OMR JSON ingestion so desktop scans become durable, auditable records.

## ADDED Requirements

### Requirement: OMR upload authorization must be short-lived and constrained
The system SHALL issue a pre-signed PUT URL for an OMR WebP upload to the private Neon `assets` bucket only to an authenticated desktop client and SHALL constrain the URL to the expected object path, content type, and expiry.

#### Scenario: Valid upload authorization
- **WHEN** an authorized client requests upload authorization for a known scan
- **THEN** the API returns a short-lived URL constrained to the expected OMR object path and WebP content type

#### Scenario: Unauthorized or invalid upload request
- **WHEN** an unauthenticated client or a request for an invalid scan/object path asks for authorization
- **THEN** the API rejects the request without issuing a URL

### Requirement: OMR JSON ingestion must validate scan identity
The system SHALL accept compact OMR JSON only when it identifies a valid exam, paper, QR token, an optional detected roll number containing exactly 6 ASCII digits, and response records whose question IDs belong to the reserved paper's exam set.

#### Scenario: Valid compact ingest
- **WHEN** an authorized client sends valid compact JSON for a reserved paper
- **THEN** the API persists the scan and response records and reports the created scan identity

#### Scenario: Mismatched paper identity
- **WHEN** JSON identifies a QR token or paper that does not match the submitted exam/paper context
- **THEN** the API rejects the ingest and persists no scan or response rows

#### Scenario: Response question does not belong to reserved paper
- **WHEN** JSON includes a response question ID that is not part of the reserved paper's exam set
- **THEN** the API rejects the ingest and persists no scan or response rows

### Requirement: OMR ingest must preserve uncertain responses
The system SHALL persist clear, blank, multiple, and unclear bubble classifications without converting uncertainty into a definitive answer.

#### Scenario: Unclear bubble ingest
- **WHEN** the compact JSON marks a bubble as unclear
- **THEN** the API stores the unclear classification and queues the scan for review

#### Scenario: Multiple marked bubbles
- **WHEN** the compact JSON records multiple marked labels for one question
- **THEN** the API stores the multiple classification and does not silently choose one answer

### Requirement: Scan evidence must remain traceable
The system SHALL associate an ingested scan with its Neon object key, local archive reference, scan timestamp, uploader, and review state.

#### Scenario: Evidence association
- **WHEN** a valid scan is ingested
- **THEN** the stored scan record links the Neon Object Storage evidence, local archive reference, timestamp, uploader, and initial review state

#### Scenario: Missing evidence reference
- **WHEN** a client attempts ingest without the required Neon object or local archive reference
- **THEN** the API rejects the ingest

### Requirement: Cloud OMR evidence must require manual deletion
The system SHALL retain Neon Object Storage OMR WebP copies until an authorized operator explicitly deletes them and SHALL retain the permanent branch-PC archive and database scan metadata after deletion.

#### Scenario: No automatic expiration
- **WHEN** an OMR object remains stored without a manual deletion request
- **THEN** it remains in Neon Object Storage until an authorized manual deletion

#### Scenario: Manual deletion
- **WHEN** an authorized operator deletes an OMR object
- **THEN** the cloud object is removed while local archive and database scan metadata remain
