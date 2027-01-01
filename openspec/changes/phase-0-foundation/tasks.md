Note: The logo file is located in the public/images folder.
# Tasks

## 1. Source Mapping and Migration Baseline

- [x] 1.1 Locate Repo 1 `packages/db`, `auth`, `domain`, `pdf`, `ui`, `contracts`, `deploy/`, and existing Turborepo/workspace configuration; verify exact paths and reusable code.
- [x] 1.2 Create or verify a fresh PostgreSQL 18 migration baseline for every architecture-defined table, extension, view, index, and constraint; verify a clean database migrates successfully.
- [x] 1.3 Add/verify raw SQL for schedule GiST exclusions, append-only payment trigger, installment-sum deferred constraint, restricted app/maintenance roles, PII-stripped views, and accepted OMR uniqueness; verify migration tests pass.
- [x] 1.4 Add database test fixtures for overlapping schedules, payment update/delete rejection, installment mismatch, cross-branch visibility, and concurrent accepted OMR; verify all invariant tests pass.

## 2. Authentication, RBAC, and Branch Scope

- [x] 2.1 Implement normalized role/permission resolution and deny-by-default authorization; verify missing permissions are denied.
- [x] 2.2 Implement shared `withBranchScope` behavior for home branch and active enrollment-batch relationships; verify cross-branch student visibility passes.
- [x] 2.3 Implement PII-stripped query/view behavior for teacher/anonymized surfaces; verify guardian PII is absent from payloads.
- [x] 2.4 Implement scoped desktop bearer-token validation; verify tokens lacking print/OMR scope are denied.
- [x] 2.5 Add authorization/RBAC/scoping integration tests; verify all permission, scope, PII, and desktop-token scenarios pass.

## 3. Shared Domain Services

- [x] 3.1 Implement pure Mulberry32 PRNG and shared golden vectors; verify Repo 1 and Repo 2 parity fixtures produce identical output.
- [x] 3.2 Implement `TaskSchedulerInterface` with QStash and local-provider-compatible behavior; verify callers schedule one-shot work through the interface.
- [x] 3.3 Implement raw-body SHA-256 JWT QStash verifier; verify valid signatures pass and tampered bodies/signatures fail.
- [x] 3.4 Implement `VideoProviderInterface`; verify a provider substitution uses the same caller contract.
- [x] 3.5 Add domain unit tests; verify PRNG, scheduler, webhook, and provider substitution tests pass.

## 4. Bangla PDF and Shared UI

- [ ] 4.1 (Skipped) Scaffold `packages/pdf` Typst wrapper/templates and bundle Linux Typst/Kalpurush assets; verify a Vercel preview renders a Bangla PDF.
- [ ] 4.2 (Skipped) Add Bangla conjunct/vowel-sign golden fixtures and render tests; verify expected shaping/order is preserved.
- [x] 4.3 Preserve browser `@media print` instant-print behavior; verify supported counter staff outputs print through the browser path.
- [x] 4.4 Scaffold `packages/ui` shared shadcn/Tailwind primitives, Kalpurush WOFF2, KaTeX/mhchem, and Prism; verify console/portal reuse without host-specific imports.
- [x] 4.5 Implement Markdown/KaTeX sanitization with `trust: false`; verify raw HTML and unsafe KaTeX constructs are rejected.
- [ ] 4.6 (Skipped) Add PDF/UI tests and Vercel preview smoke check; verify all rendering and sanitization tests pass.

## 5. Shared API Contracts

- [x] 5.1 Create shared Zod/OpenAPI contracts for print, OMR, webhook, and foundation cross-service boundaries; verify valid inputs pass and invalid inputs fail.
- [x] 5.2 Export/generated Repo 2-compatible client types; verify contract updates flow to generated types without duplicate definitions.
- [x] 5.3 Add shared Mulberry32 golden-vector fixtures to `packages/contracts`; verify Repo 1/domain and Repo 2 consume the same vectors.
- [x] 5.4 Add contract-generation tests; verify generated client types and vector fixtures pass.

## 6. Deployment and Backup Foundation

- [ ] 6.1 Configure Vercel projects/root directories for `apps/portal`, `apps/console`, and `apps/api`; verify preview deployments use correct root/environment/host routing.
- [ ] 6.2 Add reproducible environment/service setup documentation/scripts for Vercel, Neon Object Storage, QStash, and required variables; verify a new environment can be recreated.
- [ ] 6.3 Implement nightly GitHub Actions PostgreSQL dump, GPG encryption, and Neon `backups` bucket upload; verify success creates a traceable encrypted dump and failures fail explicitly.
- [ ] 6.4 Implement yearly `activity_log`/`omr_responses` export to gzipped NDJSON in the Neon `backups` bucket under the maintenance role; verify export/upload succeeds before prune and failure prevents prune.
- [ ] 6.5 Add backup/archive smoke tests; verify encrypted backup, archival export, and no-prune-on-failure behavior pass.

## 7. Phase 0 Release Gates

- [ ] 7.1 (Skipped) Run a Vercel preview Bangla PDF render; verify a valid PDF preserves conjuncts/vowel signs.
- [x] 7.2 Run PostgreSQL invariant tests; verify overlapping schedules and payment updates/deletes are rejected.
- [x] 7.3 Run cross-branch scope tests; verify two-branch teaching visibility and PII-safe views pass.
- [x] 7.4 Run Mulberry32 parity tests; verify Repo 1/domain and Repo 2 shared vectors are identical.
- [ ] 7.5 Run a clean database migration, contract/UI/PDF/domain test suite, and backup/archive smoke checks; verify all Phase 0 gates pass before declaring completion.

## Workflow follow-up

- Archive this change only after the project's review requirements are satisfied.
- Verify the archived result and main-spec inventory.
