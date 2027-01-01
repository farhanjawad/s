import { auth } from "@scientica/console/lib/auth/server";

const handler = auth.handler();

function isInternalPublicSignup(pathname: string): boolean {
  return pathname.endsWith("/sign-up/email")
    || pathname.endsWith("/sign-up")
    || pathname.includes("/sign-up/");
}

export async function GET(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  return handler.GET(request, context);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const url = new URL(request.url);
  if (isInternalPublicSignup(url.pathname)) {
    return Response.json(
      { error: "Public internal account signup is disabled" },
      { status: 403 },
    );
  }
  return handler.POST(request, context);
}
