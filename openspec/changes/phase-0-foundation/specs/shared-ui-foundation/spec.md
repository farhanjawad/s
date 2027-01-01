# Spec Delta

## Purpose

Defines shared UI primitives and content-rendering assets that later console and portal phases can use consistently across hosts.

## ADDED Requirements

### Requirement: Shared UI primitives must be reusable
The system SHALL provide shared shadcn/Tailwind primitives for later app surfaces without leaking host-specific routing or authentication behavior.

#### Scenario: Console and portal reuse
- **WHEN** a console or portal app uses a shared primitive
- **THEN** the primitive renders consistently without importing host-specific code

### Requirement: Bangla font assets must be available
The system SHALL provide Kalpurush WOFF2 assets with immutable CDN/static caching behavior.

#### Scenario: Bangla UI text
- **WHEN** a later app renders Bangla text
- **THEN** the shared font asset is available and displays intended shaping

### Requirement: KaTeX and mhchem rendering must be sanitized
The system SHALL render KaTeX/mhchem content with `trust: false` and sanitized Markdown, and SHALL reject raw HTML.

#### Scenario: Unsafe Markdown
- **WHEN** content contains raw HTML or untrusted KaTeX constructs
- **THEN** the renderer strips/rejects the unsafe content

### Requirement: Code rendering must use shared Prism behavior
The system SHALL provide shared Prism code rendering for later content surfaces.

#### Scenario: Code block render
- **WHEN** a later app renders a code block
- **THEN** the shared Prism behavior applies syntax highlighting consistently
