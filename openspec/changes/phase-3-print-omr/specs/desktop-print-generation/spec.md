# Spec Delta

## Purpose

Defines observable behavior for the Windows-first print engine in `apps/desktop`, including deterministic shuffle parity, Bangla-capable question/OMR PDF output, and API-gated generation. Linux is optional; macOS is deferred to a later phase.

## ADDED Requirements

### Requirement: Print generation must start only after API reservation
The system SHALL generate question and OMR PDFs locally only after the API has persisted a batch reservation and returned paper identities.

#### Scenario: Reserved batch generation
- **WHEN** the desktop app receives a successful batch reservation
- **THEN** it may compile the reserved papers using the returned serial, shuffle seed, and QR token

#### Scenario: Unreserved generation attempt
- **WHEN** the desktop app attempts to generate papers without a successful API reservation
- **THEN** it refuses to generate those papers

### Requirement: Question and OMR PDFs must render Bangla correctly
The system SHALL compile question papers and OMR sheets on Windows with Typst, Kalpurush, and LaTeX support so Bangla conjuncts and vowel signs render without browser/PDF-library reordering. Linux support is optional for this phase, and macOS support is deferred.

#### Scenario: Bangla question render
- **WHEN** a question contains Bangla conjuncts and vowel signs
- **THEN** the generated question PDF preserves the intended shaping and ordering

#### Scenario: OMR sheet render
- **WHEN** an OMR sheet is generated
- **THEN** the sheet contains the expected paper serial, QR token, a 10-digit registration bubble grid, a 6-digit roll-number bubble grid, and answer bubbles

#### Scenario: Windows is the required desktop target
- **WHEN** the Phase 3 desktop release is validated
- **THEN** the Windows build and Bangla rendering smoke test pass; Linux may be additionally validated, and macOS is not a release requirement for this phase

### Requirement: Mulberry32 shuffle output must match the shared contract
The system SHALL apply the shared Mulberry32 algorithm and golden vectors so a given shuffle seed produces the same question ordering in `apps/desktop` and `packages/domain`.

#### Scenario: Shared golden vector
- **WHEN** `apps/desktop` and `packages/domain` process the same seed and vector
- **THEN** both produce identical ordered output

#### Scenario: Reserved paper shuffle
- **WHEN** `apps/desktop` generates a reserved paper using its returned shuffle seed
- **THEN** the question order matches the shared Mulberry32 contract for that seed

### Requirement: Printed question order must retain authoritative question IDs
The system SHALL use each paper's `orderedExamSetQuestionIds` reservation manifest to retrieve question bodies from a local JSON bank keyed by question ID, render in that order, and retain the mapping for the corresponding scan.

#### Scenario: Reserved paper question mapping
- **WHEN** the desktop generates a reserved paper
- **THEN** printed question position N corresponds to `orderedExamSetQuestionIds[N]`

#### Scenario: Missing question body
- **WHEN** the local question bank does not contain a body for a reserved question ID
- **THEN** the desktop refuses to generate that paper

### Requirement: Generated paper identity must match the reserved identity
The system SHALL place each reserved serial number and QR token on the exact paper generated from that reservation.

#### Scenario: Identity-to-paper match
- **WHEN** a reserved paper is compiled
- **THEN** the PDF's printed serial and QR identity match the API reservation for that paper

#### Scenario: Identity mismatch
- **WHEN** a generated PDF's serial or QR identity does not match the reservation
- **THEN** the desktop app rejects the generated artifact and does not mark it printed
