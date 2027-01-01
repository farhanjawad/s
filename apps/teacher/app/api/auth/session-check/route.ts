import { auth } from "@scientica/console/lib/auth/server";
import { hasSurfaceRole } from "@scientica/console/lib/console/access";
import { getConsolePrincipal } from "@scientica/console/lib/console/principal";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { data: session } = await auth.getSession();
    if (!session?.user) {
      return Response.json({ redirect: null });
    }

    const principal = await getConsolePrincipal(session.user.id);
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
