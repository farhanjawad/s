"use server";

import type { PoolClient } from "pg";
import { Pool } from "pg";
import { auth } from "../auth/server";
import { hasSurfaceRole } from "./access";
import { getConsolePrincipal } from "./principal";
import { validateBundleSubjects, validateCourseInput } from "./courseCatalog";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

export type CourseRecord = {
  id: string;
  academic_session_id: string;
  name: string;
  type: "program" | "subject" | "bundle";
  base_fee: string;
  is_active: boolean;
};

export type SubjectRecord = { id: string; name: string; is_active: boolean };
export type SessionOption = { id: string; name: string };
export type CourseSubjectRecord = { course_id: string; subject_id: string; subject_name: string };

async function requireAdmin(): Promise<void> {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const principal = await getConsolePrincipal(session.user.id);
  if (!hasSurfaceRole(principal, "admin")) throw new Error("Forbidden");
}

async function transaction<T>(operation: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await operation(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function getCourseCatalog(): Promise<{
  courses: CourseRecord[];
  subjects: SubjectRecord[];
  sessions: SessionOption[];
  courseSubjects: CourseSubjectRecord[];
}> {
  await requireAdmin();
  const [courses, subjects, sessions, courseSubjects] = await Promise.all([
    pool.query("SELECT id::text,academic_session_id::text,name,type,base_fee::text,is_active FROM courses ORDER BY name"),
    pool.query("SELECT id::text,name,is_active FROM subjects ORDER BY name"),
    pool.query("SELECT id::text,name FROM academic_sessions ORDER BY starts_on DESC,name"),
    pool.query(`
      SELECT cs.course_id::text,cs.subject_id::text,s.name AS subject_name
      FROM course_subject cs JOIN subjects s ON s.id=cs.subject_id
      ORDER BY cs.course_id,s.name
    `),
  ]);
  return {
    courses: courses.rows as CourseRecord[],
    subjects: subjects.rows as SubjectRecord[],
    sessions: sessions.rows as SessionOption[],
    courseSubjects: courseSubjects.rows as CourseSubjectRecord[],
  };
}

export async function createSubject(formData: FormData): Promise<void> {
  await requireAdmin();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("Subject name is required");
  await pool.query("INSERT INTO subjects(name) VALUES($1)", [name]);
}

export async function createCourse(formData: FormData): Promise<void> {
  await requireAdmin();
  const input = {
    name: String(formData.get("name") ?? ""),
    type: String(formData.get("type") ?? "") as "program" | "subject" | "bundle",
    academicSessionId: String(formData.get("academic_session_id") ?? ""),
    baseFee: String(formData.get("base_fee") ?? "0"),
  };
  const error = validateCourseInput(input);
  if (error) throw new Error(error);
  const subjectIds = formData.getAll("subject_ids").map(String);
  if (input.type === "bundle") {
    const subjectError = validateBundleSubjects(subjectIds);
    if (subjectError) throw new Error(subjectError);
  }
  await transaction(async client => {
    const course = await client.query(
      "INSERT INTO courses(academic_session_id,name,type,base_fee) VALUES($1,$2,$3,$4) RETURNING id",
      [input.academicSessionId, input.name.trim(), input.type, input.baseFee],
    );
    if (input.type === "bundle") {
      for (const subjectId of subjectIds) {
        await client.query("INSERT INTO course_subject(course_id,subject_id) VALUES($1,$2)", [course.rows[0].id, subjectId]);
      }
    } else if (input.type === "subject" && subjectIds.length === 1) {
      await client.query("INSERT INTO course_subject(course_id,subject_id) VALUES($1,$2)", [course.rows[0].id, subjectIds[0]]);
    }
  });
}

export async function updateCourse(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const input = {
    name: String(formData.get("name") ?? ""),
    type: String(formData.get("type") ?? "") as "program" | "subject" | "bundle",
    academicSessionId: String(formData.get("academic_session_id") ?? ""),
    baseFee: String(formData.get("base_fee") ?? "0"),
  };
  const error = validateCourseInput(input);
  if (error) throw new Error(error);
  await pool.query(
    "UPDATE courses SET academic_session_id=$1,name=$2,type=$3,base_fee=$4 WHERE id=$5",
    [input.academicSessionId, input.name.trim(), input.type, input.baseFee, id],
  );
}

export async function addConstituentSubject(formData: FormData): Promise<void> {
  await requireAdmin();
  const courseId = String(formData.get("course_id") ?? "");
  const subjectId = String(formData.get("subject_id") ?? "");
  await pool.query("INSERT INTO course_subject(course_id,subject_id) VALUES($1,$2)", [courseId, subjectId]);
}

export async function removeConstituentSubject(formData: FormData): Promise<void> {
  await requireAdmin();
  const courseId = String(formData.get("course_id") ?? "");
  const subjectId = String(formData.get("subject_id") ?? "");
  await pool.query("DELETE FROM course_subject WHERE course_id=$1 AND subject_id=$2", [courseId, subjectId]);
}
