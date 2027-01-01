Note: The logo file is located in the public/images folder.

# Spec Delta

## Purpose

Supports browser QR attendance and lecture-sheet/book handout issuance with duplicate prevention and auditable records.

## ADDED Requirements

### Requirement: QR attendance
The system SHALL allow staff to scan a student ID QR code and record attendance for a class with scan method and actor.

#### Scenario: Record QR attendance
- **WHEN** staff scans a valid student ID for a scheduled class
- **THEN** the system creates one attendance record with scan method, actor, and timestamp

#### Scenario: Duplicate attendance scan
- **WHEN** staff scans the same student ID for the same class again
- **THEN** the system reports the existing attendance and does not create a duplicate

### Requirement: Handout issuance
The system SHALL allow staff to scan a student ID QR code and issue a lecture sheet or book while preventing duplicate claims.

#### Scenario: Issue a handout
- **WHEN** staff scans a valid student ID and selects an available material
- **THEN** the system records material, student, branch, issuer, and issue timestamp

#### Scenario: Duplicate handout claim
- **WHEN** staff attempts to issue the same material to the same student again
- **THEN** the system rejects the duplicate and shows the original issuance record
