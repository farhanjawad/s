# Spec Delta

## Purpose

Runs online exams as server-authoritative timed sessions while protecting answer keys, preserving responses, preventing competing sessions, and submitting deterministically at the deadline.

## ADDED Requirements

### Requirement: Server-authoritative exam lifecycle
The system SHALL decide exam availability, start time, deadline, remaining time, and submission eligibility from server state rather than browser clock values.

#### Scenario: Student enters before the window
- **WHEN** a student opens an exam before its server-authorized start
- **THEN** the system prevents the attempt and reports the server-defined availability time

#### Scenario: Exam deadline is reached
- **WHEN** the server deadline is reached
- **THEN** the system closes answer mutations and auto-submits accepted durable responses once

### Requirement: Live answer-key safety
The system SHALL exclude correct options, answer keys, explanations, hidden marks, and unreleased ranking data from live exam responses.

#### Scenario: Live question payload is requested
- **WHEN** a student loads or resubmits a live exam question
- **THEN** the payload contains only the snapshotted question, permitted options, and attempt state needed to answer

#### Scenario: Attempt response is intercepted
- **WHEN** a client payload claims correctness or supplies a server-only answer-key field
- **THEN** the system ignores the prohibited field and evaluates only recorded student selections

### Requirement: Batched Redis autosave
The system SHALL batch answer changes into Redis-backed durable autosave operations and SHALL confirm each successfully persisted batch to the active session.

#### Scenario: Student answers several questions
- **WHEN** answer changes occur within a configured batch interval
- **THEN** the system persists the batch atomically, updates the session acknowledgment, and reports pending versus confirmed state

#### Scenario: Submission starts before autosave completes
- **WHEN** a student submits while an answer batch is pending
- **THEN** the system flushes and confirms the batch before final submission is accepted

### Requirement: Exam review palette
The system SHALL provide a question palette that distinguishes unanswered, answered, and flag-for-review states and SHALL allow navigation without changing server-authoritative answer values.

#### Scenario: Student flags a question
- **WHEN** an active student flags a question for review
- **THEN** the flag is persisted in that attempt and shown in the palette without altering the selected answer

### Requirement: Reconnection and window-end recovery
The system SHALL restore an active attempt from durable server state after disconnection and SHALL reconcile any submitted batch with the attempt deadline.

#### Scenario: Student reconnects
- **WHEN** connectivity resumes for a still-eligible attempt
- **THEN** the system restores server-confirmed selections and resumes autosave for the owned session

#### Scenario: Scheduled auto-submit fires
- **WHEN** the QStash or equivalent scheduled event reaches the server for a deadline
- **THEN** the system submits the attempt exactly once and records the same server event as the final submission authority

### Requirement: Snapshot and ranking integrity
The system SHALL freeze the selected exam question snapshot for the attempt and SHALL publish window-end ranking only after the server-authorized window closes.

#### Scenario: Source question changes during the attempt
- **WHEN** a source question is edited after an attempt starts
- **THEN** the student's exam continues to use the attempt's snapshotted question content

#### Scenario: Ranking is requested early
- **WHEN** a student requests ranking before window close or authorization
- **THEN** the system denies ranking data instead of exposing unreleased results
