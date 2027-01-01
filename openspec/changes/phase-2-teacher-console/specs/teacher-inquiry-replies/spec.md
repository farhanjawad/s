# Spec Delta

## Purpose

Lets teachers reply to anonymized PII-free teacher inquiries without exposing guardian identity or other guardian PII.

## ADDED Requirements

### Requirement: Teacher sees only PII-free inquiries
The system SHALL expose teacher inquiries through the PII-free view and SHALL omit guardian phone, guardian identity, student phone, and other guardian PII.

#### Scenario: PII-free inquiry list
- **WHEN** a teacher opens teacher inquiries
- **THEN** the system displays anonymized inquiry metadata and messages only

#### Scenario: Direct PII source inaccessible
- **WHEN** a teacher route or payload attempts to read guardian PII from the inquiry source
- **THEN** the system denies the read and returns no guardian PII

### Requirement: Teacher can reply to an anonymized inquiry
The system SHALL allow an authorized teacher to append a reply to a PII-free inquiry and SHALL preserve the inquiry's anonymized attribution.

#### Scenario: Reply appended
- **WHEN** an authorized teacher posts a valid reply
- **THEN** the system appends the reply and records the teacher author without adding guardian identity

#### Scenario: Unsafe reply rejected
- **WHEN** a reply contains executable HTML or unsafe markup
- **THEN** the system strips or rejects the unsafe content

### Requirement: Inquiry reply visibility remains scoped
The system SHALL expose inquiry replies only through the teacher inquiry scope and the corresponding authorized inquiry audience.

#### Scenario: Authorized teacher sees reply
- **WHEN** an authorized teacher opens the inquiry
- **THEN** the system displays the reply

#### Scenario: Unrelated teacher cannot see reply
- **WHEN** a teacher outside the inquiry scope requests the reply
- **THEN** the system rejects the request
