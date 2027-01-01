# Agent Command Center & Workflows
Note: The logo file is located in the public/images folder.

## Core Workflow: Domain-First Development
Before writing any code, agents must identify which "Layer" the task belongs to and use the corresponding persona.

### 1. Layer: Contracts & Domain (packages/contracts, packages/domain)
*Focus: Pure business logic, Zod schemas, Mulberry32 PRNG.*
- **Command:** `scaffold-schema <name>`
  - Creates Drizzle schema in `packages/db` and matching Zod contract in `packages/contracts`.
- **Command:** `generate-domain-logic <feature>`
  - Creates a pure TypeScript module in `packages/domain`. No UI or DB drivers allowed here.

### 2. Layer: Shared UI (packages/ui)
*Focus: Shadcn/ui, Tailwind v4, Kalpurush fonts, shared layouts.*
- **Command:** `create-shared-component <name>`
  - Creates a reusable component in `packages/ui`. 
- **Constraint:** Agents MUST check `packages/ui` before creating any UI in an `apps/` directory.

### 3. Layer: Subdomain Apps (apps/portal, apps/console)
*Focus: Route-specific logic, PWA features, Host-routing.*
- **Command:** `build-subdomain-feature <subdomain> <feature>`
  - Implements features for a specific subdomain (e.g., `teacher.`, `staff.`, `portal.`).
- **Constraint:** Must import UI from `packages/ui` and Logic from `packages/domain`.

### 4. Layer: Infrastructure & PDF (packages/pdf, apps/api, Repo 2)
*Focus: Typst, OpenCV, Hono server, OMR logic.*
- **Command:** `render-pdf-template <type>`
  - Creates a Typst template in `packages/pdf`.
- **Command:** `setup-api-route <path>`
  - Creates a Hono route in `apps/api` for decoupled services (Print/OMR).
