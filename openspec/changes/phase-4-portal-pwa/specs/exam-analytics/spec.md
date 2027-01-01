# Spec Delta

## Purpose

Turns authoritative exam attempts into weak-topic, mistake, negative-marking, ranking, and next-day practice guidance for students and guardians.

## ADDED Requirements

### Requirement: Weak-topic radar
The system SHALL calculate weak-topic signals only from released, authoritative attempt responses that contain sufficient evidence.

#### Scenario: Topic has enough scored evidence
- **WHEN** a student's released attempts contain enough responses for a topic
- **THEN** the portal ranks the topic by the configured weakness metric and links it to eligible practice

#### Scenario: Evidence is insufficient
- **WHEN** there are not enough released responses for a topic
- **THEN** the portal omits the topic or marks the evidence as insufficient rather than inventing a rank

### Requirement: My Mistakes
The system SHALL show a student's released incorrect or unresolved attempt responses in a mistake history without exposing information from other students.

#### Scenario: Student reviews a mistake
- **WHEN** an authorized student opens an eligible mistake
- **THEN** the system shows the snapshotted question context, the student's response, and any released explanation

#### Scenario: Unreleased mistake is requested
- **WHEN** a result or answer explanation is not released
- **THEN** the portal hides the answer and explanation and presents the wait condition

### Requirement: Negative-marking impact
The system SHALL calculate and show negative-marking impact from the exam configuration and the student's authoritative response state only after that preview is permitted.

#### Scenario: Preview is permitted
- **WHEN** a student reviews an answer or pending attempt within a mode that allows impact preview
- **THEN** the system shows the configured earned, missed, and negative-mark estimate without asserting a finalized grade

#### Scenario: Preview is prohibited
- **WHEN** an exam disallows impact preview or has not released attempt configuration
- **THEN** the portal does not expose a speculative score or negative-mark estimate

### Requirement: Window-end ranking
The system SHALL compute and expose branch/course/batch ranking only after the server-authorized exam window closes and result publication is permitted.

#### Scenario: Ranking is released
- **WHEN** the window closes and the ranking is authorized
- **THEN** eligible students see the configured public rank scope and a consistent Asia/Dhaka rank timestamp

#### Scenario: Ranking is not released
- **WHEN** the exam window is open or ranking publication is disabled
- **THEN** the system does not display ranking results
