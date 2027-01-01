-- Phase 4: portal-owned attempt state and exactly-once finalization.
ALTER TABLE exam_attempts
  ADD COLUMN IF NOT EXISTS active_session_id text,
  ADD COLUMN IF NOT EXISTS finalization_source text,
  ADD COLUMN IF NOT EXISTS finalization_event_key text;

CREATE UNIQUE INDEX IF NOT EXISTS exam_attempt_active_session_singleton
  ON exam_attempts(exam_id, student_id)
  WHERE status = 'in_progress'
    AND active_session_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS exam_attempt_finalization_event_unique
  ON exam_attempts(finalization_event_key)
  WHERE finalization_event_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS exam_attempt_deadline_lookup
  ON exam_attempts(status, deadline_at)
  WHERE status = 'in_progress';

CREATE INDEX IF NOT EXISTS exam_attempt_answer_autosave_lookup
  ON exam_attempt_answers(exam_attempt_id, exam_set_question_id);
