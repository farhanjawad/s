ALTER TABLE expenses
  ADD COLUMN IF NOT EXISTS expense_date date,
  ADD COLUMN IF NOT EXISTS submitted_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS approval_reason text;

UPDATE expenses
SET expense_date=COALESCE(expense_date,paid_at::date,CURRENT_DATE),
    status=CASE WHEN approved_by IS NOT NULL THEN 'approved' ELSE status END
WHERE expense_date IS NULL OR (approved_by IS NOT NULL AND status='pending');

ALTER TABLE expenses
  ALTER COLUMN expense_date SET DEFAULT CURRENT_DATE,
  ALTER COLUMN expense_date SET NOT NULL;

CREATE TABLE IF NOT EXISTS expense_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  expense_id bigint NOT NULL REFERENCES expenses(id),
  actor_id text REFERENCES users(id),
  action text NOT NULL,
  reason text,
  previous_values jsonb,
  new_values jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE honorarium_payouts
  ADD COLUMN IF NOT EXISTS drafted_by text REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS drafted_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS approval_reason text;

ALTER TABLE honorarium_lines
  ADD COLUMN IF NOT EXISTS rate_snapshot numeric(12,2),
  ADD COLUMN IF NOT EXISTS billable_minutes integer;

UPDATE honorarium_lines hl
SET rate_snapshot=COALESCE(hl.rate_snapshot,cs.rate_snapshot,hl.amount),
    billable_minutes=COALESCE(hl.billable_minutes,cs.billable_minutes,0)
FROM class_schedules cs
WHERE cs.id=hl.class_schedule_id
  AND (hl.rate_snapshot IS NULL OR hl.billable_minutes IS NULL);

ALTER TABLE honorarium_lines
  ALTER COLUMN rate_snapshot SET DEFAULT 0,
  ALTER COLUMN rate_snapshot SET NOT NULL,
  ALTER COLUMN billable_minutes SET DEFAULT 0,
  ALTER COLUMN billable_minutes SET NOT NULL;

CREATE TABLE IF NOT EXISTS honorarium_payout_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  payout_id bigint NOT NULL REFERENCES honorarium_payouts(id),
  actor_id text REFERENCES users(id),
  action text NOT NULL,
  reason text,
  previous_values jsonb,
  new_values jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE announcements
  ADD COLUMN IF NOT EXISTS removed_at timestamptz,
  ADD COLUMN IF NOT EXISTS removed_by text REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS announcement_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  announcement_id bigint NOT NULL REFERENCES announcements(id),
  actor_id text REFERENCES users(id),
  action text NOT NULL,
  reason text,
  previous_values jsonb,
  new_values jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
