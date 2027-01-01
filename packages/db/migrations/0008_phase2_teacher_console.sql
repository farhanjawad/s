ALTER TABLE class_notes
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS published_at timestamptz,
  ADD COLUMN IF NOT EXISTS previous_published_id bigint REFERENCES class_notes(id);

ALTER TABLE question_reports
  ADD COLUMN IF NOT EXISTS outcome_note text,
  ADD COLUMN IF NOT EXISTS dismissed_at timestamptz;

ALTER TABLE master_classes
  ADD COLUMN IF NOT EXISTS created_by text REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS course_id bigint REFERENCES courses(id),
  ADD COLUMN IF NOT EXISTS batch_id bigint REFERENCES batches(id);

ALTER TABLE qa_messages
  ADD COLUMN IF NOT EXISTS updated_at timestamptz;

ALTER TABLE inquiry_messages
  ADD COLUMN IF NOT EXISTS updated_at timestamptz;

CREATE TABLE IF NOT EXISTS written_mark_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  attempt_id bigint NOT NULL REFERENCES exam_attempts(id),
  prior_marks numeric(12,2),
  new_marks numeric(12,2) NOT NULL,
  changed_by text NOT NULL REFERENCES users(id),
  reason text NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS teacher_assignment_transfers (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  original_assignment_id bigint NOT NULL REFERENCES teacher_assignments(id),
  new_assignment_id bigint NOT NULL REFERENCES teacher_assignments(id),
  transferred_by text REFERENCES users(id),
  transferred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS teacher_assignments_active_lookup
  ON teacher_assignments (teacher_id, branch_id, course_id, subject_id, valid_from, valid_to)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS question_reports_scope_lookup
  ON question_reports (question_id, status);
CREATE INDEX IF NOT EXISTS exam_attempts_written_lookup
  ON exam_attempts (exam_id, branch_id, status);
CREATE INDEX IF NOT EXISTS qa_threads_course_lookup
  ON qa_threads (course_id, subject_id, status);

CREATE OR REPLACE VIEW teacher_inquiries AS
SELECT i.id,
       i.student_id,
       i.subject,
       i.body_md,
       i.status,
       i.created_at
FROM inquiries i;
