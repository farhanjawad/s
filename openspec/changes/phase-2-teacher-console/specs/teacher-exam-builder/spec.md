Note: The logo file is located in the public/images folder.
# Spec Delta

## Purpose

Lets assigned teachers build hybrid exams with sets A-D, selected-set locking, full question snapshots, and explicit MCQ/written flags.

## ADDED Requirements

### Requirement: Teacher can build a scoped hybrid exam
The system SHALL allow an assigned teacher to create a draft exam for an authorized course and branch and SHALL record whether the exam has MCQ, written, or both components.

#### Scenario: Hybrid exam created
- **WHEN** a teacher creates a draft exam with MCQ and written flags enabled
- **THEN** the system stores the exam in draft state with both component flags

#### Scenario: Out-of-scope exam rejected
- **WHEN** a teacher creates an exam for a course or branch not assigned to that teacher
- **THEN** the system rejects the request

### Requirement: Exam sets A-D are controlled
The system SHALL allow an exam to contain sets A-D and SHALL permit only one selected set at a time.

#### Scenario: Sets created
- **WHEN** a teacher creates sets A-D for a draft exam
- **THEN** the system stores four distinct sets for that exam

#### Scenario: Multiple selected sets rejected
- **WHEN** a teacher selects a second set while another set is already selected
- **THEN** the system rejects the selection and keeps the prior selected set

### Requirement: Selected set locks a full question snapshot
The system SHALL create a full immutable question snapshot when a set is selected and locked, and SHALL prevent changing source questions after lock.

#### Scenario: Set selected and locked
- **WHEN** a teacher selects a set and locks it
- **THEN** the system stores the complete question JSON snapshot and records the lock time

#### Scenario: Locked set cannot change
- **WHEN** a teacher attempts to edit a source question or set membership after lock
- **THEN** the system rejects the change and preserves the locked snapshot
