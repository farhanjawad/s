ALTER TABLE class_schedules
  ADD CONSTRAINT class_schedules_teacher_no_overlap
  EXCLUDE USING gist (
    teacher_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  )
  WHERE (status <> 'cancelled' AND deleted_at IS NULL AND teacher_id IS NOT NULL);

ALTER TABLE class_schedules
  ADD CONSTRAINT class_schedules_batch_no_overlap
  EXCLUDE USING gist (
    batch_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  )
  WHERE (status <> 'cancelled' AND deleted_at IS NULL);

ALTER TABLE teacher_assignments
  ADD CONSTRAINT teacher_assignments_no_overlap
  EXCLUDE USING gist (
    teacher_id WITH =,
    branch_id WITH =,
    course_id WITH =,
    COALESCE(subject_id, -1) WITH =,
    daterange(valid_from, valid_to, '[]') WITH &&
  )
  WHERE (deleted_at IS NULL);

CREATE OR REPLACE FUNCTION reject_student_payment_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'student_payments are append-only';
END;
$$;

CREATE TRIGGER student_payments_append_only
BEFORE UPDATE OR DELETE ON student_payments
FOR EACH ROW EXECUTE FUNCTION reject_student_payment_mutation();

CREATE OR REPLACE FUNCTION check_installment_sum()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  target_enrollment_id bigint;
  net_fee numeric(12,2);
  installment_sum numeric(12,2);
BEGIN
  IF TG_OP = 'DELETE' THEN
    target_enrollment_id := OLD.enrollment_id;
  ELSE
    target_enrollment_id := NEW.enrollment_id;
  END IF;

  IF TG_TABLE_NAME = 'enrollments' THEN
    target_enrollment_id := NEW.id;
  END IF;

  SELECT e.list_fee - e.discount_amount
  INTO net_fee
  FROM enrollments e
  WHERE e.id = target_enrollment_id;

  SELECT COALESCE(sum(i.amount), 0)
  INTO installment_sum
  FROM installments i
  WHERE i.enrollment_id = target_enrollment_id;

  IF installment_sum <> net_fee THEN
    RAISE EXCEPTION 'installment sum % does not equal enrollment net fee %',
      installment_sum, net_fee;
  END IF;
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER installments_sum_deferred
AFTER INSERT OR UPDATE OR DELETE ON installments
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION check_installment_sum();

CREATE CONSTRAINT TRIGGER enrollment_net_fee_sum_deferred
AFTER UPDATE OF list_fee, discount_amount ON enrollments
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION check_installment_sum();

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_role') THEN
    CREATE ROLE app_role NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'maintenance_role') THEN
    CREATE ROLE maintenance_role NOLOGIN;
  END IF;
END;
$$;

REVOKE UPDATE, DELETE ON student_payments FROM app_role;
GRANT SELECT, INSERT ON student_payments TO app_role;
GRANT USAGE ON SEQUENCE student_payments_id_seq TO app_role;
GRANT SELECT ON teacher_inquiries TO app_role;
GRANT SELECT, UPDATE, DELETE ON activity_log TO maintenance_role;
GRANT SELECT, UPDATE, DELETE ON omr_responses TO maintenance_role;
GRANT SELECT ON omr_scans TO maintenance_role;
GRANT USAGE ON SEQUENCE activity_log_id_seq TO maintenance_role;
