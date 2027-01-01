Note: The logo file is located in the public/images folder.
# Spec Delta

## Purpose

Lets assigned teachers create and review a versioned KaTeX/`mhchem` question bank that can be approved for reuse in exams and archived without losing history.

## ADDED Requirements

### Requirement: Teacher can create versioned questions
The system SHALL allow an assigned teacher to create a question in draft state with sanitized KaTeX/`mhchem` content, options, media references, subject, chapter, and topic metadata.

#### Scenario: Draft question created
- **WHEN** a teacher submits a complete draft question in an assigned teaching context
- **THEN** the system stores the question in draft state and records its author and version

#### Scenario: Unsafe question content rejected
- **WHEN** question content contains executable HTML or unsupported unsafe markup
- **THEN** the system rejects the content and does not create the question

### Requirement: Question review state transitions are controlled
The system SHALL allow a question to move from draft to in_review, from in_review to approved, and from approved to archived, and SHALL prevent skipping a required review state.

#### Scenario: Valid review transition
- **WHEN** a reviewer submits a draft question for review and an authorized reviewer approves it
- **THEN** the system records each transition and leaves the question in approved state

#### Scenario: Invalid transition rejected
- **WHEN** a user attempts to move a draft question directly to approved or archived
- **THEN** the system rejects the transition

### Requirement: Approved questions remain reusable and immutable
The system SHALL preserve an approved question's content for historical reuse and SHALL require a new version for edits.

#### Scenario: Approved question reused
- **WHEN** an exam builder selects an approved question
- **THEN** the system uses the approved question version without modifying it

#### Scenario: Edit creates a new version
- **WHEN** a teacher edits an approved question
- **THEN** the system creates a new draft version and leaves the approved version unchanged
