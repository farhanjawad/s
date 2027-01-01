import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { getPortalPrincipal, requirePortalGuardianChild } from "@/lib/portal-session";
import { getGuardianProgress } from "@/lib/guardian-progress";
import { renderBanglaPdf } from "../../../../../../../packages/pdf/src/render";

export async function POST(request: NextRequest) {
  const principal = await getPortalPrincipal();
  if (principal?.kind !== "guardian") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const form = await request.formData();
  const childId = String(form.get("childId") ?? "");
  const month = String(form.get("month") ?? "");
  if (!childId || !month) {
    return NextResponse.json({ error: "Invalid progress-card request" }, { status: 400 });
  }
  let authorized: boolean;
  try {
    authorized = await requirePortalGuardianChild(principal.guardianId, childId);
  } catch {
    return NextResponse.json({ error: "Guardian scope unavailable" }, { status: 503 });
  }
  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized child" }, { status: 403 });
  }
  try {
    const progress = await getGuardianProgress(principal.guardianId, childId, month);
    if (!progress) return NextResponse.json({ error: "Unauthorized child" }, { status: 403 });
    const outputPath = path.join(os.tmpdir(), `guardian-progress-${principal.guardianId}-${childId}-${month}.pdf`);
    const content = `# Monthly Guardian Progress Card\nChild: ${progress.childId}\nMonth: ${month}\nAttendance: ${progress.attendancePercent.toFixed(1)}%\nReleased exams: ${progress.examCount}\nLatest branch rank: ${progress.latestRank ?? "Not released"}\nFee balance: ৳${progress.feeBalance.toFixed(2)}`;
    await renderBanglaPdf(content, outputPath);
    const pdf = await readFile(outputPath);
    return new NextResponse(pdf, {
      status: 200,
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="guardian-progress-${month}.pdf"`,
        "cache-control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Progress card unavailable" }, { status: 503 });
  }
}
