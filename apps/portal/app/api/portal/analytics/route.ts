import { NextRequest, NextResponse } from "next/server";
import { getPortalPrincipal } from "@/lib/portal-session";
import { getStudentWeakTopics, getStudentMistakes, getPracticeLinks } from "@/lib/student-analytics";

export async function GET(_request: NextRequest) {
  const principal = await getPortalPrincipal();
  if (principal?.kind !== "student") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    const [weakTopics, mistakes, practice] = await Promise.all([
      getStudentWeakTopics(principal.studentId),
      getStudentMistakes(principal.studentId),
      getPracticeLinks(principal.studentId),
    ]);
    return NextResponse.json({ weakTopics, mistakes, practice });
  } catch {
    return NextResponse.json({ error: "Analytics unavailable" }, { status: 503 });
  }
}
