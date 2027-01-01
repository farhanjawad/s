Note: The logo file is located in the public/images folder.
# Spec Delta

## Purpose

Provides schedule generation, conflict prevention, class confirmation, and the operational class records used by Phase 1 staff workflows.

## ADDED Requirements

### Requirement: Schedule generation
The system SHALL generate proposed classes from batch weekday patterns, default times, date ranges, and branch/subject context.

#### Scenario: Generate a valid schedule
- **WHEN** a coordinator generates a schedule for a batch with valid date and weekday settings
- **THEN** the system creates proposed classes without overlapping another class for the same batch or teacher

#### Scenario: Reject a conflicting schedule
- **WHEN** generated classes overlap an existing non-cancelled class for the same batch or teacher
- **THEN** the system rejects the conflicting proposal and reports the conflicting class

### Requirement: Class confirmation
The system SHALL allow authorized coordinators to confirm scheduled classes and snapshot the applicable teacher rate.

#### Scenario: Confirm a class
- **WHEN** a coordinator confirms a scheduled class
- **THEN** the system records confirmer, confirmation timestamp, and the rate snapshot

### Requirement: Class status updates
The system SHALL allow authorized staff to mark classes taught, cancelled, or confirmed while preserving audit history.

#### Scenario: Cancel a scheduled class
- **WHEN** an authorized coordinator cancels a future scheduled class
- **THEN** the system marks it cancelled, retains its historical record, and prevents it from conflicting with future schedules
