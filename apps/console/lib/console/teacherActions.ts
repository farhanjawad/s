"use server";

import { Pool } from "pg";
import { revalidatePath } from "next/cache";
import { auth } from "../auth/server";
import { getConsolePrincipal } from "./principal";
import { hasSurfaceRole } from "./access";
import { getTeacherScope, requireScopedId } from "./teacherScope";
import { sanitizeMarkdown, sanitizeKaTeX } from "../../../../packages/ui/src/sanitize";
import { writtenMarksSchema, replySchema } from "../../../../packages/contracts/dist/contracts";
import { validateWrittenMarks } from "../../../../packages/domain/dist/phase2Rules";
import { canTransitionQuestion } from "../../../../packages/domain/dist/phase2Rules";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

async function requireTeacher(): Promise<string> {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const principal = await getConsolePrincipal(session.user.id);
  if (!hasSurfaceRole(principal, "teacher")) throw new Error("Forbidden");
  return session.user.id;
}

async function requireTeacherContext(teacherId: string, branchId: string, courseId: string, subjectId?: string) {
  const scope = await getTeacherScope(teacherId);
  requireScopedId(scope.branchIds, branchId, "branch");
  requireScopedId(scope.courseIds, courseId, "course");
  if (subjectId) requireScopedId(scope.subjectIds, subjectId, "subject");
  return scope;
}

function validateMediaReference(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > 2048 || /^https?:\/\//i.test(trimmed) || trimmed.includes("..")) {
    throw new Error("Invalid or out-of-scope media reference");
  }
  return trimmed;
}

export async function createClassNote(formData: FormData): Promise<void> {
  const teacherId = await requireTeacher();
  const branchId = String(formData.get("branchId") ?? "");
  const courseId = String(formData.get("courseId") ?? "");
  const classScheduleId = String(formData.get("classScheduleId") ?? "");
  const subjectId = String(formData.get("subjectId") ?? "");
  await requireTeacherContext(teacherId, branchId, courseId, subjectId);
  const bodyMd = sanitizeMarkdown(String(formData.get("bodyMd") ?? ""));
  const filePath = validateMediaReference(String(formData.get("filePath") ?? ""));
  if (!bodyMd.trim()) throw new Error("Note content is required");
  const result = await pool.query(
    `
      INSERT INTO class_notes (class_schedule_id, body_md, file_path, status, created_by, version)
      SELECT cs.id, $1, $7, 'draft', $2, 1
      FROM class_schedules cs
      JOIN course_subject csub ON csub.subject_id=cs.subject_id
      JOIN teacher_assignments ta
        ON ta.teacher_id=$2
       AND ta.branch_id=cs.branch_id
       AND ta.course_id=csub.course_id
       AND ta.subject_id=cs.subject_id
       AND ta.deleted_at IS NULL
       AND ta.valid_from<=current_date
       AND (ta.valid_to IS NULL OR ta.valid_to>=current_date)
      WHERE cs.id=$3
        AND cs.branch_id=$4
        AND cs.subject_id=$5
        AND cs.teacher_id=$2
        AND csub.course_id=$6
      RETURNING id
    `,
    [bodyMd, teacherId, classScheduleId, branchId, subjectId, courseId, filePath],
  );
  if (result.rowCount !== 1) throw new Error("Out-of-scope class schedule");
  revalidatePath("/teacher/notes");
}

