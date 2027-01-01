# Spec Delta

## Purpose

Lets assigned teachers reply to Q&A threads in their scoped course and batch contexts while preserving thread history and safe content rendering.

## ADDED Requirements

### Requirement: Teacher can view scoped Q&A threads
The system SHALL show a teacher only Q&A threads for courses and batches the teacher is assigned to.

#### Scenario: Scoped thread list
- **WHEN** a teacher opens Q&A
- **THEN** the system lists threads for assigned course/batch contexts only

#### Scenario: Out-of-scope thread rejected
- **WHEN** a teacher requests a thread outside assigned contexts
- **THEN** the system rejects the request

### Requirement: Teacher can reply to a Q&A thread
The system SHALL allow an assigned teacher to post a reply to a scoped thread and SHALL preserve the thread's message order and author attribution.

#### Scenario: Reply posted
- **WHEN** an assigned teacher posts a valid reply
- **THEN** the system appends the reply and records the teacher as author

#### Scenario: Unsafe reply rejected
- **WHEN** a reply contains executable HTML or unsafe markup
- **THEN** the system strips or rejects the unsafe content

### Requirement: Q&A replies remain course scoped
The system SHALL expose a reply only to users with access to the thread's course/batch scope.

#### Scenario: Eligible user sees reply
- **WHEN** a student or guardian with course/batch access opens the thread
- **THEN** the system displays the reply

#### Scenario: Outside user cannot see reply
- **WHEN** a user outside the thread scope requests the reply
- **THEN** the system omits the reply
