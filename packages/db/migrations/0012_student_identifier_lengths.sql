BEGIN;

DO $$
DECLARE
  invalid_count bigint;
BEGIN
  SELECT count(*)
  INTO invalid_count
  FROM students
  WHERE registration_no !~ '^[0-9]{10}$'
     OR roll_no !~ '^[0-9]{6}$';

  IF invalid_count > 0 THEN
    RAISE EXCEPTION
      'Cannot enforce student identifier lengths: % student rows require reissuance first',
      invalid_count;
  END IF;
END
$$;

ALTER TABLE students
  DROP CONSTRAINT IF EXISTS students_registration_no_check,
  ADD CONSTRAINT students_registration_no_exact_length_check
    CHECK (registration_no ~ '^[0-9]{10}$'),
  ADD CONSTRAINT students_roll_no_exact_length_check
    CHECK (roll_no ~ '^[0-9]{6}$');

COMMIT;
