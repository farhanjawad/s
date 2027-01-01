import { getOmrReviewQueueRows, acceptOmrReview, rejectOmrReview } from "@scientica/console/lib/console/omrReviewActions";

export const dynamic = "force-dynamic";

export default async function OmrReviewPage() {
  const rows = await getOmrReviewQueueRows();
  return (
    <section>
      <h1>OMR Review Queue</h1>
      {rows.length === 0 ? (
        <p>No queued or needs-review scans in your branch scope.</p>
      ) : (
        <div style={{ display: "grid", gap: "1rem" }}>
          {rows.map(row => (
            <article key={String(row.scan_id)} style={{ border: "1px solid #ddd", padding: "1rem" }}>
              <p><strong>Scan:</strong> {String(row.scan_id)}</p>
              <p><strong>Roll:</strong> {String(row.detected_roll_no)}</p>
              <p><strong>Paper:</strong> {String(row.printed_paper_id)}</p>
              <p><strong>Scanned:</strong> {String(row.scanned_at)}</p>
              <p><strong>Status:</strong> {String(row.status)}</p>
              <p><strong>Evidence:</strong> {String(row.r2_webp_path ?? row.local_archive_ref ?? "")}</p>
              <form action={async (formData) => {
                "use server";
                await acceptOmrReview(String(row.scan_id), String(formData.get("studentId") ?? ""));
              }}>
                <label>
                  Student ID
                  <input name="studentId" required />
                </label>
                <button type="submit">Accept</button>
              </form>
              <form action={async (formData) => {
                "use server";
                await rejectOmrReview(String(row.scan_id), String(formData.get("reason") ?? ""));
              }}>
                <label>
                  Rejection reason
                  <input name="reason" required />
                </label>
                <button type="submit">Reject</button>
              </form>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
