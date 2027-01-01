# Spec Delta

## Purpose

Defines the authorized staff workflow for reviewing uncertain OMR scans, matching students, accepting or rejecting evidence, and retaining audit outcomes.

## ADDED Requirements

### Requirement: Staff review queue must show actionable OMR scans
The system SHALL show authorized staff queued scans that require review, including uncertainty, detected roll number, paper identity, scan timestamp, and evidence links.

#### Scenario: Queued uncertain scan
- **WHEN** an authorized staff user opens the OMR review queue
- **THEN** the queue lists the scan with its uncertainty, detected identity, paper, timestamp, and evidence references

#### Scenario: Unauthorized queue access
- **WHEN** a user without staff OMR review permission opens the queue
- **THEN** the system denies access

### Requirement: Staff must match uncertain student identity
The system SHALL allow authorized staff to match a detected roll number or scan to the authoritative student record and SHALL prevent acceptance when the identity remains ambiguous.

#### Scenario: Unique student match
- **WHEN** staff selects a unique authoritative student for a detected roll number
- **THEN** the scan records the selected student identity for review

#### Scenario: Ambiguous student match
- **WHEN** the detected roll number has no unique authoritative student
- **THEN** the system keeps the scan unresolved and prevents acceptance

### Requirement: Staff acceptance must be authoritative
The system SHALL accept a reviewed scan only when the paper, student identity, and response classifications are consistent and SHALL persist the reviewer and review timestamp.

#### Scenario: Accepted reviewed scan
- **WHEN** authorized staff accepts a consistent scan
- **THEN** the scan becomes accepted, the student/paper association is authoritative, and reviewer/timestamp are recorded

#### Scenario: Accepted inconsistent scan
- **WHEN** staff attempts to accept a scan with mismatched paper or ambiguous student identity
- **THEN** the system rejects the acceptance and leaves the scan unresolved

### Requirement: Staff rejection must retain evidence
The system SHALL allow authorized staff to reject a scan with a reason and SHALL retain the scan, evidence, responses, and rejection audit data.

#### Scenario: Rejected scan
- **WHEN** authorized staff rejects a scan with a reason
- **THEN** the scan becomes rejected and its evidence, responses, reason, reviewer, and timestamp remain available
