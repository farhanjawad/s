# Spec Delta

## Purpose

Defines local desktop OMR behavior for offline signed-QR verification, fixed-width student identifiers, bubbled roll-number and answer reading, uncertainty classification, permanent branch-PC evidence, and durable cloud-sync queuing.

The Windows desktop build is the required target for this phase. Linux is optional, and macOS support is deferred to a later phase.

## ADDED Requirements

### Requirement: Student identifiers have fixed numeric lengths
The system SHALL store registration numbers as exactly 10 ASCII digits and roll numbers as exactly 6 ASCII digits. Database constraints, shared contracts, staff admission validation, and portal login validation SHALL enforce the same lengths while preserving identifiers as strings, including leading zeroes.

#### Scenario: Valid fixed-width identifiers
- **WHEN** a student has a 10-digit registration number and a 6-digit roll number
- **THEN** the database and application accept both values without removing leading zeroes

#### Scenario: Invalid identifier length or characters
- **WHEN** a registration number is not exactly 10 digits or a roll number is not exactly 6 digits
- **THEN** the database and application reject the values

### Requirement: Local scanning must verify signed paper QR codes offline
The system SHALL verify the server-signed QR payload locally with a trusted public key and validate its exam/batch identity before reading responses. The payload SHALL identify the signing key, and the desktop client SHALL NOT contain a shared QR-signing secret.

#### Scenario: Valid signed QR while offline
- **WHEN** a scanned QR token has a valid signature under a locally available trusted key and matches the expected exam and batch
- **THEN** the local scanner proceeds with roll-number and bubble reading

#### Scenario: Invalid or mismatched QR
- **WHEN** a QR token has an invalid signature, an unavailable/untrusted key, or belongs to a different exam/batch
- **THEN** the scanner rejects the sheet and does not upload or ingest responses

### Requirement: Local scanning must read roll number and answer bubbles
The system SHALL read the six-digit bubbled roll number and answer bubbles from a 200-dpi sheet and SHALL record a confidence classification for each detected value.

#### Scenario: Clear sheet reading
- **WHEN** roll-number and answer bubbles are clear
- **THEN** the scanner records the detected roll number and marked labels with clear confidence

#### Scenario: Uncertain reading
- **WHEN** a roll-number or answer bubble is unclear
- **THEN** the scanner records the uncertainty rather than forcing a definitive value

### Requirement: Scanned answers must use the reserved question mapping
The system SHALL map each scanner field `qN` to the Nth ID in the paper's persisted `orderedExamSetQuestionIds` manifest and retain that mapping in the durable outbox payload.

#### Scenario: Scan a reserved paper
- **WHEN** the scanner processes a paper with a saved reservation manifest
- **THEN** each answer response references the exam-set question ID for its printed position

### Requirement: Local evidence must be archived permanently
The system SHALL compress the scanned grayscale sheet to WebP and retain it permanently on the branch PC before cloud upload.

#### Scenario: Successful local archive
- **WHEN** a sheet scan completes
- **THEN** the scanner writes a compressed grayscale WebP to the permanent branch-PC archive and records its local reference

#### Scenario: Local archive failure
- **WHEN** the branch-PC archive cannot be written
- **THEN** the scanner does not upload or ingest the scan

### Requirement: Cloud evidence upload must follow local archive
The system SHALL upload a copy of the archived WebP to the private Neon `assets` bucket using an API-issued pre-signed URL and SHALL ingest compact JSON only after the local archive and upload are available. If connectivity is unavailable, the scan SHALL remain durably queued locally until sync can be retried.

#### Scenario: Successful evidence upload
- **WHEN** a local archive exists and the API issues a valid pre-signed URL
- **THEN** the scanner uploads the WebP copy to Neon Object Storage and then sends compact JSON ingest

#### Scenario: Offline scan queued for later sync
- **WHEN** a sheet has been validated and archived but network connectivity is unavailable
- **THEN** the scanner persists the scan payload in a durable local outbox, displays it as pending sync, and does not claim cloud evidence or successful ingest

#### Scenario: Sync retry after connectivity returns
- **WHEN** connectivity returns for a pending scan
- **THEN** the scanner uploads the archived WebP and ingests the compact payload using the same scan identity, marks the item synced only after both acknowledgements, and does not create duplicate evidence or scan rows on retry

#### Scenario: Upload or ingest failure
- **WHEN** the Neon Object Storage upload or API ingest fails
- **THEN** the scanner retains the archive and outbox record, displays the item as pending sync, and does not claim successful ingest
