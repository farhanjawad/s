# Proposal

Note: The logo file is located in the public/images folder.

## Why

The architecture currently specifies self-hosted Better Auth for all internal and public identities, but the project now wants Neon managed auth for `admin.`, `staff.`, and `teacher.` while keeping student/guardian authentication separate.

Neon managed auth should own internal login identity and sessions, while the application remains responsible for subdomain-specific authorization, roles, branch scope, and internal profile data. Student and guardian authentication should remain custom and isolated in separate credential tables.

## What Changes

- Replace self-hosted Better Auth for `admin.`, `staff.`, and `teacher.` with one Neon managed-auth account pool shared across the three internal subdomains.
- Keep one managed-auth account per email across `admin.`, `staff.`, and `teacher.`.
- Keep subdomain-specific authorization and role context: a managed-auth account may have admin, staff, or teacher roles, but each subdomain must deny roles/permissions not valid for that host.
- Preserve host-isolated subdomain sessions as the architecture assumption; each subdomain's session/cookie behavior must be verified against the managed-auth SDK.
- Add application profile/link records that associate a managed-auth user ID with internal employee/staff/teacher profile data and normalized RBAC assignments.
- Keep student and guardian authentication outside Neon managed auth.
- Add separate custom credential tables for students and guardians, each linked to its authoritative `students` or `guardians` profile.
- Preserve the existing architecture principle that host-only cookies do not share sessions across subdomains.
- Preserve desktop bearer-token authentication as a separate scoped identity mechanism; this change does not move desktop print/OMR clients into managed auth.

## Capabilities

### New Capabilities

- `neon-managed-internal-auth`: Use one Neon managed-auth account pool for internal admin/staff/teacher identities, with one account per email and subdomain-specific authorization.
- `internal-user-profiles`: Link managed-auth user IDs to internal profile data and normalized RBAC/branch assignments.
- `custom-student-auth`: Authenticate students through a separate custom student credential table and authoritative student profile.
- `custom-guardian-auth`: Authenticate guardians through a separate custom guardian credential table and authoritative guardian profile.

### Modified Capabilities

None. The current OpenSpec specification inventory is empty.

## Impact

- Affected surfaces: `admin.`, `staff.`, `teacher.`, and the custom student/guardian login flow on `portal.`.
- Affected shared systems: `packages/auth`, `packages/db`, `packages/domain`, `apps/console`, `apps/portal`, and API route guards.
- Affected Neon systems: managed Better Auth on the production database branch, `neon_auth` users/sessions/configuration, trusted domains, OAuth/email settings, and branch-specific auth URLs.
- Affected application data: internal profile/link records, normalized roles/permissions/user-role assignments, `students`, `guardians`, `student_auth`, and `guardian_auth`.
- Affected dependencies: `@neon/auth`/Neon managed-auth SDK, Better Auth-compatible managed auth APIs, custom password/hash logic for student/guardian credentials, and existing RBAC/branch-scope helpers.
- Security impact: one account pool across internal subdomains requires strict host-specific role/permission checks; host-isolated sessions must prevent one subdomain from inheriting another subdomain's session.
- Source limitation: this workspace contains the architecture and OpenSpec planning root, not the target Repo 1 source. Exact existing auth files and SDK integration paths must be verified when the target repository becomes available.
