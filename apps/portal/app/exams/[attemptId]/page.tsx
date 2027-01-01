import Link from "next/link";
import { PortalShell } from "@/components/portal-shell";
import { ExamRunner } from "@/components/exam-runner";
import { getPortalPrincipal } from "@/lib/portal-session";

export default async function ExamAttemptPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  const principal = await getPortalPrincipal();
  return (
    <PortalShell role={principal?.kind === "guardian" ? "guardian" : "student"}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Link href="/exams">Exit exam</Link>
        <span role="status">Server clock: unavailable until attempt loads</span>
      </header>
      <section aria-live="polite" style={{ marginTop: "24px", border: "1px solid #e2e8f0", background: "white", borderRadius: "14px", padding: "20px" }}>
        <ExamRunner attemptId={attemptId} />
      </section>
    </PortalShell>
  );
}
