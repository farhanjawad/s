# Spec Delta

## Purpose

Lets authorized guardians safely switch among their linked children and review academic progress, attendance, exam trends, fee context, and downloadable progress reports.

## ADDED Requirements

### Requirement: Guardian child switcher
The system SHALL require a guardian to choose one authorized linked child before displaying child-specific information.

#### Scenario: Guardian switches children
- **WHEN** an authenticated guardian selects a valid child link
- **THEN** the portal replaces child-specific progress, attendance, exam, fee, and document views with the selected child's data

#### Scenario: Guardian attempts an unauthorized child
- **WHEN** a child is not linked to the guardian or the link is inactive
- **THEN** the system rejects the selection and displays no child data

### Requirement: Monthly progress card
The system SHALL generate a Monthly Guardian Progress Card from authoritative attendance, exam scores, ranks, and fee balance for the selected child.

#### Scenario: Authorized progress card download
- **WHEN** an authorized guardian requests a progress card for an eligible month
- **THEN** the system generates or returns a Kalpurush PDF containing the selected child's authorized monthly metrics

#### Scenario: Guardian PDF request fails validation
- **WHEN** the month or child is outside the guardian's scope
- **THEN** the system refuses generation and creates no downloadable document for the unauthorized context

### Requirement: Guardian data consistency
The system SHALL preserve the guardian's selected-child scope across navigation and SHALL not mix one child's progress with another child's records.

#### Scenario: Navigation after switching
- **WHEN** a guardian navigates to another portal page after selecting a child
- **THEN** all child-specific reads continue to use the selected child until the guardian changes it or the session expires
