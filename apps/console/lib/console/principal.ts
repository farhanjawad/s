import { Pool } from "pg";
import type { ConsolePrincipal } from "./access";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) {
  throw new Error("DATABASE_POOLER_URL is required");
}

const pool = new Pool({ connectionString });

export async function getConsolePrincipal(userId: string): Promise<ConsolePrincipal> {
  try {
    const result = await pool.query(
      `
        SELECT r.name AS role, p.name AS permission,
               ub.branch_id::text AS branch_id
        FROM internal_user_profiles iup
        JOIN users u ON u.id = iup.auth_user_id
        LEFT JOIN user_roles ur ON ur.user_id = u.id
        LEFT JOIN roles r ON r.id = ur.role_id
        LEFT JOIN role_permissions rp ON rp.role_id = r.id
        LEFT JOIN permissions p ON p.id = rp.permission_id
        LEFT JOIN user_branches ub ON ub.user_id = u.id
        WHERE iup.auth_user_id = $1
          AND iup.is_active = true
          AND u.is_active = true
      `,
      [userId],
    );

    const roles = new Set<string>();
    const permissions = new Set<string>();
    const branches = new Set<string>();

    for (const row of result.rows as Array<{
      role: string | null;
      permission: string | null;
      branch_id: string | null;
    }>) {
      if (row.role) roles.add(row.role);
      if (row.permission) {
        permissions.add(row.permission);
      }
      if (row.branch_id) {
        branches.add(row.branch_id);
      }
    }

    return {
      roles: [...roles],
      permissions: [...permissions],
      branches: [...branches],
    };
  } catch (error) {
    console.error("Failed to fetch console principal:", error);
    throw new Error("Could not retrieve user permissions");
  }
}
