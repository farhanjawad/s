ALTER TABLE academic_sessions
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by text REFERENCES users(id);

ALTER TABLE academic_sessions
  DROP CONSTRAINT IF EXISTS academic_sessions_valid_range,
  ADD CONSTRAINT academic_sessions_valid_range CHECK (ends_on >= starts_on);

CREATE UNIQUE INDEX IF NOT EXISTS academic_sessions_one_active
  ON academic_sessions ((1))
  WHERE is_active;

CREATE TABLE IF NOT EXISTS academic_session_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id bigint,
  actor_id text REFERENCES users(id),
  action text NOT NULL CHECK (action IN ('insert', 'update', 'delete')),
  changed_fields jsonb NOT NULL DEFAULT '{}'::jsonb,
  previous_values jsonb,
  new_values jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION set_academic_session_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS academic_sessions_set_updated_at ON academic_sessions;
CREATE TRIGGER academic_sessions_set_updated_at
BEFORE UPDATE ON academic_sessions
FOR EACH ROW EXECUTE FUNCTION set_academic_session_updated_at();

CREATE OR REPLACE FUNCTION audit_academic_session()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  actor text;
  changed jsonb;
BEGIN
  actor := NULLIF(current_setting('app.actor_id', true), '');
  IF TG_OP = 'DELETE' THEN
    INSERT INTO academic_session_audit (
      session_id, actor_id, action, changed_fields, previous_values, new_values
    ) VALUES (
      OLD.id, actor, 'delete', '{}'::jsonb, to_jsonb(OLD), NULL
    );
    RETURN OLD;
  END IF;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO academic_session_audit (
      session_id, actor_id, action, changed_fields, previous_values, new_values
    ) VALUES (
      NEW.id, actor, 'insert', '{}'::jsonb, NULL, to_jsonb(NEW)
    );
    RETURN NEW;
  END IF;

  SELECT COALESCE(jsonb_object_agg(n.key, n.value), '{}'::jsonb)
  INTO changed
  FROM jsonb_each(to_jsonb(NEW)) n
  JOIN jsonb_each(to_jsonb(OLD)) o USING (key)
  WHERE n.value IS DISTINCT FROM o.value;

  INSERT INTO academic_session_audit (
    session_id, actor_id, action, changed_fields, previous_values, new_values
  ) VALUES (
    NEW.id, actor, 'update', changed, to_jsonb(OLD), to_jsonb(NEW)
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS academic_sessions_audit_insert ON academic_sessions;
CREATE TRIGGER academic_sessions_audit_insert
AFTER INSERT ON academic_sessions
FOR EACH ROW EXECUTE FUNCTION audit_academic_session();

DROP TRIGGER IF EXISTS academic_sessions_audit_update ON academic_sessions;
CREATE TRIGGER academic_sessions_audit_update
AFTER UPDATE ON academic_sessions
FOR EACH ROW EXECUTE FUNCTION audit_academic_session();

DROP TRIGGER IF EXISTS academic_sessions_audit_delete ON academic_sessions;
CREATE TRIGGER academic_sessions_audit_delete
AFTER DELETE ON academic_sessions
FOR EACH ROW EXECUTE FUNCTION audit_academic_session();
