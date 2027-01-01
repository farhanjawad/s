# Spec Delta

## Purpose

Provides a professional, responsive, accessible, and resilient PWA experience for student and guardian workflows across modern mobile and desktop browsers.

## ADDED Requirements

### Requirement: Responsive mobile-first layout
The portal SHALL present a readable and operable layout across supported phone, tablet, and desktop sizes, with exam controls optimized for limited viewport space.

#### Scenario: Portal opened on a mobile device
- **WHEN** a supported mobile viewport is used
- **THEN** primary actions, navigation, tables, cards, and exam controls remain usable without horizontal page scrolling

#### Scenario: Content becomes unavailable
- **WHEN** data is loading or a requested resource is empty or fails
- **THEN** the portal provides an explicit progress, empty, retry, or error state without ambiguous success

### Requirement: Accessible interaction
The portal SHALL provide keyboard-operable controls, visible focus, semantic structure, accessible names, and reduced-motion behavior for critical workflows.

#### Scenario: Keyboard-only exam navigation
- **WHEN** a student navigates an exam with a keyboard
- **THEN** questions, responses, review flags, submit controls, and status feedback are reachable and understandable

#### Scenario: Motion preference is reduced
- **WHEN** the browser requests reduced motion
- **THEN** non-essential transitions are removed or reduced without hiding state changes

### Requirement: PWA reliability
The portal SHALL expose installable PWA metadata and SHALL preserve the user from destructive loss where network connectivity becomes unavailable.

#### Scenario: Portal is installed
- **WHEN** browser PWA installation is available and the user chooses to install
- **THEN** the portal launches in its configured standalone experience and retains the same authentication and authorization rules

#### Scenario: Network is lost during exam use
- **WHEN** connectivity is lost while an exam session is active
- **THEN** the interface reports offline state and prevents claims of successful synchronization until server confirmation is received

### Requirement: Bangladesh locale presentation
The portal SHALL format dates, deadlines, ranks, percentages, and currency consistently for the Asia/Dhaka timezone and Bangladesh-facing locale.

#### Scenario: Exam and schedule values are shown
- **WHEN** a time or money value is presented
- **THEN** the display uses the configured Asia/Dhaka time zone, locale formatting, and an explicit label that avoids timezone ambiguity
