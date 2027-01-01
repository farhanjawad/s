CREATE TABLE IF NOT EXISTS guardian_student_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  guardian_id bigint,
  student_id bigint,
  actor_id text REFERENCES users(id),
  action text NOT NULL CHECK (action IN ('insert','update','delete')),
  changed_fields jsonb NOT NULL DEFAULT '{}'::jsonb,
  previous_values jsonb,
  new_values jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION audit_guardian_student()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE actor text; changed jsonb;
BEGIN
  actor := NULLIF(current_setting('app.actor_id', true), '');
  IF TG_OP='DELETE' THEN
    INSERT INTO guardian_student_audit(guardian_id,student_id,actor_id,action,changed_fields,previous_values,new_values)
    VALUES(OLD.guardian_id,OLD.student_id,actor,'delete','{}'::jsonb,to_jsonb(OLD),NULL);
    RETURN OLD;
  END IF;
  IF TG_OP='INSERT' THEN
    INSERT INTO guardian_student_audit(guardian_id,student_id,actor_id,action,changed_fields,previous_values,new_values)
    VALUES(NEW.guardian_id,NEW.student_id,actor,'insert','{}'::jsonb,NULL,to_jsonb(NEW));
    RETURN NEW;
  END IF;
  SELECT COALESCE(jsonb_object_agg(n.key,n.value),'{}'::jsonb) INTO changed
  FROM jsonb_each(to_jsonb(NEW)) n JOIN jsonb_each(to_jsonb(OLD)) o USING(key)
  WHERE n.value IS DISTINCT FROM o.value;
  INSERT INTO guardian_student_audit(guardian_id,student_id,actor_id,action,changed_fields,previous_values,new_values)
  VALUES(NEW.guardian_id,NEW.student_id,actor,'update',changed,to_jsonb(OLD),to_jsonb(NEW));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guardian_student_audit_insert ON guardian_student;
CREATE TRIGGER guardian_student_audit_insert AFTER INSERT ON guardian_student FOR EACH ROW EXECUTE FUNCTION audit_guardian_student();
DROP TRIGGER IF EXISTS guardian_student_audit_update ON guardian_student;
CREATE TRIGGER guardian_student_audit_update AFTER UPDATE ON guardian_student FOR EACH ROW EXECUTE FUNCTION audit_guardian_student();
DROP TRIGGER IF EXISTS guardian_student_audit_delete ON guardian_student;
CREATE TRIGGER guardian_student_audit_delete AFTER DELETE ON guardian_student FOR EACH ROW EXECUTE FUNCTION audit_guardian_student();
