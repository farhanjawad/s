import { auth } from "../../../../lib/auth/server";
import { hasSurfaceRole } from "../../../../lib/console/access";
import { getConsolePrincipal } from "../../../../lib/console/principal";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { data: session } = await auth.getSession();
    if (!session?.user) {
      return Response.json({ redirect: null });
    }

    const principal = await getConsolePrincipal(session.user.id);
    if (hasSurfaceRole(principal, "admin")) {
      return Response.json({ redirect: "/admin" });
    }
    if (hasSurfaceRole(principal, "staff")) {
      return Response.json({ redirect: "/staff" });
    }
    if (hasSurfaceRole(principal, "teacher")) {
      return Response.json({ redirect: "/teacher" });
    }
    return Response.json({ redirect: "/auth/sign-in?forbidden=1" });
  } catch (error) {
    console.error("Failed to check console session", error);
    return Response.json(
      { error: "Unable to check your current session" },
      { status: 500 },
    );
  }
}