export async function updateClassNoteDraft(formData: FormData): Promise<void> {
  const teacherId = await requireTeacher();
  const noteId = String(formData.get("noteId") ?? "");
  const bodyMd = sanitizeMarkdown(String(formData.get("bodyMd") ?? ""));
  const filePath = validateMediaReference(String(formData.get("filePath") ?? ""));
  if (!bodyMd.trim()) throw new Error("Note content is required");
  const result = await pool.query(
    `
      UPDATE class_notes cn
      SET body_md=$1,file_path=COALESCE($4,file_path)
      FROM class_schedules cs
      JOIN course_subject csub ON csub.subject_id=cs.subject_id
      JOIN teacher_assignments ta
        ON ta.teacher_id=$2
       AND ta.branch_id=cs.branch_id
       AND ta.course_id=csub.course_id
       AND ta.subject_id=cs.subject_id
       AND ta.deleted_at IS NULL
       AND ta.valid_from<=current_date
       AND (ta.valid_to IS NULL OR ta.valid_to>=current_date)
      WHERE cn.id=$3
        AND cn.class_schedule_id=cs.id
        AND cn.status='draft'
        AND cn.created_by=$2
      RETURNING cn.id
    `,
    [bodyMd, teacherId, noteId, filePath],
  );
  if (result.rowCount !== 1) throw new Error("Draft note not found or out of scope");
  revalidatePath("/teacher/notes");
}

export async function publishClassNote(formData: FormData): Promise<void> {
  const teacherId = await requireTeacher();
  const noteId = String(formData.get("noteId") ?? "");
  const publish = String(formData.get("publish") ?? "") === "true";
  const result = await pool.query(
    `
      UPDATE class_notes cn
      SET status=$1,published_at=CASE WHEN $1='published' THEN now() ELSE published_at END
      FROM class_schedules cs
      JOIN course_subject csub ON csub.subject_id=cs.subject_id
      JOIN teacher_assignments ta
        ON ta.teacher_id=$3
       AND ta.branch_id=cs.branch_id
       AND ta.course_id=csub.course_id
       AND ta.subject_id=cs.subject_id
       AND ta.deleted_at IS NULL
       AND ta.valid_from<=current_date
       AND (ta.valid_to IS NULL OR ta.valid_to>=current_date)
      WHERE cn.id=$2 AND cn.class_schedule_id=cs.id
        AND cn.created_by=$3
        AND cn.status=$4
    `,
    [publish ? "published" : "draft", noteId, teacherId, publish ? "draft" : "published"],
  );
  if (result.rowCount !== 1) throw new Error("Note state or authorization is invalid");
  revalidatePath("/teacher/notes");
}

export async function createDraftFromPublishedNote(formData: FormData): Promise<void> {
  const teacherId = await requireTeacher();
  const noteId = String(formData.get("noteId") ?? "");
  const result = await pool.query(
    `
      INSERT INTO class_notes (
        class_schedule_id,body_md,file_path,status,created_by,version,previous_published_id
      )
      SELECT cn.class_schedule_id,cn.body_md,cn.file_path,'draft',$2,
             cn.version+1,cn.id
      FROM class_notes cn
      JOIN class_schedules cs ON cs.id=cn.class_schedule_id
      JOIN course_subject csub ON csub.subject_id=cs.subject_id
      JOIN teacher_assignments ta
        ON ta.teacher_id=$2
       AND ta.branch_id=cs.branch_id
       AND ta.course_id=csub.course_id
       AND ta.subject_id=cs.subject_id
       AND ta.deleted_at IS NULL
       AND ta.valid_from<=current_date
       AND (ta.valid_to IS NULL OR ta.valid_to>=current_date)
      WHERE cn.id=$1 AND cn.status='published'
      RETURNING id
    `,
    [noteId, teacherId],
  );
  if (result.rowCount !== 1) throw new Error("Published note not found or out of scope");
  revalidatePath("/teacher/notes");
}

