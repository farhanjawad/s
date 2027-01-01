import { auth } from "@scientica/console/lib/auth/server";
import type { NextRequest } from "next/server";

const authMiddleware = auth.middleware({
  loginUrl: "/auth/sign-in",
});

export default function proxy(request: NextRequest) {
  return authMiddleware(request);
}

export const config = {
  matcher: ["/staff/:path*"],
};
