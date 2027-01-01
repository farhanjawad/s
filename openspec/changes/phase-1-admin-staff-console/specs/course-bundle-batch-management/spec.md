Note: The logo file is located in the public/images folder.
# Spec Delta

## Purpose

Defines the academic catalog and cohort controls needed to organize courses, bundles, subjects, batches, and student assignments.

## ADDED Requirements

### Requirement: Course and bundle management
The system SHALL allow authorized admins to create and maintain courses, subject courses, and discounted bundles for an academic session.

#### Scenario: Create a bundle
- **WHEN** an admin creates a bundle containing two or more subjects
- **THEN** the system stores the bundle as one course with its constituent subjects and base fee

### Requirement: Batch management
The system SHALL allow authorized coordinators to create batches with branch, subject, academic session, name, weekday pattern, default time, and date range.

#### Scenario: Create a duplicate batch
- **WHEN** a coordinator submits a batch name already used for the same branch, subject, and academic session
- **THEN** the system rejects the duplicate and preserves the existing batch

### Requirement: Batch assignment
The system SHALL assign students to active subject batches through enrollment batches and prevent duplicate active assignments for the same enrollment and subject.

#### Scenario: Assign one subject to a batch
- **WHEN** staff assigns an active enrollment to a batch for a subject not already active
- **THEN** the system creates the assignment and makes the student visible to the batch branch

#### Scenario: Assign a duplicate active subject
- **WHEN** staff assigns the same enrollment and subject to another active batch
- **THEN** the system rejects the assignment and keeps the existing active assignment

### Requirement: Coordinator branch scope
The system SHALL limit coordinators to batches, schedules, and classes in their assigned branches while Admin and Director roles retain global access.

#### Scenario: Coordinator opens an assigned branch
- **WHEN** a coordinator reads or mutates a batch, schedule, or class in an assigned branch
- **THEN** the system allows the operation

#### Scenario: Coordinator requests an unassigned branch
- **WHEN** a coordinator reads or mutates a batch, schedule, or class in a branch not assigned to them
- **THEN** the system denies the operation without exposing branch data
