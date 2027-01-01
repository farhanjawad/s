DROP INDEX IF EXISTS enrollment_batches_one_active_subject;
CREATE UNIQUE INDEX enrollment_batches_one_active_batch_subject
  ON enrollment_batches(enrollment_id,batch_id,subject_id)
  WHERE status='active';
