Note: The logo file is located in the public/images folder.
# Spec Delta

## Purpose

Lets assigned teachers author, publish, and manage class notes within the exact course, subject, chapter, topic, branch, and batch contexts they teach.

## ADDED Requirements

### Requirement: Teacher can author scoped class notes
The system SHALL allow an authenticated teacher to create a draft class note only for a teaching context assigned to that teacher.

#### Scenario: Draft created in assigned context
- **WHEN** a teacher creates a draft note for an assigned course, subject, chapter, topic, branch, and batch
- **THEN** the system stores the draft and records the teacher as its author

#### Scenario: Unassigned context rejected
- **WHEN** a teacher creates a note for a context not assigned to that teacher
- **THEN** the system rejects the request and does not create the note

### Requirement: Teacher can publish and unpublish class notes
The system SHALL allow an assigned teacher to publish a draft note and SHALL preserve a published note's prior content when a new draft is created.

#### Scenario: Draft published
- **WHEN** a teacher publishes a complete draft note
- **THEN** the system makes the note available to the scoped students and keeps its published content immutable

#### Scenario: New draft from published note
- **WHEN** a teacher starts a new draft from an existing published note
- **THEN** the system preserves the published version and stores edits only in the new draft

### Requirement: Class note media is safely scoped
The system SHALL accept note media uploads only through the teacher's authorized context and SHALL render note content without executable HTML.

#### Scenario: Authorized media upload
- **WHEN** an assigned teacher uploads media for a note
- **THEN** the system stores the media in the note's scoped context and returns a safe reference

#### Scenario: Unsafe note content
- **WHEN** note content contains executable HTML or unsafe markup
- **THEN** the system strips or rejects the unsafe content before rendering
