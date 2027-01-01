"use server";

import { revalidatePath } from "next/cache";
import { Pool } from "pg";
import { auth } from "../auth/server";
import {
  hasBranchAccess,
  hasGlobalAdminAccess,
  hasSurfaceRole,
} from "./access";
import {
  validateNoticeExpiry,
  validateNoticeScope,
} from "./noticeRules";
import { getConsolePrincipal } from "./principal";
import { withActorTransaction } from "./withActorTransaction";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

type NoticePrincipal = {
  actorId: string;
  principal: Awaited<ReturnType<typeof getConsolePrincipal>>;
};

type AudienceNotice = {
  id: string;
  branch_name: string | null;
  course_name: string | null;
  batch_name: string | null;
  title: string;
  body_md: string | null;
  is_pinned: boolean;
  published_at: string | null;
  expires_at: string | null;
};

async function requireNoticeManager(): Promise<NoticePrincipal> {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const principal = await getConsolePrincipal(session.user.id);
  if (!hasSurfaceRole(principal, "staff") && !hasGlobalAdminAccess(principal)) {
    throw new Error("Forbidden");
  }
  return { actorId: session.user.id, principal };
}

function revalidateNoticePages(): void {
  revalidatePath("/admin/notices");
  revalidatePath("/staff/notices");
}

async function getVisibleNotices(userId: string, isGlobalAdmin: boolean): Promise<AudienceNotice[]> {
  const result = await pool.query(`
    WITH user_notice_audiences AS (
      SELECT ub.branch_id,NULL::bigint AS course_id,NULL::bigint AS batch_id
      FROM user_branches ub
      WHERE ub.user_id=$1
      UNION
      SELECT b.branch_id,cs.course_id,b.id
      FROM user_branches ub
      JOIN batches b ON b.branch_id=ub.branch_id AND b.is_active=true
      JOIN course_subject cs ON cs.subject_id=b.subject_id
      WHERE ub.user_id=$1
      UNION
      SELECT s.home_branch_id,NULL::bigint,NULL::bigint
      FROM students s
      WHERE s.user_id=$1 AND s.status='active'
      UNION
      SELECT e.branch_id,e.course_id,NULL::bigint
      FROM students s
      JOIN enrollments e ON e.student_id=s.id AND e.status='active'
      WHERE s.user_id=$1 AND s.status='active'
      UNION
      SELECT b.branch_id,e.course_id,b.id
      FROM students s
      JOIN enrollments e ON e.student_id=s.id AND e.status='active'
      JOIN enrollment_batches eb ON eb.enrollment_id=e.id AND eb.status='active'
      JOIN batches b ON b.id=eb.batch_id AND b.is_active=true
      WHERE s.user_id=$1 AND s.status='active'
      UNION
      SELECT s.home_branch_id,NULL::bigint,NULL::bigint
      FROM guardians g
      JOIN guardian_student gs ON gs.guardian_id=g.id AND gs.verified_at IS NOT NULL
      JOIN students s ON s.id=gs.student_id AND s.status='active'
      WHERE g.user_id=$1
      UNION
      SELECT e.branch_id,e.course_id,NULL::bigint
      FROM guardians g
      JOIN guardian_student gs ON gs.guardian_id=g.id AND gs.verified_at IS NOT NULL
      JOIN enrollments e ON e.student_id=gs.student_id AND e.status='active'
      WHERE g.user_id=$1
      UNION
      SELECT b.branch_id,e.course_id,b.id
      FROM guardians g
      JOIN guardian_student gs ON gs.guardian_id=g.id AND gs.verified_at IS NOT NULL
      JOIN enrollments e ON e.student_id=gs.student_id AND e.status='active'
      JOIN enrollment_batches eb ON eb.enrollment_id=e.id AND eb.status='active'
      JOIN batches b ON b.id=eb.batch_id AND b.is_active=true
      WHERE g.user_id=$1
      UNION
      SELECT ta.branch_id,ta.course_id,NULL::bigint
      FROM teacher_assignments ta
      WHERE ta.teacher_id=$1 AND ta.deleted_at IS NULL
        AND ta.valid_from<=((now() AT TIME ZONE 'Asia/Dhaka')::date)
        AND (ta.valid_to IS NULL OR ta.valid_to>=((now() AT TIME ZONE 'Asia/Dhaka')::date))
      UNION
      SELECT b.branch_id,ta.course_id,b.id
      FROM teacher_assignments ta
      JOIN batches b ON b.branch_id=ta.branch_id AND b.is_active=true
        AND (ta.subject_id IS NULL OR ta.subject_id=b.subject_id)
      JOIN course_subject cs ON cs.course_id=ta.course_id AND cs.subject_id=b.subject_id
      WHERE ta.teacher_id=$1 AND ta.deleted_at IS NULL
        AND ta.valid_from<=((now() AT TIME ZONE 'Asia/Dhaka')::date)
        AND (ta.valid_to IS NULL OR ta.valid_to>=((now() AT TIME ZONE 'Asia/Dhaka')::date))
    )
    SELECT a.id::text,b.name AS branch_name,c.name AS course_name,bt.name AS batch_name,
      a.title,a.body_md,a.is_pinned,a.published_at::text,a.expires_at::text
    FROM announcements a
    LEFT JOIN branches b ON b.id=a.branch_id
    LEFT JOIN courses c ON c.id=a.course_id
    LEFT JOIN batches bt ON bt.id=a.batch_id
    WHERE a.removed_at IS NULL
      AND a.published_at IS NOT NULL AND a.published_at<=now()
      AND (a.expires_at IS NULL OR a.expires_at>now())
      AND (
        $2::boolean OR (
          (a.branch_id IS NOT NULL OR a.course_id IS NOT NULL OR a.batch_id IS NOT NULL)
          AND EXISTS (
            SELECT 1 FROM user_notice_audiences scope
            WHERE (a.branch_id IS NULL OR scope.branch_id=a.branch_id)
              AND (a.course_id IS NULL OR scope.course_id=a.course_id)
              AND (a.batch_id IS NULL OR scope.batch_id=a.batch_id)
          )
        )
      )
    ORDER BY a.is_pinned DESC,a.published_at DESC,a.id DESC
    LIMIT 100
  `, [userId, isGlobalAdmin]);
  return result.rows as AudienceNotice[];
}

