CREATE TABLE IF NOT EXISTS internal_user_profiles (
  auth_user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  employee_code text UNIQUE,
  display_name text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO internal_user_profiles(auth_user_id, display_name, is_active)
SELECT DISTINCT u.id, u.name, u.is_active
FROM users u
JOIN user_roles ur ON ur.user_id = u.id
ON CONFLICT (auth_user_id) DO NOTHING;

CREATE TABLE IF NOT EXISTS student_auth (
  student_id bigint PRIMARY KEY REFERENCES students(id) ON DELETE CASCADE,
  password_hash text,
  pin_hash text,
  is_temporary_pin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS guardian_auth (
  guardian_id bigint PRIMARY KEY REFERENCES guardians(id) ON DELETE CASCADE,
  password_hash text NOT NULL,
  is_temporary_password boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS student_auth_single_profile
  ON student_auth(student_id);
CREATE UNIQUE INDEX IF NOT EXISTS guardian_auth_single_profile
  ON guardian_auth(guardian_id);
