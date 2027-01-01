import { redirect } from "next/navigation";
import { auth } from "@scientica/console/lib/auth/server";
import { ConsoleShell } from "@scientica/console/components/ConsoleShell";
import { hasSurfaceRole } from "@scientica/console/lib/console/access";
import { getEnabledFeatures } from "@scientica/console/lib/console/features";
import { getConsolePrincipal } from "@scientica/console/lib/console/principal";

export const dynamic = "force-dynamic";

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");
  const principal = await getConsolePrincipal(session.user.id);
  if (!hasSurfaceRole(principal, "teacher")) {
    return <main><h1>Forbidden</h1><p>Your Neon Auth account is not authorized for the teacher console.</p></main>;
  }
  const features = getEnabledFeatures("teacher", principal.roles);
  return <ConsoleShell surface="teacher" features={features}>{children}</ConsoleShell>;
}
