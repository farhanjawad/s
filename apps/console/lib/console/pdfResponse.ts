import { randomUUID } from "node:crypto";
import { readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { renderBanglaPdf } from "../../../../packages/pdf/dist/render.js";

export async function renderPdfResponse(content: string, filename: string): Promise<Response> {
  const outputPath = path.join(tmpdir(), `scientica-${randomUUID()}.pdf`);
  try {
    await renderBanglaPdf(content, outputPath);
    const pdf = await readFile(outputPath);
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } finally {
    await rm(outputPath, { force: true });
  }
}