export async function getVisibleNoticesForCurrentUser(): Promise<AudienceNotice[]> {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const activeUser = await pool.query(
    "SELECT is_active FROM users WHERE id=$1",
    [session.user.id],
  );
  if (!activeUser.rows[0]?.is_active) throw new Error("Forbidden");
  const principal = await getConsolePrincipal(session.user.id);
  return getVisibleNotices(session.user.id, hasGlobalAdminAccess(principal));
}

export async function getNoticePageData(): Promise<{
  branches: Array<{ id: string; name: string }>;
  courses: Array<{ id: string; name: string }>;
  batches: Array<{ id: string; branch_id: string; name: string }>;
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
  canPublishGlobal: boolean;
}> {
  const { actorId, principal } = await requireNoticeManager();
  const isGlobalAdmin = hasGlobalAdminAccess(principal);
  const branchIds = principal.branches ?? [];
  const [branches, courses, batches, notices, audienceNotices] = await Promise.all([
    pool.query(`
      SELECT id::text,name FROM branches
      WHERE is_active=true AND ($1::boolean OR id=ANY($2::bigint[]))
      ORDER BY name
    `, [isGlobalAdmin, branchIds]),
    pool.query("SELECT id::text,name FROM courses WHERE is_active=true ORDER BY name"),
    pool.query(`
      SELECT id::text,branch_id::text,name FROM batches
      WHERE is_active=true AND ($1::boolean OR branch_id=ANY($2::bigint[]))
      ORDER BY name
    `, [isGlobalAdmin, branchIds]),
    pool.query(`
      SELECT a.id::text,a.branch_id::text,b.name AS branch_name,
        c.name AS course_name,bt.name AS batch_name,a.title,a.body_md,a.is_pinned,
        a.published_at::text,a.expires_at::text,a.removed_at::text
      FROM announcements a
      LEFT JOIN branches b ON b.id=a.branch_id
      LEFT JOIN courses c ON c.id=a.course_id
      LEFT JOIN batches bt ON bt.id=a.batch_id
      WHERE $1::boolean OR a.branch_id=ANY($2::bigint[])
      ORDER BY a.is_pinned DESC,a.published_at DESC,a.id DESC
      LIMIT 200
    `, [isGlobalAdmin, branchIds]),
    getVisibleNotices(actorId, isGlobalAdmin),
  ]);
  return {
    branches: branches.rows as Array<{ id: string; name: string }>,
    courses: courses.rows as Array<{ id: string; name: string }>,
    batches: batches.rows as Array<{ id: string; branch_id: string; name: string }>,
    notices: notices.rows as Array<{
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
    }>,
    audienceNotices,
    canPublishGlobal: isGlobalAdmin,
  };
}

