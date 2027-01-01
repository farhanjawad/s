Note: The logo file is located in the public/images folder.
# Spec Delta

## Purpose

Lets teachers triage student question-error reports, record resolutions or dismissals, and keep audit evidence without exposing student or guardian PII to teacher routes.

## ADDED Requirements

### Requirement: Teacher can review scoped question reports
The system SHALL show a teacher only question reports for questions and teaching contexts the teacher is authorized to access.

#### Scenario: Scoped report list
- **WHEN** a teacher opens Question Error Reports
- **THEN** the system lists reports for authorized questions and omits reports outside the teacher's scope

#### Scenario: Out-of-scope report rejected
- **WHEN** a teacher requests a report outside the teacher's authorized scope
- **THEN** the system rejects the request and returns no report details

### Requirement: Teacher can resolve or dismiss a report
The system SHALL allow an authorized teacher to resolve or dismiss an open report and SHALL record the resolver, resolution time, and outcome note.

#### Scenario: Report resolved
- **WHEN** a teacher resolves an open report with a resolution note
- **THEN** the system marks the report resolved and records the teacher and resolution time

#### Scenario: Report dismissed
- **WHEN** a teacher dismisses an open report with a dismissal reason
- **THEN** the system marks the report dismissed and records the teacher and dismissal time

### Requirement: Report triage does not expose reporter PII
The system SHALL omit student phone, guardian identity, guardian phone, and other guardian PII from report triage routes and payloads.

#### Scenario: Report payload is PII-free
- **WHEN** a teacher loads a report for triage
- **THEN** the payload contains report details and anonymized identifiers only, with no guardian PII
