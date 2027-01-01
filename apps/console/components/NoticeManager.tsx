import {
  manageNotice,
  publishNotice,
} from "../lib/console/noticeActions";

type NoticeManagerProps = {
  branches: Array<{ id: string; name: string }>;
  courses: Array<{ id: string; name: string }>;
  batches: Array<{ id: string; branch_id: string; name: string }>;
  audienceNotices: Array<{
    id: string;
    branch_name: string | null;
    course_name: string | null;
    batch_name: string | null;
    title: string;
    body_md: string | null;
    is_pinned: boolean;
    published_at: string | null;
    expires_at: string | null;
  }>;
  notices: Array<{
    id: string;
    branch_id: string | null;
    branch_name: string | null;
    course_name: string | null;
    batch_name: string | null;
    title: string;
    body_md: string | null;
    is_pinned: boolean;
    published_at: string | null;
    expires_at: string | null;
    removed_at: string | null;
  }>;
  canPublishGlobal: boolean;
};

export function NoticeManager({
  branches,
  courses,
  batches,
  audienceNotices,
  notices,
  canPublishGlobal,
}: NoticeManagerProps) {
  return (
    <section>
      <h2>Publish notice</h2>
      <form action={publishNotice} style={{ display: "grid", gap: "8px", maxWidth: "640px" }}>
        <label>
          Branch
          <select name="branch_id" required={!canPublishGlobal}>
            {canPublishGlobal ? <option value="">All branches (global)</option> : null}
            {branches.map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </select>
        </label>
        <label>
          Course (optional)
          <select name="course_id" defaultValue="">
            <option value="">All courses</option>
            {courses.map(course => <option key={course.id} value={course.id}>{course.name}</option>)}
          </select>
        </label>
        <label>
          Batch (optional)
          <select name="batch_id" defaultValue="">
            <option value="">All batches</option>
            {batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}
          </select>
        </label>
        <label>Title<input name="title" maxLength={200} required /></label>
        <label>Message<textarea name="body" maxLength={6000} required /></label>
        <label>Expires at (Asia/Dhaka, optional)<input name="expires_at" type="datetime-local" /></label>
        <button type="submit">Publish notice</button>
      </form>

      <h2>Notices</h2>
      {notices.map(notice => (
        <article key={notice.id} style={{ borderTop: "1px solid #ddd", padding: "12px 0" }}>
          <h3>{notice.title}{notice.is_pinned ? " · Pinned" : ""}</h3>
          <p>
            {notice.branch_name ?? "Global"}
            {notice.course_name ? ` · ${notice.course_name}` : ""}
            {notice.batch_name ? ` · ${notice.batch_name}` : ""}
            {notice.removed_at ? " · Removed" : ""}
          </p>
          <p>{notice.body_md}</p>
          <p>Published {notice.published_at}; expires {notice.expires_at ?? "never"}</p>
          {!notice.removed_at ? (
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <form action={manageNotice}>
                <input type="hidden" name="id" value={notice.id} />
                <input type="hidden" name="intent" value={notice.is_pinned ? "unpin" : "pin"} />
                <button type="submit">{notice.is_pinned ? "Unpin" : "Pin"}</button>
              </form>
              <form action={manageNotice} style={{ display: "flex", gap: "8px" }}>
                <input type="hidden" name="id" value={notice.id} />
                <input type="hidden" name="intent" value="expire" />
                <label>Set expiration<input name="expires_at" type="datetime-local" /></label>
                <button type="submit">Save expiration</button>
              </form>
              <form action={manageNotice}>
                <input type="hidden" name="id" value={notice.id} />
                <input type="hidden" name="intent" value="remove" />
                <button type="submit">Remove</button>
              </form>
            </div>
          ) : null}
        </article>
      ))}

      <h2>Notices for your audience</h2>
      {audienceNotices.map(notice => (
        <article key={notice.id} style={{ borderTop: "1px solid #ddd", padding: "12px 0" }}>
          <h3>{notice.title}{notice.is_pinned ? " · Pinned" : ""}</h3>
          <p>
            {notice.branch_name ?? "Global"}
            {notice.course_name ? ` · ${notice.course_name}` : ""}
            {notice.batch_name ? ` · ${notice.batch_name}` : ""}
          </p>
          <p>{notice.body_md}</p>
          <p>Published {notice.published_at}; expires {notice.expires_at ?? "never"}</p>
        </article>
      ))}
    </section>
  );
}
