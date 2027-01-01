export type RolePermission = {
  role: string;
  permissions: readonly string[];
};

export type AuthorizationPrincipal = {
  roles: readonly RolePermission[];
};

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

export function resolvePermissions(roles: readonly RolePermission[]): ReadonlySet<string> {
  const permissions = new Set<string>();
  for (const role of roles) {
    if (!normalize(role.role)) {
      continue;
    }
    for (const permission of role.permissions) {
      const normalizedPermission = normalize(permission);
      if (normalizedPermission) {
        permissions.add(normalizedPermission);
      }
    }
  }
  return permissions;
}

export function authorize(principal: AuthorizationPrincipal, permission: string): boolean {
  const normalizedPermission = normalize(permission);
  if (!normalizedPermission) {
    return false;
  }
  return resolvePermissions(principal.roles).has(normalizedPermission);
}

export function requirePermission(principal: AuthorizationPrincipal, permission: string): void {
  if (!authorize(principal, permission)) {
    throw new Error(`Permission denied: ${permission}`);
  }
}
