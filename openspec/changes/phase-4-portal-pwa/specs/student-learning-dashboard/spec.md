# Spec Delta

## Purpose

Lets authorized students access their academic schedule and published learning materials and use weak-topic and mistake data for focused practice.

## ADDED Requirements

### Requirement: Student academic overview
The system SHALL show a student schedules, notices, published class notes, active batches, and upcoming learning actions within the student's enrolled scope.

#### Scenario: Student views today's learning overview
- **WHEN** an authenticated student opens the learning dashboard
- **THEN** the system displays only schedule, notice, and note records authorized for that student's active branch and teaching relationships

#### Scenario: No current learning records exist
- **WHEN** an authorized student has no schedule or published content
- **THEN** the system displays a truthful empty state and does not expose records from other students or branches

### Requirement: Weak-topic and mistake visibility
The system SHALL derive weak-topic and mistake views from the student's completed exam and practice results and SHALL identify the corresponding subject and topic where available.

#### Scenario: Weak topics are calculated
- **WHEN** sufficient scored attempts exist for a student
- **THEN** the system displays ranked weak areas from authoritative responses and omits topics with insufficient evidence

#### Scenario: Mistake detail is opened
- **WHEN** a student opens a recorded mistake
- **THEN** the system shows the snapshotted question context, the student's recorded response, and a safe post-result explanation if released

### Requirement: Next-day practice
The system SHALL offer practice generated from the student's recent weak topics or mistakes only after the underlying result or practice window permits it.

#### Scenario: Eligible practice item is available
- **WHEN** a completed attempt makes a next-day practice item eligible
- **THEN** the student can open a scoped practice set based on the allowed topic and result state

#### Scenario: Practice is not yet eligible
- **WHEN** a result or window restriction is not satisfied
- **THEN** the system hides or disables the practice action and explains the availability condition
