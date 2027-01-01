# Spec Delta

## Purpose

Defines zero-Chromium Bangla PDF generation with Typst and Kalpurush so later phases receive reliable receipts, cards, question papers, and reports.

## ADDED Requirements

### Requirement: Bangla PDF generation must use native shaping
The system SHALL generate PDFs with Typst and HarfBuzz/OpenType shaping so Bangla conjuncts and vowel signs retain intended ordering.

#### Scenario: Bangla conjunct render
- **WHEN** a PDF contains Bangla conjuncts and vowel signs
- **THEN** the rendered PDF preserves shaping and ordering

### Requirement: Kalpurush font must be bundled
The system SHALL bundle the Kalpurush TTF/font assets required by Typst PDF templates.

#### Scenario: Preview deployment render
- **WHEN** a Vercel preview function renders a Bangla PDF
- **THEN** the font is available and the PDF renders without a browser or Chromium dependency

### Requirement: PDF generation must be Vercel-compatible
The system SHALL package the Linux Typst binary and fonts within the Vercel function/deployment limits and SHALL expose a testable render entry point.

#### Scenario: Vercel preview generation
- **WHEN** the preview deployment invokes the Bangla PDF render entry point
- **THEN** a valid PDF is returned

### Requirement: Browser print remains a separate instant-print path
The system SHALL preserve browser `@media print` behavior for counter staff without requiring Chromium PDF generation.

#### Scenario: Counter staff browser print
- **WHEN** counter staff prints a supported receipt or card through browser print
- **THEN** the browser print stylesheet produces an instant printable output
