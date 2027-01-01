# Spec Delta

## Purpose

Defines the API contract that lets an authenticated desktop print client reserve exam paper batches, receive deterministic paper identities, and recover from jams without bypassing database authority.

## ADDED Requirements

### Requirement: Desktop print clients must authenticate and declare a supported version
The system SHALL require a scoped bearer token and an `X-Desktop-Version` header for print operations. Unsupported or missing versions SHALL be rejected before any paper state changes.

#### Scenario: Supported desktop client
- **WHEN** an authenticated desktop client sends a supported `X-Desktop-Version`
- **THEN** the print operation may proceed

#### Scenario: Missing or unsupported desktop version
- **WHEN** a print request lacks `X-Desktop-Version` or declares an unsupported version
- **THEN** the system rejects the request without reserving or changing paper rows

### Requirement: Print batch reservation must be atomic
The system SHALL atomically reserve a requested number of papers for a valid exam and exam set, persist each paper identity, and return the serial number, shuffle seed, and signed QR token for every paper.

#### Scenario: Successful batch reservation
- **WHEN** an authorized client reserves N papers for a valid exam and selected exam set
- **THEN** the system creates N persisted `printed_papers` rows and returns N complete paper identities

#### Scenario: Invalid reservation
- **WHEN** the exam, exam set, or requested paper count is invalid
- **THEN** the system rejects the request and creates no paper rows

### Requirement: Reservation returns each paper's question order
The system SHALL return `orderedExamSetQuestionIds` for every reserved paper, computed from the selected exam set with that paper's shuffle seed and the shared Mulberry32 contract.

#### Scenario: Reserved paper question mapping
- **WHEN** an authorized desktop client receives a successful reservation
- **THEN** each paper includes its ordered question IDs, and that order matches the reserved paper's question shuffle

### Requirement: Paper QR identity must bind to its batch
The system SHALL issue a unique QR token for each reserved paper, sign it with a server-held private key, identify the signing key in the token, and bind it to the exam, exam set, and paper batch identity. The token SHALL be verifiable offline by the desktop app using a trusted public key; the desktop app SHALL NOT contain a shared signing secret.

#### Scenario: Valid QR scan
- **WHEN** a downstream scanner presents a QR token with a valid signature for the expected exam and batch
- **THEN** the system accepts the token as belonging to that paper identity

#### Scenario: Mismatched QR scan
- **WHEN** a QR token is presented for a different exam or batch
- **THEN** the system rejects the token as mismatched

#### Scenario: Offline desktop verification
- **WHEN** the desktop app scans a QR token while offline and has the corresponding trusted public key
- **THEN** it verifies the signature and exam/batch identity without a shared signing secret

### Requirement: Void and reprint must preserve audit history
The system SHALL mark a jammed or invalid paper voided, require a reason, and create a replacement paper linked to the voided paper without reusing the old serial or QR token.

#### Scenario: Jammed paper recovery
- **WHEN** an authorized client voids a paper for a recorded jam reason and requests a reprint
- **THEN** the old paper is voided, the replacement receives a new serial/QR identity, and the replacement records the voided paper as its source

#### Scenario: Void without reason
- **WHEN** a client attempts to void a paper without a reason
- **THEN** the system rejects the void operation and leaves the paper unchanged
