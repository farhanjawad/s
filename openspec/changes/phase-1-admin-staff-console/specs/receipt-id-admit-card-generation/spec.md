Note: The logo file is located in the public/images folder.

# Spec Delta

## Purpose

Provides Bangla-capable receipts, student ID cards, and admit cards generated from authoritative Phase 1 records.

## ADDED Requirements

### Requirement: Kalpurush receipt generation
The system SHALL generate a Kalpurush receipt from the authoritative payment, enrollment, student, and branch records.

#### Scenario: Generate a payment receipt
- **WHEN** authorized staff requests a receipt for a posted payment
- **THEN** the system renders a Bangla-capable PDF containing receipt number, student, enrollment, amount, method, date, and branch

### Requirement: Student ID card generation
The system SHALL generate a student ID card containing the student's official roll number, registration number, name, branch, and QR identifier.

#### Scenario: Generate an ID card
- **WHEN** authorized staff requests an ID card for an active student
- **THEN** the system renders a printable card from the student's current authoritative records

### Requirement: Admit card generation
The system SHALL generate an admit card for an eligible exam or scheduled activity using authoritative student and branch data.

#### Scenario: Generate an admit card
- **WHEN** authorized staff requests an admit card for an eligible student
- **THEN** the system renders a printable card with student identity, roll number, branch, exam/activity, date, and venue
