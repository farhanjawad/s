import { auth } from "./lib/auth/server";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { resolveConsoleHostRequest } from "./lib/console/hostRouting";

const authMiddleware = auth.middleware({
  loginUrl: "/auth/sign-in",
});

export default function proxy(request: NextRequest) {
  const adminHostname = process.env.ADMIN_CONSOLE_HOST ?? "admin.domain";
  const decision = resolveConsoleHostRequest(
    request.headers.get("host") ?? request.nextUrl.host,
    request.nextUrl.pathname,
    request.method,
    adminHostname,
  );

  if (decision.kind === "not-found") {
    return new NextResponse(null, { status: 404 });
  }
  if (decision.kind === "reject") {
    return new NextResponse("Admin console requests must use the admin hostname", { status: 421 });
  }
  if (decision.kind === "redirect") {
    const target = request.nextUrl.clone();
    target.hostname = adminHostname.split(":")[0];
    target.port = adminHostname.match(/:(\d+)$/)?.[1] ?? "";
    target.pathname = decision.pathname;
    return NextResponse.redirect(target);
  }
  if (request.headers.has("Next-Action")) {
    return;
  }
  const pathname = request.nextUrl.pathname;
  if (
    !pathname.startsWith("/admin")
    && !pathname.startsWith("/staff")
    && !pathname.startsWith("/teacher")
  ) {
    return;
  }
  if (pathname.startsWith("/teacher")) {
    return;
  }
  return authMiddleware(request);
}

export const config = {
  matcher: ["/", "/admin/:path*", "/staff/:path*", "/teacher/:path*"],
};
