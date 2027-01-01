CREATE TABLE IF NOT EXISTS admission_lead_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lead_id bigint,
  actor_id text REFERENCES users(id),
  action text NOT NULL CHECK (action IN ('insert','update','delete')),
  changed_fields jsonb NOT NULL DEFAULT '{}'::jsonb,
  previous_values jsonb,
  new_values jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION audit_admission_lead()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE actor text; changed jsonb;
BEGIN
  actor := NULLIF(current_setting('app.actor_id', true), '');
  IF TG_OP='DELETE' THEN
    INSERT INTO admission_lead_audit(lead_id,actor_id,action,changed_fields,previous_values,new_values)
    VALUES(OLD.id,actor,'delete','{}'::jsonb,to_jsonb(OLD),NULL);
    RETURN OLD;
  END IF;
  IF TG_OP='INSERT' THEN
    INSERT INTO admission_lead_audit(lead_id,actor_id,action,changed_fields,previous_values,new_values)
    VALUES(NEW.id,actor,'insert','{}'::jsonb,NULL,to_jsonb(NEW));
    RETURN NEW;
  END IF;
  SELECT COALESCE(jsonb_object_agg(n.key,n.value),'{}'::jsonb) INTO changed
  FROM jsonb_each(to_jsonb(NEW)) n JOIN jsonb_each(to_jsonb(OLD)) o USING(key)
  WHERE n.value IS DISTINCT FROM o.value;
  INSERT INTO admission_lead_audit(lead_id,actor_id,action,changed_fields,previous_values,new_values)
  VALUES(NEW.id,actor,'update',changed,to_jsonb(OLD),to_jsonb(NEW));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS admission_leads_audit_insert ON admission_leads;
CREATE TRIGGER admission_leads_audit_insert AFTER INSERT ON admission_leads FOR EACH ROW EXECUTE FUNCTION audit_admission_lead();
DROP TRIGGER IF EXISTS admission_leads_audit_update ON admission_leads;
CREATE TRIGGER admission_leads_audit_update AFTER UPDATE ON admission_leads FOR EACH ROW EXECUTE FUNCTION audit_admission_lead();
DROP TRIGGER IF EXISTS admission_leads_audit_delete ON admission_leads;
CREATE TRIGGER admission_leads_audit_delete AFTER DELETE ON admission_leads FOR EACH ROW EXECUTE FUNCTION audit_admission_lead();