export async function createDraftQuestion(formData: FormData): Promise<void> {
  const teacherId = await requireTeacher();
  const branchId = String(formData.get("branchId") ?? "");
  const courseId = String(formData.get("courseId") ?? "");
  const subjectId = String(formData.get("subjectId") ?? "");
  const chapterId = String(formData.get("chapterId") ?? "");
  await requireTeacherContext(teacherId, branchId, courseId, subjectId);
  const bodyMd = sanitizeMarkdown(String(formData.get("bodyMd") ?? ""));
  const katexMd = sanitizeKaTeX(bodyMd);
  if (!bodyMd.trim()) throw new Error("Question content is required");
  const topicId = String(formData.get("topicId") ?? "");
  const optionsRaw = String(formData.get("options") ?? "[]");
  let options: Array<{ label: string; bodyMd: string; isCorrect: boolean }> = [];
  try { options = JSON.parse(optionsRaw); } catch { throw new Error("Invalid question options"); }
  if (options.length < 2) throw new Error("A question requires at least two options");
  if (options.some(option => !option.label?.trim() || !sanitizeMarkdown(option.bodyMd ?? "").trim())) {
    throw new Error("Invalid question option");
  }
  const mediaPaths = String(formData.get("mediaPaths") ?? "")
    .split("\n").map(validateMediaReference).filter((path): path is string => path !== null);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (chapterId) {
      const chapter = await client.query(
        "SELECT id FROM chapters WHERE id=$1 AND subject_id=$2",
        [chapterId, subjectId],
      );
      if (!chapter.rows[0]) throw new Error("Out-of-scope chapter");
    }
    if (topicId) {
      const topic = await client.query(
        "SELECT t.id FROM topics t JOIN chapters c ON c.id=t.chapter_id WHERE t.id=$1 AND c.subject_id=$2",
        [topicId, subjectId],
      );
      if (!topic.rows[0]) throw new Error("Out-of-scope topic");
    }
    const question = await client.query(
      `INSERT INTO questions(subject_id,chapter_id,topic_id,body_md,status,version,created_by)
       VALUES($1,$2,$3,$4,'draft',1,$5) RETURNING id`,
      [subjectId, chapterId || null, topicId || null, katexMd, teacherId],
    );
    const questionId = question.rows[0].id;
    for (const option of options) {
      await client.query(
        `INSERT INTO question_options(question_id,label,body_md,is_correct)
         VALUES($1,$2,$3,$4)`,
        [questionId, option.label.trim(), sanitizeMarkdown(option.bodyMd), Boolean(option.isCorrect)],
      );
    }
    for (const mediaPath of mediaPaths) {
      await client.query(
        `INSERT INTO question_media(question_id,neon_path,media_type)
         VALUES($1,$2,'image')`,
        [questionId, mediaPath],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  revalidatePath("/teacher/questions");
}

export async function createQuestionVersion(formData: FormData): Promise<void> {
  const teacherId = await requireTeacher();
  const questionId = String(formData.get("questionId") ?? "");
  const bodyMd = sanitizeMarkdown(String(formData.get("bodyMd") ?? ""));
  if (!bodyMd.trim()) throw new Error("Question content is required");
  const result = await pool.query(
    `
      INSERT INTO questions(subject_id,chapter_id,topic_id,body_md,status,version,created_by)
      SELECT subject_id,chapter_id,topic_id,$1,'draft',version+1,$2
      FROM questions
      WHERE id=$3 AND status='approved'
        AND subject_id IN (
          SELECT subject_id FROM teacher_assignments
          WHERE teacher_id=$2 AND deleted_at IS NULL
            AND valid_from<=current_date
            AND (valid_to IS NULL OR valid_to>=current_date)
        )
      RETURNING id
    `,
    [sanitizeKaTeX(bodyMd), teacherId, questionId],
  );
  if (result.rowCount !== 1) throw new Error("Approved question not found or out of scope");
  revalidatePath("/teacher/questions");
}

export async function transitionQuestion(formData: FormData): Promise<void> {
  const teacherId = await requireTeacher();
  const questionId = String(formData.get("questionId") ?? "");
  const to = String(formData.get("to") ?? "");
  const result = await pool.query(
    `SELECT status::text,subject_id::text FROM questions WHERE id=$1`,
    [questionId],
  );
  const row = result.rows[0] as { status: "draft" | "in_review" | "approved" | "archived"; subject_id: string } | undefined;
  if (!row) throw new Error("Question not found");
  if (!["draft", "in_review", "approved", "archived"].includes(to)) throw new Error("Invalid question state");
  if (!canTransitionQuestion(row.status, to as "draft" | "in_review" | "approved" | "archived")) {
    throw new Error("Invalid question state transition");
  }
  const scope = await getTeacherScope(teacherId);
  requireScopedId(scope.subjectIds, row.subject_id, "subject");
  const updateResult = await pool.query(
    `UPDATE questions SET status=$1,version=version WHERE id=$2`,
    [to, questionId],
  );
  if (updateResult.rowCount !== 1) throw new Error("Question state could not be updated");
  revalidatePath("/teacher/questions");
}

export async function triageQuestionReport(formData: FormData): Promise<void> {
  const teacherId = await requireTeacher();
  const reportId = String(formData.get("reportId") ?? "");
  const outcome = String(formData.get("outcome") ?? "");
  const note = String(formData.get("note") ?? "");
  if (!["resolved", "dismissed"].includes(outcome)) throw new Error("Invalid report outcome");
  if (!note.trim()) throw new Error("Outcome note is required");
  const result = await pool.query(
    `
      UPDATE question_reports qr
      SET status=$1,outcome_note=$2,resolved_by=$3,
          resolved_at=CASE WHEN $1='resolved' THEN now() ELSE resolved_at END,
          dismissed_at=CASE WHEN $1='dismissed' THEN now() ELSE dismissed_at END
      FROM questions q
      JOIN course_subject cs ON cs.subject_id=q.subject_id
      JOIN teacher_assignments ta
        ON ta.course_id=cs.course_id
       AND ta.subject_id=q.subject_id
       AND ta.teacher_id=$3
       AND ta.deleted_at IS NULL
       AND ta.valid_from<=current_date
       AND (ta.valid_to IS NULL OR ta.valid_to>=current_date)
      WHERE qr.id=$4 AND qr.status='open' AND qr.question_id=q.id
    `,
    [outcome, note.trim(), teacherId, reportId],
  );
  if (result.rowCount !== 1) throw new Error("Report not found or out of scope");
  revalidatePath("/teacher/reports");
}

export async function getScopedQuestionReports(): Promise<Array<{
  id: string;
  questionId: string;
  reasonType: string;
  note: string | null;
  status: string;
}>> {
  const teacherId = await requireTeacher();
  const result = await pool.query(
    `
      SELECT DISTINCT qr.id::text,qr.question_id::text,qr.reason_type,
             qr.note,qr.status::text
      FROM question_reports qr
      JOIN questions q ON q.id=qr.question_id
      JOIN course_subject cs ON cs.subject_id=q.subject_id
      JOIN teacher_assignments ta
        ON ta.teacher_id=$1
       AND ta.course_id=cs.course_id
       AND ta.subject_id=q.subject_id
       AND ta.deleted_at IS NULL
       AND ta.valid_from<=current_date
       AND (ta.valid_to IS NULL OR ta.valid_to>=current_date)
      WHERE qr.status='open'
      ORDER BY 1
    `,
    [teacherId],
  );
  return result.rows.map(row => ({
    id: row.id,
    questionId: row.question_id,
    reasonType: row.reason_type,
    note: row.note,
    status: row.status,
  }));
}

export async function createTeacherExam(formData: FormData): Promise<void> {
  const teacherId = await requireTeacher();
  const branchId = String(formData.get("branchId") ?? "");
  const courseId = String(formData.get("courseId") ?? "");
  await requireTeacherContext(teacherId, branchId, courseId);
  const title = String(formData.get("title") ?? "").trim();
  if (!title) throw new Error("Exam title is required");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const exam = await client.query(
      `INSERT INTO exams(course_id,branch_id,title,mode,has_mcq,has_written,status)
       VALUES($1,$2,$3,$4,$5,$6,'draft') RETURNING id`,
      [courseId, branchId, title, String(formData.get("mode") ?? "offline"),
        formData.get("hasMcq") === "on", formData.get("hasWritten") === "on"],
    );
    for (const name of ["A", "B", "C", "D"]) {
      await client.query(
        `INSERT INTO exam_sets(exam_id,name,is_selected) VALUES($1,$2,false)`,
        [exam.rows[0].id, name],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  revalidatePath("/teacher/exams");
}

export async function addExamSetQuestion(formData: FormData): Promise<void> {
  const teacherId = await requireTeacher();
  const examSetId = String(formData.get("examSetId") ?? "");
  const questionId = String(formData.get("questionId") ?? "");
  const position = Number(formData.get("position"));
  if (!Number.isInteger(position) || position < 1) throw new Error("Invalid question position");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const set = await client.query(
      `SELECT es.locked_at,e.course_id::text,e.branch_id::text
       FROM exam_sets es JOIN exams e ON e.id=es.exam_id
       WHERE es.id=$1`,
      [examSetId],
    );
    if (!set.rows[0] || set.rows[0].locked_at) throw new Error("Exam set not found or locked");
    await requireTeacherContext(teacherId, set.rows[0].branch_id, set.rows[0].course_id);
    const question = await client.query(
      `SELECT id FROM questions WHERE id=$1 AND status='approved'`,
      [questionId],
    );
    if (!question.rows[0]) throw new Error("Only approved questions can be added");
    await client.query(
      `INSERT INTO exam_set_questions(exam_set_id,question_id,snapshot,position)
       VALUES($1,$2,'{}'::jsonb,$3)`,
      [examSetId, questionId, position],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  revalidatePath("/teacher/exams");
}

export async function lockExamSet(formData: FormData): Promise<void> {
  const teacherId = await requireTeacher();
  const examSetId = String(formData.get("examSetId") ?? "");
  const examId = String(formData.get("examId") ?? "");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const exam = await client.query(
      `SELECT e.course_id::text,e.branch_id::text FROM exams e WHERE e.id=$1`,
      [examId],
    );
    if (!exam.rows[0]) throw new Error("Exam not found");
    await requireTeacherContext(teacherId, exam.rows[0].branch_id, exam.rows[0].course_id);
    const setCheck = await client.query(
      `SELECT id,locked_at FROM exam_sets WHERE id=$1 AND exam_id=$2`,
      [examSetId, examId],
    );
    if (!setCheck.rows[0] || setCheck.rows[0].locked_at) {
      throw new Error("Exam set not found or already locked");
    }
    const incomplete = await client.query(
      `SELECT 1
       FROM exam_set_questions esq
       JOIN questions q ON q.id=esq.question_id
       WHERE esq.exam_set_id=$1 AND q.status<> 'approved'
       LIMIT 1`,
      [examSetId],
    );
    if (incomplete.rows[0]) throw new Error("Exam set contains a non-approved question");
    await client.query(
      `
        UPDATE exam_set_questions esq
        SET snapshot=q_snapshot.snapshot
        FROM (
          SELECT esq_inner.id,
                 jsonb_build_object(
                   'id',q.id,
                   'body_md',q.body_md,
                   'status',q.status,
                   'version',q.version,
                   'options',COALESCE((
                     SELECT jsonb_agg(jsonb_build_object('label',qo.label,'body_md',qo.body_md,'is_correct',qo.is_correct) ORDER BY qo.id)
                     FROM question_options qo WHERE qo.question_id=q.id
                   ),'[]'::jsonb)
                 ) AS snapshot
          FROM exam_set_questions esq_inner
          JOIN questions q ON q.id=esq_inner.question_id
          WHERE esq_inner.exam_set_id=$1
        ) q_snapshot
        WHERE esq.id=q_snapshot.id
      `,
      [examSetId],
    );
    const locked = await client.query(
      `UPDATE exam_sets SET is_selected=true,locked_at=now()
       WHERE id=$1 AND exam_id=$2 AND locked_at IS NULL`,
      [examSetId, examId],
    );
    if (locked.rowCount !== 1) throw new Error("Exam set could not be locked");
    await client.query(
      `UPDATE exam_sets SET is_selected=false
       WHERE exam_id=$1 AND id<>$2`,
      [examId, examSetId],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  revalidatePath("/teacher/exams");
}

export async function enterWrittenMarks(formData: FormData): Promise<void> {
  const teacherId = await requireTeacher();
  const parsed = writtenMarksSchema.safeParse({
    attemptId: String(formData.get("attemptId") ?? ""),
    marks: Number(formData.get("marks")),
    maximum: Number(formData.get("maximum")),
    reason: String(formData.get("reason") ?? ""),
  });
  if (!parsed.success) throw new Error("Invalid written marks");
  if (!validateWrittenMarks(parsed.data.marks, parsed.data.maximum)) {
    throw new Error("Written mark is outside the configured maximum");
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const attempt = await client.query(
      `SELECT ea.id,ea.exam_id,ea.branch_id,ea.written_marks,ea.status,e.course_id
       FROM exam_attempts ea JOIN exams e ON e.id=ea.exam_id
       WHERE ea.id=$1`,
      [parsed.data.attemptId],
    );
    if (!attempt.rows[0]) throw new Error("Attempt not found");
    if (attempt.rows[0].status === "graded") {
      throw new Error("Finalized written marks cannot be overwritten");
    }
    await requireTeacherContext(
      teacherId,
      String(attempt.rows[0].branch_id),
      String(attempt.rows[0].course_id),
    );
    await client.query(
      `INSERT INTO written_mark_audit(attempt_id,prior_marks,new_marks,changed_by,reason)
       VALUES($1,$2,$3,$4,$5)`,
      [parsed.data.attemptId, attempt.rows[0].written_marks, parsed.data.marks, teacherId, parsed.data.reason],
    );
    await client.query(
      `UPDATE exam_attempts SET written_marks=$1 WHERE id=$2`,
      [parsed.data.marks, parsed.data.attemptId],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  revalidatePath("/teacher/marks");
}

export async function createMasterClass(formData: FormData): Promise<void> {
  const teacherId = await requireTeacher();
  const branchId = String(formData.get("branchId") ?? "");
  const courseId = String(formData.get("courseId") ?? "");
  const batchId = String(formData.get("batchId") ?? "");
  await requireTeacherContext(teacherId, branchId, courseId);
  const title = String(formData.get("title") ?? "").trim();
  const videoUrl = String(formData.get("videoUrl") ?? "");
  let url: URL;
  try {
    url = new URL(videoUrl);
  } catch {
    throw new Error("Invalid Master Class URL");
  }
  if (url.protocol !== "https:" || !title) throw new Error("Invalid Master Class metadata");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (batchId) {
      const batch = await client.query(
        `SELECT b.id
         FROM batches b
         JOIN course_subject cs ON cs.subject_id=b.subject_id
         WHERE b.id=$1 AND b.branch_id=$2 AND cs.course_id=$3`,
        [batchId, branchId, courseId],
      );
      if (!batch.rows[0]) throw new Error("Out-of-scope batch");
    }
    const masterClass = await client.query(
      `INSERT INTO master_classes(title,video_url,status,created_by,course_id,batch_id)
       VALUES($1,$2,'draft',$3,$4,$5) RETURNING id`,
      [title, videoUrl, teacherId, courseId, batchId || null],
    );
    await client.query(
      `INSERT INTO master_class_course(master_class_id,course_id)
       VALUES($1,$2) ON CONFLICT DO NOTHING`,
      [masterClass.rows[0].id, courseId],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  revalidatePath("/teacher/master-classes");
}

export async function updateMasterClass(formData: FormData): Promise<void> {
  const teacherId = await requireTeacher();
  const masterClassId = String(formData.get("masterClassId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const videoUrl = String(formData.get("videoUrl") ?? "");
  let url: URL;
  try { url = new URL(videoUrl); } catch { throw new Error("Invalid Master Class URL"); }
  if (!title || url.protocol !== "https:") throw new Error("Invalid Master Class metadata");
  const result = await pool.query(
    `
      UPDATE master_classes mc
      SET title=$1,video_url=$2
      FROM teacher_assignments ta
      WHERE mc.id=$3
        AND mc.created_by=$4
        AND mc.course_id=ta.course_id
        AND ta.teacher_id=$4
        AND ta.deleted_at IS NULL
        AND ta.valid_from<=current_date
        AND (ta.valid_to IS NULL OR ta.valid_to>=current_date)
      RETURNING mc.id
    `,
    [title, videoUrl, masterClassId, teacherId],
  );
  if (result.rowCount !== 1) throw new Error("Master Class not found or out of scope");
  revalidatePath("/teacher/master-classes");
}

export async function replyToThread(formData: FormData): Promise<void> {
  const teacherId = await requireTeacher();
  const parsed = replySchema.safeParse({
    contextId: String(formData.get("threadId") ?? ""),
    bodyMd: String(formData.get("bodyMd") ?? ""),
  });
  if (!parsed.success) throw new Error("Invalid Q&A reply");
  const bodyMd = sanitizeMarkdown(parsed.data.bodyMd);
  const result = await pool.query(
    `
      INSERT INTO qa_messages(thread_id,author_id,body_md)
      SELECT q.id,$1,$2
      FROM qa_threads q
      JOIN teacher_assignments ta ON ta.course_id=q.course_id
        AND ta.teacher_id=$1 AND ta.deleted_at IS NULL
        AND ta.valid_from<=current_date
        AND (ta.valid_to IS NULL OR ta.valid_to>=current_date)
      WHERE q.id=$3
    `,
    [teacherId, bodyMd, parsed.data.contextId],
  );
  if (result.rowCount !== 1) throw new Error("Q&A thread not found or out of scope");
  revalidatePath("/teacher/qa");
}

export async function getScopedQaThreads(): Promise<Array<{ id: string; title: string; status: string }>> {
  const teacherId = await requireTeacher();
  const result = await pool.query(
    `
      SELECT DISTINCT q.id::text,q.title,q.status
      FROM qa_threads q
      JOIN teacher_assignments ta
        ON ta.course_id=q.course_id
       AND ta.teacher_id=$1
       AND ta.deleted_at IS NULL
       AND ta.valid_from<=current_date
       AND (ta.valid_to IS NULL OR ta.valid_to>=current_date)
      ORDER BY 1
    `,
    [teacherId],
  );
  return result.rows.map(row => ({ id: row.id, title: row.title, status: row.status }));
}

export async function replyToInquiry(formData: FormData): Promise<void> {
  const teacherId = await requireTeacher();
  const parsed = replySchema.safeParse({
    contextId: String(formData.get("inquiryId") ?? ""),
    bodyMd: String(formData.get("bodyMd") ?? ""),
  });
  if (!parsed.success) throw new Error("Invalid inquiry reply");
  const bodyMd = sanitizeMarkdown(parsed.data.bodyMd);
  const result = await pool.query(
    `
      INSERT INTO inquiry_messages(inquiry_id,author_id,body_md)
      SELECT ti.id,$1,$2
      FROM teacher_inquiries ti
      WHERE ti.id=$3
    `,
    [teacherId, bodyMd, parsed.data.contextId],
  );
  if (result.rowCount !== 1) throw new Error("Inquiry not found or out of scope");
  revalidatePath("/teacher/inquiries");
}

export async function getPiiFreeTeacherInquiries(): Promise<Array<{
  id: string;
  studentId: string | null;
  subject: string | null;
  bodyMd: string | null;
  status: string;
}>> {
  await requireTeacher();
  const result = await pool.query(
    `
      SELECT id::text,student_id::text,subject,body_md,status
      FROM teacher_inquiries
      ORDER BY id
    `,
  );
  return result.rows.map(row => ({
    id: row.id,
    studentId: row.student_id,
    subject: row.subject,
    bodyMd: row.body_md,
    status: row.status,
  }));
}
