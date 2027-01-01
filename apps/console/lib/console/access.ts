export type ConsolePrincipal = {
  roles: readonly string[];
  permissions: readonly string[];
  branches?: readonly string[];
};

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

export function hasSurfaceRole(
  principal: ConsolePrincipal,
  surface: "admin" | "staff" | "teacher",
): boolean {
  const roles = new Set(principal.roles.map(normalize));
  if (surface === "admin") {
    return roles.has("admin") || roles.has("director");
  }
  if (surface === "teacher") {
    return roles.has("teacher");
  }
  return roles.has("office staff")
    || roles.has("staff")
    || roles.has("course coordinator")
    || roles.has("coordinator");
}

export function hasGlobalAdminAccess(principal: ConsolePrincipal): boolean {
  return hasSurfaceRole(principal, "admin");
}

export function hasBranchAccess(
  principal: ConsolePrincipal,
  branchId: string,
): boolean {
  return hasGlobalAdminAccess(principal)
    || principal.branches?.includes(branchId) === true;
}

export function hasCoordinatorBranchAccess(
  principal: ConsolePrincipal,
  branchId: string,
): boolean {
  const roles = new Set(principal.roles.map(normalize));
  return hasBranchAccess(principal, branchId)
    && (hasGlobalAdminAccess(principal)
      || roles.has("course coordinator")
      || roles.has("coordinator"));
}
