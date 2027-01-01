Note: The logo file is located in the public/images folder.
# Spec Delta

## Purpose

Lets assigned teachers create and maintain Master Class links associated with courses and batches, with safe metadata and scoped visibility.

## ADDED Requirements

### Requirement: Teacher can create scoped Master Class links
The system SHALL allow an assigned teacher to create a Master Class link only for a course or batch the teacher is authorized to teach.

#### Scenario: Scoped link created
- **WHEN** a teacher creates a Master Class link for an assigned course and batch
- **THEN** the system stores the link, title, schedule metadata, and teacher ownership

#### Scenario: Out-of-scope link rejected
- **WHEN** a teacher creates a link for an unassigned course or batch
- **THEN** the system rejects the request

### Requirement: Master Class link metadata is validated
The system SHALL validate link URLs, titles, and schedule metadata before storing them.

#### Scenario: Valid link accepted
- **WHEN** a teacher submits a valid HTTPS URL and complete metadata
- **THEN** the system stores the Master Class link

#### Scenario: Invalid URL rejected
- **WHEN** a teacher submits a malformed or non-HTTPS URL
- **THEN** the system rejects the link

### Requirement: Master Class link visibility follows course scope
The system SHALL expose a Master Class link only to users enrolled in or assigned to the linked course/batch scope.

#### Scenario: Eligible student sees link
- **WHEN** an enrolled student opens the linked course or batch
- **THEN** the system displays the Master Class link

#### Scenario: Unenrolled student cannot see link
- **WHEN** a student outside the linked course/batch scope requests the link
- **THEN** the system omits the link
