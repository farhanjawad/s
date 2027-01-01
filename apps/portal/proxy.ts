import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { decodePortalPrincipal } from "@/lib/portal-cookie";

const publicPaths = ["/", "/auth/sign-in", "/manifest.webmanifest"];

export default function proxy(request: NextRequest) {
  if (publicPaths.some((path) => request.nextUrl.pathname === path)) {
    return NextResponse.next();
  }
  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.next();
  }
  const sessionCookie = request.cookies.get("scientica_portal_session")?.value;
  if (sessionCookie && decodePortalPrincipal(sessionCookie)) {
    return NextResponse.next();
  }
  const loginUrl = new URL("/auth/sign-in", request.url);
  loginUrl.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|icon-192.png|icon-512.png).*)",
  ],
};
