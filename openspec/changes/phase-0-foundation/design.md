Note: The logo file is located in the public/images folder.
# Design

## Context

See `proposal.md` for motivation and scope. The architecture already defines the two-repository topology, PostgreSQL 18 source of truth, strict branch scoping, server-authoritative UTC timestamps, historical snapshots, zero-Chromium/Vercel-first deployment, shared packages, and Phase 0 release gates.

The current workspace contains the architecture and OpenSpec planning root, but not the target Repo 1 source. This design defines package boundaries and dependency direction without claiming exact existing files or reuse.

## Goals / Non-Goals

**Goals:**
- Establish schema-first database authority and invariant enforcement before app workflows.
- Establish shared authorization, RBAC, branch scope, and PII-safe visibility as reusable services.
- Establish pure domain interfaces for deterministic PRNG, scheduling, and video providers.
- Establish a Vercel-compatible Bangla PDF engine, shared UI primitives, and shared contracts.
- Establish reproducible Vercel/Neon Object Storage/GitHub Actions operational automation.

**Non-Goals:**
- Implement admin/staff, teacher, portal, print/OMR, or BDIX production workflows.
- Decide final BDIX VPS provisioning or DNS cutover; Phase 5 owns that.
- Implement identity-provider login flows or account provisioning; the managed-auth change owns internal identity and custom student/guardian auth.
- Add browser/Chromium PDF rendering or Docker deployment.
- Define exact source file paths before Repo 1 source is available.

## Decisions

### Decision: Schema and migrations are the first foundation

`packages/db` will own Drizzle schemas, raw PostgreSQL 18 migrations, extensions, indexes, exclusion constraints, triggers, views, roles, and archive CLI behavior. Migration order will be deterministic and testable on a fresh database.

Database constraints will remain the final authority for schedule overlap, append-only payments, installment sums, accepted OMR uniqueness, and other invariants. Application code will validate early for UX, but PostgreSQL will reject any bypass.

Alternatives considered:
- Application-only validation: rejected because another app or direct SQL could bypass it.
- Drizzle-only schema: rejected because raw SQL is required for GiST exclusions, trigger behavior, roles, views, and deferred constraints.

### Decision: Authorization/RBAC/scoping are shared services, not app-local rules

`packages/auth` will expose normalized role/permission checks and scoped bearer-token support without owning identity-provider login. `withBranchScope` will be the shared row visibility helper for home branch and active enrollment-batch relationships.

PII-stripped SQL views will be used for teacher/anonymized surfaces. App routes will still check permission and scope, but the database/view boundary will prevent accidental PII exposure.

Alternatives considered:
- Host-local auth middleware: rejected because role/scope behavior would drift across portal, console, and API.
- Single `users.role` column: rejected by the architecture's normalized multi-role RBAC model.

### Decision: Shared domain services remain pure and provider-independent

`packages/domain` will own Mulberry32, task scheduling interfaces, QStash verification helpers, and video-provider interfaces. The PRNG will use shared golden vectors. Scheduler callers will depend on an interface, not QStash or local Redis directly.

QStash webhook verification will validate the raw-body SHA-256 JWT signature before application processing. The local queue provider will remain a future swap behind the same interface.

Alternatives considered:
- Direct QStash calls throughout apps: rejected because Phase 5 must swap to a local queue without caller changes.
- Framework-coupled domain services: rejected because pure domain behavior must be testable and shared across apps/Repo 2.

### Decision: Typst/Kalpurush stays in a strict PDF package

`packages/pdf` will own the Typst CLI wrapper, templates, Kalpurush TTF assets, and browser `@media print` integration. The Linux Typst binary and font assets will be bundled into Vercel functions that render PDFs.

The engine will use native HarfBuzz/OpenType shaping and will not depend on Chromium. Browser print remains a separate counter-staff instant-print path.

Alternatives considered:
- `@react-pdf`, `pdfkit`, or `pdfmake`: rejected by the architecture's known Bangla conjunct/vowel-sign failures.
- Chromium server rendering: rejected by the zero-Chromium rule and serverless footprint.

### Decision: UI and contracts are separate strict packages

`packages/ui` will own shared shadcn/Tailwind primitives, Kalpurush WOFF2, KaTeX/mhchem, Prism, and sanitization behavior. Host-specific routing/auth will remain outside the package.

`packages/contracts` will own Zod/OpenAPI contracts and shared Mulberry32 vectors. Repo 2 will consume generated/exported contract types rather than duplicate independent definitions.

Alternatives considered:
- UI primitives inside each app: rejected because host surfaces would drift.
- Contracts duplicated in Repo 2: rejected because request/response and vector drift would break Phase 3.

### Decision: Operational automation is deployable from the start

`neon.ts` will declare private `assets` and `backups` buckets. `deploy/` and GitHub Actions will define Vercel project setup, required environment boundaries, nightly encrypted PostgreSQL backup to `backups`, and yearly `activity_log`/`omr_responses` archival under the maintenance role.

Backup/archival failures will fail explicitly. Archival will export/upload before pruning. Rollback will disable new automation or deployments without deleting existing evidence.

Alternatives considered:
- Manual backup/archive: rejected because the architecture requires reproducible nightly/yearly operational behavior.
- Backup without encryption: rejected by the architecture's encrypted GPG requirement.

## Risks / Trade-offs

- [Fresh database migration complexity] → Add migration tests on a clean PostgreSQL 18 database and verify every architecture-defined object.
- [Restricted role permissions may block app workflows] → Test app role access against every required table/view and keep maintenance role separate.
- [PII-safe views may omit required fields] → Define explicit view contracts and test teacher/anonymized payloads for prohibited PII.
- [Typst binary/font packaging differs by platform] → Verify Linux Vercel packaging and add platform-specific smoke tests for Repo 2 later.
- [Shared contracts may become a monolithic package] → Keep contracts grouped by durable boundary and generate client types from one source.
- [Exact source paths unknown] → Keep tasks boundary-based until Repo 1 source is available; do not claim existing-file reuse.
- [Phase 0 is broad] → Enforce release gates per foundation boundary, then integrate all gates before declaring Phase 0 complete.

## Migration Plan

1. Create/verify the fresh PostgreSQL 18 migration baseline and all architecture-defined schemas/views/roles.
2. Add invariant tests for schedule overlap, payment update/delete rejection, installment sum, and accepted OMR uniqueness.
3. Add RBAC/scoping/PII-safe view tests and scoped desktop bearer-token validation.
4. Add shared domain services and golden-vector/QStash verifier tests.
5. Add shared contracts/UI primitives and contract-generation tests.
6. Add Typst/Kalpurush render smoke test and Vercel preview deployment.
7. Add Vercel project setup, private Neon Object Storage buckets, encrypted nightly backup, and yearly archival scripts/tests.
8. Run all Phase 0 gates: Bangla preview PDF, PostgreSQL rejects overlap/payment updates, cross-branch scope pass, Mulberry32 parity pass.
9. Rollback: disable new deployments/automation, retain database evidence, and restore the last known-good migration/backup. Do not delete rows or archive evidence during rollback.

## Open Questions

- Exact Repo 1 source paths and existing implementation reuse remain unknown because this workspace does not contain the target repository. The implementation phase must locate those paths before editing.
