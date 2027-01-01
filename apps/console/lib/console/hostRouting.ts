export type ConsoleHostDecision =
  | { kind: "continue" }
  | { kind: "redirect"; pathname: string }
  | { kind: "reject" }
  | { kind: "not-found" };

function normalizeHost(host: string): string {
  return host.trim().toLowerCase().replace(/:\d+$/, "");
}

function matchesPath(pathname: string, root: string): boolean {
  return pathname === root || pathname.startsWith(`${root}/`);
}

export function resolveConsoleHostRequest(
  hostname: string,
  pathname: string,
  method: string,
  adminHostname: string,
): ConsoleHostDecision {
  const isAdminHost = normalizeHost(hostname) === normalizeHost(adminHostname);
  const isAdminRoute = matchesPath(pathname, "/admin");
  const isOtherConsoleRoute = matchesPath(pathname, "/staff")
    || matchesPath(pathname, "/teacher");

  if (isAdminHost) {
    if (pathname === "/") {
      return { kind: "redirect", pathname: "/admin" };
    }
    return isOtherConsoleRoute ? { kind: "not-found" } : { kind: "continue" };
  }

  if (!isAdminRoute) {
    return { kind: "continue" };
  }

  if (method === "GET" || method === "HEAD") {
    return { kind: "redirect", pathname };
  }

  return { kind: "reject" };
}
