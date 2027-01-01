# Tasks

## 1. Source Mapping and Auth Baseline

- [x] 1.1 Locate Repo 1 `packages/auth`, `packages/db`, `apps/console`, `apps/portal`, host middleware, existing Better Auth tables, student/guardian flows, and exact `@neon/auth` SDK setup; verify reusable code and source paths.
- [ ] 1.2 Verify the production database branch's managed-auth environment, `neon_auth` schema, Auth base URL, trusted domains, OAuth/email settings, and branch-specific auth URL.
- [x] 1.3 Decide exact reuse of the existing `users` table versus a new `internal_user_profiles` link; verify the selected profile schema against target source.
- [x] 1.4 Add migration tests for `internal_user_profiles`, `student_auth`, `guardian_auth`, unique auth-user/profile links, and inactive-profile denial.

## 2. Neon Managed Auth for Internal Subdomains

- [ ] 2.1 Configure one managed-auth environment for `admin.`, `staff.`, and `teacher.` with one account pool and trusted origins; verify the same email resolves to one managed-auth user ID.
- [x] 2.2 Integrate `@neon/auth` server/client SDK in `admin.`, `staff.`, and `teacher.`; verify sign-in/session creation uses the same Auth base URL.
- [x] 2.3 Implement host-isolated subdomain cookies without a parent-domain `Domain`; verify staff sign-in does not create admin/teacher session access.
- [x] 2.4 Implement controlled internal account provisioning; verify public signup is rejected and authorized admin provisioning creates a managed-auth account.
- [ ] 2.5 Add internal auth integration tests for one account across subdomains, host-isolated sessions, trusted origins, and controlled provisioning.

## 3. Internal Profiles and Subdomain RBAC

- [x] 3.1 Add `internal_user_profiles`/auth-user link keyed by managed-auth user ID; verify missing/unlinked account access is denied.
- [x] 3.2 Link internal profiles to normalized roles, permissions, branch assignments, and active status; verify multi-role users resolve all assignments.
- [x] 3.3 Implement host-specific role/permission gate for `admin.`, `staff.`, and `teacher.`; verify teacher-only role is denied on admin/staff and vice versa.
- [x] 3.4 Implement inactive-profile denial; verify valid managed-auth session cannot access internal apps when profile is inactive.
- [ ] 3.5 Implement profile/role/branch reassignment without changing managed-auth user ID; verify authorization updates and identity remains unchanged.
- [ ] 3.6 Add profile/RBAC integration tests for missing profile, inactive profile, multi-role, host denial, branch scope, and reassignment.

## 4. Custom Student Authentication

- [ ] 4.1 Add separate `student_auth` table linked one-to-one to `students`; verify duplicate/missing profile links are rejected.
- [ ] 4.2 Implement custom student login with registration number + roll number; verify valid login creates a custom student session and invalid login is denied generically.
- [ ] 4.3 Implement custom student PIN/password change/reset behavior; verify managed-auth identity is unaffected.
- [ ] 4.4 Add student-auth tests for valid/invalid login, duplicate credential, missing profile, PIN/password change, and session isolation from internal subdomains.

## 5. Custom Guardian Authentication

- [ ] 5.1 Add separate `guardian_auth` table linked one-to-one to `guardians`; verify duplicate/missing profile links are rejected.
- [ ] 5.2 Implement custom guardian login with phone + password; verify valid login creates a custom guardian session and invalid login is denied generically.
- [ ] 5.3 Implement custom guardian password reset/temporary-password behavior; verify managed-auth identity is unaffected.
- [ ] 5.4 Add guardian-auth tests for valid/invalid login, duplicate credential, missing profile, password reset, and session isolation from internal subdomains.

## 6. Security and Release Gates

- [ ] 6.1 Verify managed-auth trusted domains include every production/preview internal callback origin and reject untrusted origins.
- [ ] 6.2 Verify host-isolated session cookies have no parent-domain `Domain` attribute and cannot be inherited across subdomains.
- [ ] 6.3 Verify one managed-auth account can have admin/staff/teacher roles, but each subdomain denies invalid role/permission context.
- [ ] 6.4 Verify student/guardian custom auth tables never use managed-auth identity or sessions.
- [ ] 6.5 Run end-to-end auth tests across `admin.`, `staff.`, `teacher.`, and `portal.`; verify account identity, host isolation, role denial, profile denial, and custom student/guardian auth all pass.

## Workflow follow-up

- Archive this change only after the project's review requirements are satisfied.
- Verify the archived result and main-spec inventory.
