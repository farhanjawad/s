Note: The logo file is located in the public/images folder.

# Spec Delta

## Purpose

Provides branch, course, and batch notice publishing with audience scoping and publication lifecycle controls.

## ADDED Requirements

### Requirement: Notice publishing
The system SHALL allow authorized staff to publish notices scoped to a branch, course, batch, or all applicable audiences.

#### Scenario: Publish a branch notice
- **WHEN** an authorized staff member publishes a notice for a branch
- **THEN** the system stores the notice with publisher, publication timestamp, audience scope, and content

### Requirement: Notice lifecycle
The system SHALL allow authorized staff to pin, unpin, expire, and remove notices while preserving audit history.

#### Scenario: Expire a notice
- **WHEN** an authorized staff member sets an expiration timestamp
- **THEN** the system stops displaying the notice after that timestamp and retains the historical record

### Requirement: Notice audience enforcement
The system SHALL display a notice only to users whose branch, course, or batch scope matches the notice audience.

#### Scenario: View a scoped notice
- **WHEN** a user opens a console or portal audience that matches the notice scope
- **THEN** the system displays the notice

#### Scenario: View an unmatched notice
- **WHEN** a user opens an audience that does not match the notice scope
- **THEN** the system does not display the notice

### Requirement: Notice management scope
The system SHALL give Admin and Director roles global notice access and SHALL limit coordinators to audiences in their assigned branches. Global notices SHALL be publishable only by Admin or Director.

#### Scenario: Coordinator publishes a notice
- **WHEN** a coordinator publishes a branch or batch notice within an assigned branch
- **THEN** the system allows the publication

#### Scenario: Coordinator targets an unassigned audience
- **WHEN** a coordinator attempts to publish or manage a notice outside their assigned branches
- **THEN** the system denies the operation