export async function publishNotice(formData: FormData): Promise<void> {
  const { actorId, principal } = await requireNoticeManager();
  const isGlobalAdmin = hasGlobalAdminAccess(principal);
  const scope = {
    branchId: String(formData.get("branch_id") ?? "") || null,
    courseId: String(formData.get("course_id") ?? "") || null,
    batchId: String(formData.get("batch_id") ?? "") || null,
  };
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const expiresAt = String(formData.get("expires_at") ?? "");
  const scopeError = validateNoticeScope(scope, isGlobalAdmin, principal.branches ?? []);
  if (scopeError) throw new Error(scopeError);
  if (scope.branchId && !/^[1-9]\d*$/.test(scope.branchId)) throw new Error("Invalid branch");
  if (scope.courseId && !/^[1-9]\d*$/.test(scope.courseId)) throw new Error("Invalid course");
  if (scope.batchId && !/^[1-9]\d*$/.test(scope.batchId)) throw new Error("Invalid batch");
  if (!title || title.length > 200) throw new Error("Notice title is required and must be at most 200 characters");
  if (!body || body.length > 6000) throw new Error("Notice body is required and must be at most 6000 characters");
  const expiryError = validateNoticeExpiry(expiresAt);
  if (expiryError) throw new Error(expiryError);

  await withActorTransaction(pool, actorId, async client => {
    if (scope.branchId) {
      const branch = await client.query(`
        SELECT id FROM branches
        WHERE id=$1 AND is_active=true AND ($2::boolean OR id=ANY($3::bigint[]))
      `, [scope.branchId, isGlobalAdmin, principal.branches ?? []]);
      if (!branch.rows[0]) throw new Error("Branch is inactive or outside your assigned scope");
    }
    if (scope.courseId) {
      const course = await client.query(
        "SELECT id FROM courses WHERE id=$1 AND is_active=true",
        [scope.courseId],
      );
      if (!course.rows[0]) throw new Error("Active course not found");
    }
    if (scope.batchId) {
      const batch = await client.query(`
        SELECT branch_id::text,subject_id::text FROM batches
        WHERE id=$1 AND is_active=true
      `, [scope.batchId]);
      const targetBatch = batch.rows[0] as {
        branch_id: string;
        subject_id: string;
      } | undefined;
      if (!targetBatch) throw new Error("Active batch not found");
      if (targetBatch.branch_id !== scope.branchId) {
        throw new Error("Selected batch does not belong to the selected branch");
      }
      if (scope.courseId) {
        const subject = await client.query(
          "SELECT 1 FROM course_subject WHERE course_id=$1 AND subject_id=$2",
          [scope.courseId, targetBatch.subject_id],
        );
        if (!subject.rows[0]) throw new Error("Selected batch subject is not part of this course");
      }
    }

    const notice = await client.query(`
      INSERT INTO announcements(
        branch_id,course_id,batch_id,title,body_md,is_pinned,published_at,expires_at,created_by
      )
      VALUES($1,$2,$3,$4,$5,false,now(),
        CASE WHEN $6::timestamp IS NULL THEN NULL ELSE $6::timestamp AT TIME ZONE 'Asia/Dhaka' END,
        $7)
      RETURNING id::text,branch_id::text,course_id::text,batch_id::text,title,body_md,
        is_pinned,published_at::text,expires_at::text,created_by
    `, [scope.branchId, scope.courseId, scope.batchId, title, body, expiresAt || null, actorId]);
    await client.query(`
      INSERT INTO announcement_audit(announcement_id,actor_id,action,new_values)
      VALUES($1,$2,'published',$3::jsonb)
    `, [notice.rows[0].id, actorId, JSON.stringify(notice.rows[0])]);
  });
  revalidateNoticePages();
}

