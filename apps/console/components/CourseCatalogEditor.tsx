"use client";

import {
  addConstituentSubject,
  createCourse,
  createSubject,
  removeConstituentSubject,
  updateCourse,
  type CourseRecord,
  type CourseSubjectRecord,
  type SessionOption,
  type SubjectRecord,
} from "../lib/console/courseActions";

export function CourseCatalogEditor({
  courses,
  subjects,
  sessions,
  courseSubjects,
}: {
  courses: CourseRecord[];
  subjects: SubjectRecord[];
  sessions: SessionOption[];
  courseSubjects: CourseSubjectRecord[];
}) {
  return (
    <section>
      <h2>Create subject</h2>
      <form action={createSubject}>
        <input name="name" required placeholder="Subject name" />
        <button type="submit">Create subject</button>
      </form>
      <h2>Create course / bundle</h2>
      <form action={createCourse} style={{ display: "grid", gap: "8px", maxWidth: "520px" }}>
        <input name="name" required placeholder="Course name" />
        <select name="type" required>
          <option value="program">Program</option>
          <option value="subject">Subject course</option>
          <option value="bundle">Bundle</option>
        </select>
        <select name="academic_session_id" required>
          {sessions.map(session => <option key={session.id} value={session.id}>{session.name}</option>)}
        </select>
        <input name="base_fee" type="number" min="0" step="0.01" defaultValue="0" required />
        <fieldset>
          <legend>Constituent subjects</legend>
          {subjects.map(subject => (
            <label key={subject.id} style={{ display: "block" }}>
              <input type="checkbox" name="subject_ids" value={subject.id} /> {subject.name}
            </label>
          ))}
        </fieldset>
        <button type="submit">Create course</button>
      </form>
      <h2>Courses</h2>
      {courses.map(course => (
        <article key={course.id} style={{ borderTop: "1px solid #ddd", paddingTop: "16px" }}>
          <h3>{course.name} ({course.type})</h3>
          <form action={updateCourse} style={{ display: "grid", gap: "8px", maxWidth: "520px" }}>
            <input type="hidden" name="id" value={course.id} />
            <input name="name" defaultValue={course.name} required />
            <select name="type" defaultValue={course.type}>
              <option value="program">Program</option>
              <option value="subject">Subject course</option>
              <option value="bundle">Bundle</option>
            </select>
            <select name="academic_session_id" defaultValue={course.academic_session_id}>
              {sessions.map(session => <option key={session.id} value={session.id}>{session.name}</option>)}
            </select>
            <input name="base_fee" type="number" min="0" step="0.01" defaultValue={course.base_fee} required />
            <button type="submit">Save course</button>
          </form>
          {course.type === "bundle" ? (
            <>
              <h4>Constituent subjects</h4>
              {courseSubjects.filter(item => item.course_id === course.id).map(item => (
                <form key={item.subject_id} action={removeConstituentSubject}>
                  <input type="hidden" name="course_id" value={course.id} />
                  <input type="hidden" name="subject_id" value={item.subject_id} />
                  <button type="submit">Remove {item.subject_name}</button>
                </form>
              ))}
              <form action={addConstituentSubject}>
                <input type="hidden" name="course_id" value={course.id} />
                <select name="subject_id" required>
                  {subjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
                </select>
                <button type="submit">Add constituent subject</button>
              </form>
            </>
          ) : null}
        </article>
      ))}
    </section>
  );
}
