# Phase 1 Workspace Inventory

## Target source root

- Repo 1 source root: `D:\Scientica`
- Console app: `apps/console`
- Admin route group: `apps/console/app/(admin)`
- Staff route group: `apps/console/app/(staff)`
- Current admin page: `apps/console/app/(admin)/admin/page.tsx`
- Current staff page: `apps/console/app/(staff)/staff/page.tsx`
- Root layout: `apps/console/app/layout.tsx`

## Shared package paths

- Database: `packages/db`
- Authentication and RBAC: `packages/auth`
- Domain helpers: `packages/domain`
- PDF engine: `packages/pdf`
- UI primitives and styles: `packages/ui`
- Contracts: `packages/contracts`

## Existing workspace mapping

- `apps/console/package.json` previously contained placeholder scripts only; it now runs Next.js.
- No `apps/console/(admin)` or `apps/console/(staff)` source existed before this change.
- The target source tree was created in the current workspace because no separate Repo 1 source tree was provided.
- The current route groups are source placeholders for the host-routed admin/staff surfaces; shared layout/navigation and host routing are implemented by task 1.3.
