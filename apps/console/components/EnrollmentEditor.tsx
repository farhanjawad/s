"use client";

import { createEnrollment, type CourseOption, type EnrollmentRecord, type StudentOption } from "../lib/console/enrollmentActions";

export function EnrollmentEditor({
  enrollments,
  students,
  courses,
}: {
  enrollments: EnrollmentRecord[];
  students: StudentOption[];
  courses: CourseOption[];
}) {
  return (
    <section>
      <h2>Create enrollment</h2>
      <form action={createEnrollment} style={{ display: "grid", gap: "8px", maxWidth: "520px" }}>
        <select name="student_id" required>{students.map(student => <option key={student.id} value={student.id}>{student.roll_no} — {student.registration_no}</option>)}</select>
        <select name="course_id" required>{courses.map(course => <option key={course.id} value={course.id}>{course.name} ({course.type}) — base {course.base_fee}</option>)}</select>
        <input name="branch_id" required placeholder="Dues branch ID" />
        <input name="list_fee" type="number" min="0" step="0.01" required placeholder="List fee snapshot" />
        <input name="discount_amount" type="number" min="0" step="0.01" defaultValue="0" />
        <input name="discount_reason" placeholder="Discount reason" />
        <button type="submit">Create enrollment</button>
      </form>
      <h2>Enrollments</h2>
      {enrollments.map(enrollment => (
        <article key={enrollment.id}>
          <p>Enrollment {enrollment.id} — student {enrollment.student_id} — course {enrollment.course_id} — {enrollment.status}</p>
          <p>List fee {enrollment.list_fee}; discount {enrollment.discount_amount}; reason {enrollment.discount_reason ?? "none"}; approved by {enrollment.discount_approved_by ?? "none"}</p>
        </article>
      ))}
    </section>
  );
}
