# Design

## Context

See `proposal.md` for motivation and scope. The architecture currently specifies self-hosted Better Auth for all identities and "avoid Neon Managed Auth." The requested change replaces only internal `admin.`, `staff.`, and `teacher.` login identity with one Neon managed-auth account pool. Student and guardian authentication remains custom.

Current official Neon documentation states that Managed Better Auth stores users, sessions, OAuth configuration, and auth configuration in the database's `neon_auth` schema, with each database branch receiving an isolated auth environment. The managed auth service is a REST API and SDK integration, and auth state branches with the database.

The current workspace contains the architecture and OpenSpec planning root, not the target Repo 1 source. Exact SDK setup and existing auth files must be verified when the target repository becomes available.

## Goals / Non-Goals

**Goals:**
- Use one Neon managed-auth account pool for all three internal subdomains.
- Keep one managed-auth account per email across `admin.`, `staff.`, and `teacher.`.
- Keep host-isolated subdomain sessions and subdomain-specific authorization.
- Link managed-auth user IDs to internal profiles and normalized RBAC/branch assignments.
- Keep student and guardian credentials in separate custom auth tables.
- Preserve desktop bearer-token authentication as a separate mechanism.

**Non-Goals:**
- Move student or guardian login into Neon managed auth.
- Create separate managed-auth environments per subdomain.
- Share a single session cookie across internal subdomains.
- Replace normalized RBAC or branch-scope behavior with managed-auth roles.
- Define exact source file paths before Repo 1 source is available.

## Decisions

### Decision: One managed-auth environment for all internal subdomains

The production database branch will enable one Neon managed-auth environment. `admin.`, `staff.`, and `teacher.` will use the same `NEON_AUTH_BASE_URL` and account pool. A single email resolves to one managed-auth user ID across all three hosts.

The app will not create separate managed-auth accounts per subdomain. Subdomain-specific authorization will be evaluated from application profile/RBAC records after managed-auth identity validation.

Alternatives considered:
- Separate managed-auth environment per subdomain: rejected because it would create separate account pools and require separate Neon auth projects/branches or custom integration; the requested model is one account per email across subdomains.
- Self-hosted Better Auth for internal users: rejected by the requested change.

### Decision: Internal profile link is application-owned

The application will add an `internal_user_profiles` record keyed by managed-auth user ID (`auth_user_id text`, unique) and containing internal profile data, active status, and profile metadata. The managed-auth `neon_auth.user.id` remains the login identity.

Normalized `roles`, `permissions`, `user_roles`, `role_permissions`, and `user_branches` remain application-owned. `internal_user_profiles` may link to the existing `users` table only if exact source/schema reuse is verified; otherwise it becomes the authoritative internal profile link.

Alternatives considered:
- Store all roles/profile data in managed-auth user metadata: rejected because normalized RBAC and branch scope must remain database/application-authoritative.
- Use a foreign key directly to `neon_auth.user.id`: deferred; exact managed-auth schema/upgrades and deletion behavior must be verified. The initial design uses a unique text `auth_user_id` link to avoid a cross-schema FK dependency.

### Decision: Host-specific authorization is a second gate

After managed-auth validates identity and session, the app will resolve `internal_user_profiles`, normalized roles, permissions, branch assignments, and active status. The current host (`admin.`, `staff.`, or `teacher.`) will select valid role/permission context.

A user with admin and teacher roles may sign in with the same account, but `admin.` accepts only admin-authorized permissions and `teacher.` accepts only teacher-authorized permissions. A role valid on one host is denied on another.

Alternatives considered:
- Put subdomain role claims in managed-auth JWT: rejected because normalized RBAC/branch assignments can change independently and must remain application-authoritative.
- One shared role context across all hosts: rejected because it would allow an account's teacher role to inherit admin/staff access.

### Decision: Host-isolated sessions per subdomain

The app will preserve host-isolated subdomain sessions. Signing in on `staff.` will not automatically grant session access on `admin.` or `teacher.`. A user may sign in separately on each subdomain with the same managed-auth account.

The exact `@neon/auth` server SDK cookie behavior must be verified in the target Repo 1 implementation. The app server SDK must set host-only cookies for the current subdomain and must not set a parent-domain `Domain` attribute.

Alternatives considered:
- Shared session across all internal subdomains: rejected by the requested host-isolated-session choice.
- Separate managed-auth account per subdomain: rejected by the one-account-per-email choice.

### Decision: Student and guardian credentials remain custom and separate

The application will create separate `student_auth` and `guardian_auth` tables. `student_auth` links to `students` and stores custom student credential data for registration number + roll number and optional PIN/password behavior. `guardian_auth` links to `guardians` and stores custom phone/password credential data.

Neither table will use Neon managed auth. Student/guardian sessions remain custom portal sessions and must not inherit internal subdomain sessions.

Alternatives considered:
- One shared student/guardian credential table: rejected by the requested separate-tables choice.
- Put student/guardian credentials in Neon managed auth: rejected by the requested custom separate auth tables.

### Decision: Internal account provisioning is controlled

Internal managed-auth signup will be disabled for unrestricted public registration. Authorized admin workflows will provision an internal managed-auth account, create/link `internal_user_profiles`, and assign normalized roles/branches.

The app will deny access if the managed-auth account exists but the internal profile link is missing or inactive.

Alternatives considered:
- Public signup for internal accounts: rejected because internal identity provisioning must be controlled.
- Auto-create profiles on first login: rejected because role/branch assignment would be ambiguous and insecure.

## Risks / Trade-offs

- [Managed-auth SDK cookie behavior differs by Next.js SDK version] → Verify server SDK cookie domain/SameSite behavior on each subdomain and add host-isolation integration tests.
- [One account pool with host-isolated sessions can require repeated sign-in] → Accept the UX trade-off because the architecture requires host isolation.
- [No cross-schema FK to `neon_auth.user`] → Use unique text `auth_user_id` link and validate account existence through managed-auth session/JWT.
- [Managed-auth account exists without profile/role] → Deny access and require controlled provisioning/linking.
- [Student/guardian custom auth must handle security/hashing/lockouts] → Reuse existing password/hash/lockout patterns when target source is available; do not store plaintext credentials.
- [Exact source paths unknown] → Keep implementation tasks boundary-based until Repo 1 source is available.

## Migration Plan

1. Enable one managed-auth environment on the production database branch and configure trusted domains for internal origins.
2. Add `internal_user_profiles`/auth-user link and verify normalized RBAC/branch assignment behavior.
3. Add `student_auth` and `guardian_auth` tables with unique profile links and custom credential/hash fields.
4. Add managed-auth SDK integration for `admin.`, `staff.`, and `teacher.` with host-isolated cookies.
5. Add controlled internal account provisioning and profile/link/role assignment workflow.
6. Add custom student/guardian login flows and keep them on separate portal session/auth logic.
7. Add tests for one account across subdomains, host-isolated sessions, subdomain role denial, missing/inactive profile denial, and custom student/guardian auth.
8. Rollback: disable new internal managed-auth routes, retain managed-auth identities and application profile rows, and restore the last known-good self-hosted Better Auth configuration only if the target repository supports rollback.

## Open Questions

- Exact `@neon/auth` server SDK cookie behavior and host-only cookie configuration must be verified in the target Next.js/Repo 1 implementation.
- Exact existing `users` table reuse versus a new `internal_user_profiles` link must be decided when target source is available.
