import { redirect } from "next/navigation";
import { auth } from "@scientica/console/lib/auth/server";
import { ConsoleShell } from "@scientica/console/components/ConsoleShell";
import { hasSurfaceRole } from "@scientica/console/lib/console/access";
import { getEnabledFeatures } from "@scientica/console/lib/console/features";
import { getConsolePrincipal } from "@scientica/console/lib/console/principal";

export const dynamic = "force-dynamic";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    redirect("/auth/sign-in");
  }
  
  let principal;
  try {
    principal = await getConsolePrincipal(session.user.id);
  } catch (e) {
    console.error("Error fetching principal in StaffLayout:", e);
    return <main><h1>Error</h1><p>An error occurred while loading your permissions.</p></main>;
  }

  if (!principal || !hasSurfaceRole(principal, "staff")) {
    return <main><h1>Forbidden</h1><p>Your Neon Auth account is not authorized for the staff console.</p></main>;
  }
  
  const features = getEnabledFeatures("staff", principal.roles || []);
  return <ConsoleShell surface="staff" features={features}>{children}</ConsoleShell>;
}
