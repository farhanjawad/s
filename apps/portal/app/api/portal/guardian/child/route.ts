import { NextRequest, NextResponse } from "next/server";
import { portalChildSelectionSchema } from "@scientica/contracts";
import { getPortalPrincipal, encodePortalPrincipal, requirePortalGuardianChild } from "@/lib/portal-session";

export async function POST(request: NextRequest) {
  const principal = await getPortalPrincipal();
  if (principal?.kind !== "guardian") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const form = await request.formData();
  const parsed = portalChildSelectionSchema.safeParse({ childId: form.get("childId") });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid child selection" }, { status: 400 });
  }
  let valid: boolean;
  try {
    valid = await requirePortalGuardianChild(principal.guardianId, parsed.data.childId);
  } catch {
    return NextResponse.json({ error: "Guardian selection is unavailable" }, { status: 503 });
  }
  if (!valid) {
    return NextResponse.json({ error: "Unauthorized child selection" }, { status: 403 });
  }
  const response = NextResponse.redirect(new URL("/guardian", request.url));
  response.cookies.set("scientica_portal_session", encodePortalPrincipal({
    kind: "guardian",
    guardianId: principal.guardianId,
    selectedChildId: parsed.data.childId,
  }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
  return response;
}
