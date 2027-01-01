# Spec Delta

## Purpose

Provides authorized student and guardian access to Master Classes, Q&A, inquiries, and Question Error Reports while preventing PII or cross-scope disclosure.

## ADDED Requirements

### Requirement: Master Class access
The system SHALL display Master Class links only to students and guardians whose enrollment or linked-child enrollment matches the class scope.

#### Scenario: Eligible student opens a Master Class
- **WHEN** a student belongs to the course or batch associated with an active Master Class
- **THEN** the portal displays the title, schedule, and authorized video or event link

#### Scenario: Out-of-scope Master Class is requested
- **WHEN** a student or guardian does not match the class scope
- **THEN** the system denies access and reveals no class details

### Requirement: Student and guardian Q&A
The system SHALL permit authorized participants to view and post Q&A messages within course, batch, or teacher-defined scope.

#### Scenario: Authorized participant posts a message
- **WHEN** an eligible user submits safe message content in an allowed thread
- **THEN** the system records the message with the user's role and scoped context

#### Scenario: User lacks thread scope
- **WHEN** a user posts or reads outside the authorized course, batch, or class context
- **THEN** the system rejects the action and exposes no thread content

### Requirement: Scoped inquiry submission
The system SHALL allow students or guardians to submit inquiries without exposing guardian PII or unrelated student records.

#### Scenario: Guardian submits an inquiry
- **WHEN** a guardian submits an inquiry for a selected linked child
- **THEN** the inquiry retains the selected child context and suitable non-PII routing metadata

#### Scenario: Inquiry content is unsafe
- **WHEN** submitted inquiry content contains prohibited raw markup or targets an out-of-scope child
- **THEN** the system rejects or safely strips the content before persistence and does not route unauthorized details

### Requirement: Question Error Reports
The system SHALL let authorized students report an issue against a question snapshot and SHALL preserve the report's question, attempt, and response context.

#### Scenario: Student reports a live or completed question
- **WHEN** an eligible student submits a report with a required reason
- **THEN** the system records the report against the snapshotted question and response context for staff or teacher triage

#### Scenario: Report is duplicated or out of scope
- **WHEN** the report targets another student's attempt or an ineligible question
- **THEN** the system rejects the report and does not create an untrusted cross-student record
