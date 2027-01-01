import { Pool } from "pg";

export type WeakTopic = { topicId: string; topicName: string; attemptCount: number; score: number };
export type Mistake = { attemptId: string; questionId: string; body: string; selectedLabels: string[] };
export type PracticeLink = { topicId: string; subjectId: string; eligible: boolean; href: string };

function createPool(): Pool {
  if (!process.env.DATABASE_POOLER_URL) throw new Error("DATABASE_POOLER_URL is required");
  return new Pool({ connectionString: process.env.DATABASE_POOLER_URL });
}

export async function getStudentWeakTopics(studentId: string): Promise<WeakTopic[]> {
  const pool = createPool();
  try {
    const result = await pool.query(`
      SELECT q.topic_id::text AS topic_id,
             COALESCE(t.name, 'General') AS topic_name,
             count(*)::int AS attempt_count,
             sum(CASE WHEN COALESCE(eaa.awarded_marks, 0) > 0 THEN 1 ELSE 0 END)::numeric
               / NULLIF(count(*), 0) AS score
      FROM exam_attempts ea
      JOIN exam_attempt_answers eaa ON eaa.exam_attempt_id = ea.id
      JOIN exam_set_questions esq ON esq.id = eaa.exam_set_question_id
      JOIN questions q ON q.id = esq.question_id
      JOIN exam_results er ON er.exam_attempt_id = ea.id
      JOIN exams e ON e.id = ea.exam_id
      LEFT JOIN topics t ON t.id = q.topic_id
      WHERE ea.student_id = $1
        AND e.status = 'published'
        AND er.published_at IS NOT NULL
        AND q.topic_id IS NOT NULL
      GROUP BY q.topic_id, t.name
      HAVING count(*) >= 3
      ORDER BY score ASC
      LIMIT 20
    `, [studentId]);
    return result.rows.map(row => ({
      topicId: row.topic_id,
      topicName: row.topic_name,
      attemptCount: row.attempt_count,
      score: Number(row.score),
    }));
  } finally {
    await pool.end();
  }
}

export async function getStudentMistakes(studentId: string): Promise<Mistake[]> {
  const pool = createPool();
  try {
    const result = await pool.query(`
      SELECT ea.id::text AS attempt_id,
             esq.question_id::text AS question_id,
             esq.snapshot,
             eaa.selected_labels
      FROM exam_attempt_answers eaa
      JOIN exam_attempts ea ON ea.id = eaa.exam_attempt_id
      JOIN exams e ON e.id = ea.exam_id
      JOIN exam_results er ON er.exam_attempt_id = ea.id
      JOIN exam_set_questions esq ON esq.id = eaa.exam_set_question_id
      WHERE ea.student_id = $1
        AND e.status = 'published'
        AND er.published_at IS NOT NULL
        AND COALESCE(eaa.awarded_marks, 0) <= 0
      ORDER BY er.published_at DESC
      LIMIT 30
    `, [studentId]);
    return result.rows.map(row => {
      const snapshot = row.snapshot && typeof row.snapshot === "object" ? row.snapshot as Record<string, unknown> : {};
      return {
        attemptId: row.attempt_id,
        questionId: row.question_id,
        body: typeof snapshot.body_md === "string" ? snapshot.body_md : "Released question context",
        selectedLabels: Array.isArray(row.selected_labels) ? row.selected_labels as string[] : [],
      };
    });
  } finally {
    await pool.end();
  }
}

export async function getPracticeLinks(studentId: string): Promise<PracticeLink[]> {
  const pool = createPool();
  try {
    const result = await pool.query(`
      WITH eligible_topics AS (
        SELECT q.topic_id,
               q.subject_id,
               count(*) AS attempt_count
        FROM exam_attempts ea
        JOIN exam_attempt_answers eaa ON eaa.exam_attempt_id = ea.id
        JOIN exam_set_questions esq ON esq.id = eaa.exam_set_question_id
        JOIN questions q ON q.id = esq.question_id
        JOIN exam_sets es ON es.id = esq.exam_set_id
        JOIN exams e ON e.id = ea.exam_id
        JOIN exam_results er ON er.exam_attempt_id = ea.id
        WHERE ea.student_id = $1
          AND q.topic_id IS NOT NULL
          AND e.status = 'published'
          AND er.published_at IS NOT NULL
          AND es.practice_released_at IS NOT NULL
          AND es.practice_released_at <= now()
        GROUP BY q.topic_id, q.subject_id
        HAVING count(*) >= 3
      )
      SELECT topic_id::text AS topic_id,
             subject_id::text AS subject_id
      FROM eligible_topics
      LIMIT 20
    `, [studentId]);
    return result.rows.map(row => ({
      topicId: row.topic_id,
      subjectId: row.subject_id,
      eligible: true,
      href: `/practice/topic/${encodeURIComponent(row.topic_id)}`,
    }));
  } finally {
    await pool.end();
  }
}