export async function manageNotice(formData: FormData): Promise<void> {
  const { actorId, principal } = await requireNoticeManager();
  const isGlobalAdmin = hasGlobalAdminAccess(principal);
  const id = String(formData.get("id") ?? "");
  const intent = String(formData.get("intent") ?? "");
  const expiresAt = String(formData.get("expires_at") ?? "");
  if (!/^[1-9]\d*$/.test(id)) throw new Error("A valid notice ID is required");
  if (!["pin", "unpin", "expire", "remove"].includes(intent)) throw new Error("Invalid notice action");
  if (intent === "expire") {
    const expiryError = validateNoticeExpiry(expiresAt);
    if (expiryError) throw new Error(expiryError);
  }

  await withActorTransaction(pool, actorId, async client => {
    const currentResult = await client.query(`
      SELECT id::text,branch_id::text,course_id::text,batch_id::text,title,body_md,
        is_pinned,published_at::text,expires_at::text,removed_at::text
      FROM announcements WHERE id=$1 FOR UPDATE
    `, [id]);
    const current = currentResult.rows[0] as {
      id: string;
      branch_id: string | null;
      course_id: string | null;
      batch_id: string | null;
      title: string;
      body_md: string | null;
      is_pinned: boolean;
      published_at: string | null;
      expires_at: string | null;
      removed_at: string | null;
    } | undefined;
    if (!current) throw new Error("Notice not found");
    if (current.removed_at) throw new Error("Removed notices cannot be changed");
    if (!current.branch_id && !isGlobalAdmin) {
      throw new Error("Only Admin or Director may manage a global notice");
    }
    if (current.branch_id && !hasBranchAccess(principal, current.branch_id)) {
      throw new Error("Forbidden: notice audience is outside your assigned branch scope");
    }

    let updated;
    if (intent === "pin" || intent === "unpin") {
      updated = await client.query(`
        UPDATE announcements SET is_pinned=$1,updated_at=now()
        WHERE id=$2 AND removed_at IS NULL
        RETURNING id::text,is_pinned,expires_at::text,removed_at::text,updated_at::text
      `, [intent === "pin", id]);
    } else if (intent === "expire") {
      updated = await client.query(`
        UPDATE announcements
        SET expires_at=CASE WHEN $1::timestamp IS NULL THEN NULL
          ELSE $1::timestamp AT TIME ZONE 'Asia/Dhaka' END,
          updated_at=now()
        WHERE id=$2 AND removed_at IS NULL
        RETURNING id::text,is_pinned,expires_at::text,removed_at::text,updated_at::text
      `, [expiresAt || null, id]);
    } else {
      updated = await client.query(`
        UPDATE announcements SET removed_at=now(),removed_by=$1,updated_at=now()
        WHERE id=$2 AND removed_at IS NULL
        RETURNING id::text,is_pinned,expires_at::text,removed_at::text,updated_at::text
      `, [actorId, id]);
    }
    if (!updated.rows[0]) throw new Error("Notice was not updated");
    await client.query(`
      INSERT INTO announcement_audit(
        announcement_id,actor_id,action,previous_values,new_values
      )
      VALUES($1,$2,$3,$4::jsonb,$5::jsonb)
    `, [id, actorId, intent, JSON.stringify(current), JSON.stringify(updated.rows[0])]);
  });
  revalidateNoticePages();
}
