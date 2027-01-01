# Proposal

Note: The logo file is located in the public/images folder.

## Why

Phase 0 is the prerequisite foundation for every later phase. Without database invariants, authorization and branch scope, shared domain services, Bangla PDF rendering, contracts, UI primitives, and deployment/backup automation, Phases 1–5 would each have to invent incompatible rules and infrastructure.

Phase 0 should establish the platform's non-negotiable behavior once, prove it with release gates, and leave later app phases to compose those foundations instead of recreating them.

## What Changes

- Add complete PostgreSQL 18 Drizzle schemas and raw SQL migrations for the platform's academic, finance, exam, OMR, and reporting data.
- Add database invariants for schedule non-overlap, append-only payments, installment sums, restricted app/maintenance roles, PII-stripped views, and accepted OMR uniqueness.
- Add RBAC, branch scope, PII-safe query behavior, and scoped desktop bearer-token validation.
- Add shared domain services for Mulberry32, task scheduling/QStash verification, and video-provider abstraction.
- Add Typst/Kalpurush Bangla PDF generation with Vercel-compatible packaging.
- Add shared UI primitives and shared Zod/OpenAPI contracts, including Mulberry32 vectors for Repo 2.
- Add Vercel project setup, Neon Object Storage buckets, nightly encrypted backup, and yearly log/OMR archival automation.
- Preserve the Phase 0 release gates: a Bangla PDF renders on Vercel, PostgreSQL rejects overlapping schedules and payment updates, cross-branch scope passes, and Mulberry32 parity passes.

## Capabilities

### New Capabilities

- `database-invariants`: Define platform schemas, migrations, PostgreSQL constraints, restricted roles, SQL views, and data-integrity behavior.
- `auth-rbac-scoping`: Define RBAC permissions, branch scope, PII-safe visibility, and scoped desktop bearer-token validation.
- `shared-domain-services`: Define pure shared services for Mulberry32, task scheduling/QStash verification, and video-provider abstraction.
- `bangla-pdf-generation`: Define Typst/Kalpurush PDF generation and Vercel-compatible Bangla rendering.
- `shared-ui-foundation`: Define shared shadcn/Tailwind UI primitives, Bangla font assets, KaTeX/mhchem, and Prism behavior.
- `shared-api-contracts`: Define shared Zod/OpenAPI contracts and Mulberry32 vectors consumed by Repo 1 and Repo 2.
- `deployment-backup-foundation`: Define Vercel project setup, Neon Object Storage, encrypted backup, yearly archival, and operational release prerequisites.

### Modified Capabilities

None. The current OpenSpec specification inventory is empty.

## Impact

- Affected Repo 1 packages: `packages/db`, `packages/auth`, `packages/domain`, `packages/pdf`, `packages/ui`, `packages/contracts`, and `deploy/`.
- Affected infrastructure: Neon PostgreSQL 18 and Object Storage, Vercel projects, GitHub Actions, QStash, and Vercel-compatible Typst packaging.
- Affected data: every platform table/view named in the architecture, including branches, academic setup, finance, exams, print/OMR, practice, and reporting.
- Affected dependencies: Drizzle, `pg`, Zod/OpenAPI, Turborepo/npm workspaces, Node 22, Typst, Kalpurush, shadcn/Tailwind, KaTeX/mhchem, Prism, QStash, and GPG.
- Security impact: restricted database roles, append-only payment behavior, PII-stripped views, RBAC, branch scope, signed webhook verification, and encrypted backup/archive handling.
- Source limitation: this workspace contains the architecture and OpenSpec planning root, not the target Repo 1 source tree. Exact existing files and reusable implementation paths must be verified when that repository becomes available.
