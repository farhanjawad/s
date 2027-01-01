ALTER TABLE branches
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS deactivated_at timestamptz,
  ADD COLUMN IF NOT EXISTS deactivated_by text REFERENCES users(id);

CREATE TABLE IF NOT EXISTS branch_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  branch_id bigint,
  actor_id text REFERENCES users(id),
  action text NOT NULL CHECK (action IN ('insert', 'update', 'delete')),
  changed_fields jsonb NOT NULL DEFAULT '{}'::jsonb,
  previous_values jsonb,
  new_values jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION set_branch_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS branches_set_updated_at ON branches;
CREATE TRIGGER branches_set_updated_at
BEFORE UPDATE ON branches
FOR EACH ROW EXECUTE FUNCTION set_branch_updated_at();

CREATE OR REPLACE FUNCTION audit_branch()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  actor text;
  changed jsonb;
BEGIN
  actor := NULLIF(current_setting('app.actor_id', true), '');
  IF TG_OP = 'DELETE' THEN
    INSERT INTO branch_audit(branch_id, actor_id, action, changed_fields, previous_values, new_values)
    VALUES(OLD.id, actor, 'delete', '{}'::jsonb, to_jsonb(OLD), NULL);
    RETURN OLD;
  END IF;
  IF TG_OP = 'INSERT' THEN
    INSERT INTO branch_audit(branch_id, actor_id, action, changed_fields, previous_values, new_values)
    VALUES(NEW.id, actor, 'insert', '{}'::jsonb, NULL, to_jsonb(NEW));
    RETURN NEW;
  END IF;
  SELECT COALESCE(jsonb_object_agg(n.key, n.value), '{}'::jsonb)
  INTO changed
  FROM jsonb_each(to_jsonb(NEW)) n
  JOIN jsonb_each(to_jsonb(OLD)) o USING(key)
  WHERE n.value IS DISTINCT FROM o.value;
  INSERT INTO branch_audit(branch_id, actor_id, action, changed_fields, previous_values, new_values)
  VALUES(NEW.id, actor, 'update', changed, to_jsonb(OLD), to_jsonb(NEW));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS branches_audit_insert ON branches;
CREATE TRIGGER branches_audit_insert
AFTER INSERT ON branches
FOR EACH ROW EXECUTE FUNCTION audit_branch();

DROP TRIGGER IF EXISTS branches_audit_update ON branches;
CREATE TRIGGER branches_audit_update
AFTER UPDATE ON branches
FOR EACH ROW EXECUTE FUNCTION audit_branch();

DROP TRIGGER IF EXISTS branches_audit_delete ON branches;
CREATE TRIGGER branches_audit_delete
AFTER DELETE ON branches
FOR EACH ROW EXECUTE FUNCTION audit_branch();
