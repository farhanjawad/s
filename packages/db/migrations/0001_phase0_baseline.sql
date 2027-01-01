CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE branches (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  address text,
  phone text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE academic_sessions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL UNIQUE,
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id text PRIMARY KEY,
  name text,
  email citext UNIQUE,
  email_verified_at timestamptz,
  image text,
  phone text UNIQUE,
  phone_verified_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  notification_prefs jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  token text NOT NULL UNIQUE,
  ip_address text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE accounts (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_id text NOT NULL,
  provider_id text NOT NULL,
  password text,
  access_token text,
  refresh_token text,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(provider_id, account_id)
);

CREATE TABLE verifications (
  id text PRIMARY KEY,
  identifier text NOT NULL,
  value text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE roles (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL UNIQUE);
CREATE TABLE permissions (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL UNIQUE);
CREATE TABLE user_roles (user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE, role_id bigint NOT NULL REFERENCES roles(id) ON DELETE CASCADE, PRIMARY KEY(user_id, role_id));
CREATE TABLE role_permissions (role_id bigint NOT NULL REFERENCES roles(id) ON DELETE CASCADE, permission_id bigint NOT NULL REFERENCES permissions(id) ON DELETE CASCADE, PRIMARY KEY(role_id, permission_id));
CREATE TABLE user_branches (user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE, branch_id bigint NOT NULL REFERENCES branches(id) ON DELETE CASCADE, is_primary boolean NOT NULL DEFAULT false, PRIMARY KEY(user_id, branch_id));

CREATE TABLE students (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id text UNIQUE REFERENCES users(id),
  roll_no text NOT NULL UNIQUE,
  registration_no text NOT NULL UNIQUE CHECK(char_length(registration_no) >= 8),
  pin_hash text,
  institution_name text,
  class_level text,
  academic_session_id bigint REFERENCES academic_sessions(id),
  home_branch_id bigint NOT NULL REFERENCES branches(id),
  status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','graduated','archived')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE guardians (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id text UNIQUE REFERENCES users(id), phone text NOT NULL UNIQUE, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE guardian_student (guardian_id bigint NOT NULL REFERENCES guardians(id) ON DELETE CASCADE, student_id bigint NOT NULL REFERENCES students(id) ON DELETE CASCADE, relation text, is_primary boolean NOT NULL DEFAULT false, can_view_fees boolean NOT NULL DEFAULT false, verified_by text REFERENCES users(id), verified_at timestamptz, PRIMARY KEY(guardian_id, student_id));

CREATE TABLE admission_leads (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  branch_id bigint NOT NULL REFERENCES branches(id),
  student_name text NOT NULL,
  guardian_phone text,
  institution_name text,
  class_level text,
  target_course_id bigint,
  source text NOT NULL CHECK(source IN ('walk_in','referral','facebook','phone')),
  follow_up_date date,
  status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','contacted','visited','converted','lost')),
  converted_student_id bigint REFERENCES students(id),
  notes text,
  assigned_to text REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE teacher_assignments (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  teacher_id text NOT NULL REFERENCES users(id),
  branch_id bigint NOT NULL REFERENCES branches(id),
  course_id bigint NOT NULL,
  subject_id bigint,
  rate_per_class numeric(12,2) NOT NULL,
  valid_from date NOT NULL,
  valid_to date,
  deleted_at timestamptz
);

CREATE TABLE courses (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  academic_session_id bigint NOT NULL REFERENCES academic_sessions(id),
  name text NOT NULL,
  type text NOT NULL CHECK(type IN ('program','subject','bundle')),
  base_fee numeric(12,2) NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true
);
CREATE TABLE subjects (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL, is_active boolean NOT NULL DEFAULT true);
CREATE TABLE course_subject (course_id bigint NOT NULL REFERENCES courses(id) ON DELETE CASCADE, subject_id bigint NOT NULL REFERENCES subjects(id) ON DELETE CASCADE, PRIMARY KEY(course_id, subject_id));
CREATE TABLE chapters (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, subject_id bigint NOT NULL REFERENCES subjects(id), name text NOT NULL);
CREATE TABLE topics (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, chapter_id bigint NOT NULL REFERENCES chapters(id), name text NOT NULL);

CREATE TABLE batches (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  branch_id bigint NOT NULL REFERENCES branches(id),
  subject_id bigint NOT NULL REFERENCES subjects(id),
  academic_session_id bigint NOT NULL REFERENCES academic_sessions(id),
  name text NOT NULL,
  days_of_week smallint[],
  default_start_time time,
  default_end_time time,
  starts_on date,
  ends_on date,
  is_active boolean NOT NULL DEFAULT true,
  UNIQUE(branch_id, subject_id, academic_session_id, name)
);

CREATE TABLE enrollments (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id bigint NOT NULL REFERENCES students(id),
  course_id bigint NOT NULL REFERENCES courses(id),
  branch_id bigint NOT NULL REFERENCES branches(id),
  status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','completed','dropped','transferred')),
  enrolled_on date NOT NULL DEFAULT current_date,
  list_fee numeric(12,2) NOT NULL,
  discount_amount numeric(12,2) NOT NULL DEFAULT 0,
  discount_reason text,
  discount_approved_by text REFERENCES users(id),
  overdue_access_override boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX enrollments_one_active_course ON enrollments(student_id, course_id) WHERE status = 'active';
CREATE TABLE enrollment_batches (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, enrollment_id bigint NOT NULL REFERENCES enrollments(id), batch_id bigint NOT NULL REFERENCES batches(id), subject_id bigint NOT NULL REFERENCES subjects(id), assigned_on date NOT NULL DEFAULT current_date, status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','transferred','completed')));
CREATE UNIQUE INDEX enrollment_batches_one_active_subject ON enrollment_batches(enrollment_id, subject_id) WHERE status = 'active';
CREATE TABLE batch_transfers (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, enrollment_id bigint NOT NULL REFERENCES enrollments(id), subject_id bigint NOT NULL REFERENCES subjects(id), from_batch_id bigint NOT NULL REFERENCES batches(id), to_batch_id bigint NOT NULL REFERENCES batches(id), transferred_on timestamptz NOT NULL DEFAULT now(), reason text, done_by text REFERENCES users(id), dues_moved boolean NOT NULL DEFAULT false);

CREATE TABLE class_schedules (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  batch_id bigint NOT NULL REFERENCES batches(id),
  branch_id bigint NOT NULL REFERENCES branches(id),
  subject_id bigint NOT NULL REFERENCES subjects(id),
  chapter_id bigint REFERENCES chapters(id),
  topic_id bigint REFERENCES topics(id),
  teacher_id text REFERENCES users(id),
  original_teacher_id text REFERENCES users(id),
  class_type text NOT NULL DEFAULT 'regular' CHECK(class_type IN ('regular','extra','makeup','revision')),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','taught','confirmed','cancelled')),
  taught_marked_by text REFERENCES users(id),
  taught_marked_at timestamptz,
  confirmed_by text REFERENCES users(id),
  confirmed_at timestamptz,
  rate_snapshot numeric(12,2),
  billable_minutes integer,
  deleted_at timestamptz
);
CREATE UNIQUE INDEX class_schedules_batch_start ON class_schedules(batch_id, starts_at) WHERE status <> 'cancelled' AND deleted_at IS NULL;
CREATE TABLE holidays (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, branch_id bigint REFERENCES branches(id), starts_on date NOT NULL, ends_on date NOT NULL, name text NOT NULL);
CREATE TABLE attendances (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, class_schedule_id bigint NOT NULL REFERENCES class_schedules(id), student_id bigint NOT NULL REFERENCES students(id), method text NOT NULL CHECK(method IN ('manual','scan')), recorded_at timestamptz NOT NULL DEFAULT now(), UNIQUE(class_schedule_id, student_id));
CREATE TABLE class_notes (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, class_schedule_id bigint NOT NULL REFERENCES class_schedules(id), body_md text, file_path text, status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published')), created_by text REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE study_materials (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, course_id bigint NOT NULL REFERENCES courses(id), subject_id bigint REFERENCES subjects(id), academic_session_id bigint NOT NULL REFERENCES academic_sessions(id), title text NOT NULL, material_type text NOT NULL CHECK(material_type IN ('lecture_sheet','question_bank','book')), published_on date);
CREATE TABLE material_distributions (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, material_id bigint NOT NULL REFERENCES study_materials(id), student_id bigint NOT NULL REFERENCES students(id), branch_id bigint NOT NULL REFERENCES branches(id), issued_by text REFERENCES users(id), issued_at timestamptz NOT NULL DEFAULT now(), UNIQUE(material_id, student_id));
CREATE TABLE announcements (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, branch_id bigint REFERENCES branches(id), course_id bigint REFERENCES courses(id), batch_id bigint REFERENCES batches(id), title text NOT NULL, body_md text, is_pinned boolean NOT NULL DEFAULT false, published_at timestamptz, expires_at timestamptz, created_by text REFERENCES users(id));

CREATE TABLE questions (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, subject_id bigint REFERENCES subjects(id), chapter_id bigint REFERENCES chapters(id), topic_id bigint REFERENCES topics(id), body_md text NOT NULL, status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','in_review','approved','archived')), version integer NOT NULL DEFAULT 1, created_by text REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE question_options (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, question_id bigint NOT NULL REFERENCES questions(id) ON DELETE CASCADE, label text NOT NULL, body_md text NOT NULL, is_correct boolean NOT NULL DEFAULT false);
CREATE TABLE question_media (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, question_id bigint NOT NULL REFERENCES questions(id) ON DELETE CASCADE, r2_path text NOT NULL, media_type text NOT NULL);
CREATE TABLE question_reports (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, question_id bigint NOT NULL REFERENCES questions(id), exam_id bigint, student_id bigint REFERENCES students(id), reason_type text NOT NULL CHECK(reason_type IN ('typo','wrong_key','unclear_diagram','out_of_syllabus')), note text, status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','resolved','dismissed')), resolved_by text REFERENCES users(id), resolved_at timestamptz);

CREATE TABLE exams (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  course_id bigint NOT NULL REFERENCES courses(id),
  branch_id bigint REFERENCES branches(id),
  title text NOT NULL,
  mode text NOT NULL CHECK(mode IN ('online','offline')),
  has_mcq boolean NOT NULL DEFAULT false,
  has_written boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','scheduled','live','closed','published')),
  starts_at timestamptz,
  ends_at timestamptz,
  duration_minutes integer,
  mcq_total_marks numeric(12,2),
  written_total_marks numeric(12,2),
  total_marks numeric(12,2),
  negative_mark_per_wrong numeric(12,2),
  ranking_scheduled_at timestamptz,
  results_published_at timestamptz
);
CREATE TABLE exam_sets (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, exam_id bigint NOT NULL REFERENCES exams(id), name text NOT NULL CHECK(name IN ('A','B','C','D')), is_selected boolean NOT NULL DEFAULT false, locked_at timestamptz, practice_released_at timestamptz, UNIQUE(exam_id, name));
CREATE UNIQUE INDEX exam_sets_one_selected ON exam_sets(exam_id) WHERE is_selected;
CREATE TABLE exam_set_questions (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, exam_set_id bigint NOT NULL REFERENCES exam_sets(id), question_id bigint NOT NULL REFERENCES questions(id), snapshot jsonb NOT NULL, position integer NOT NULL, UNIQUE(exam_set_id, question_id));
CREATE TABLE printed_papers (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, exam_id bigint NOT NULL REFERENCES exams(id), exam_set_id bigint NOT NULL REFERENCES exam_sets(id), serial_no text NOT NULL UNIQUE, shuffle_seed bigint NOT NULL, qr_token text NOT NULL UNIQUE, status text NOT NULL DEFAULT 'generated' CHECK(status IN ('generated','printed','voided','scanned')), printed_by text REFERENCES users(id), printed_at timestamptz, voided_by text REFERENCES users(id), voided_reason text, reprint_of_id bigint REFERENCES printed_papers(id));
CREATE TABLE omr_scans (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, exam_id bigint NOT NULL REFERENCES exams(id), printed_paper_id bigint REFERENCES printed_papers(id), student_id bigint REFERENCES students(id), detected_roll_no text, r2_webp_path text, scanned_at timestamptz NOT NULL DEFAULT now(), uploaded_by text REFERENCES users(id), status text NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','needs_review','accepted','rejected')), confidence numeric(6,4), reviewed_by text REFERENCES users(id), reviewed_at timestamptz);
CREATE UNIQUE INDEX omr_scans_accepted_student ON omr_scans(exam_id, student_id) WHERE status = 'accepted' AND student_id IS NOT NULL;
CREATE UNIQUE INDEX omr_scans_accepted_paper ON omr_scans(printed_paper_id) WHERE status = 'accepted' AND printed_paper_id IS NOT NULL;
CREATE TABLE omr_responses (omr_scan_id bigint NOT NULL REFERENCES omr_scans(id) ON DELETE CASCADE, exam_set_question_id bigint NOT NULL REFERENCES exam_set_questions(id), marked_labels text[], read_status text NOT NULL CHECK(read_status IN ('clear','blank','multiple','unclear')), PRIMARY KEY(omr_scan_id, exam_set_question_id));

CREATE TABLE exam_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  exam_id bigint NOT NULL REFERENCES exams(id),
  student_id bigint NOT NULL REFERENCES students(id),
  branch_id bigint NOT NULL REFERENCES branches(id),
  exam_set_id bigint REFERENCES exam_sets(id),
  printed_paper_id bigint REFERENCES printed_papers(id),
  source text NOT NULL CHECK(source IN ('online','omr','hybrid','import')),
  started_at timestamptz,
  deadline_at timestamptz,
  submitted_at timestamptz,
  status text NOT NULL DEFAULT 'in_progress' CHECK(status IN ('in_progress','submitted','auto_submitted','graded','absent')),
  submit_key text,
  session_token text,
  ip_address text,
  user_agent text,
  draft_answers jsonb,
  flagged_question_ids bigint[],
  mcq_marks numeric(12,2),
  written_marks numeric(12,2),
  obtained_marks numeric(12,2),
  positive_marks numeric(12,2),
  negative_marks_lost numeric(12,2),
  correct_count integer,
  wrong_count integer,
  unanswered_count integer,
  time_taken_seconds integer,
  UNIQUE(exam_id, student_id)
);
CREATE TABLE exam_attempt_answers (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, exam_attempt_id bigint NOT NULL REFERENCES exam_attempts(id), exam_set_question_id bigint NOT NULL REFERENCES exam_set_questions(id), selected_labels text[], written_answer text, is_flagged boolean NOT NULL DEFAULT false, awarded_marks numeric(12,2), UNIQUE(exam_attempt_id, exam_set_question_id));
CREATE TABLE exam_results (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, exam_attempt_id bigint NOT NULL UNIQUE REFERENCES exam_attempts(id), branch_rank integer, overall_rank integer, published_at timestamptz);
CREATE TABLE marks_imports (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, exam_id bigint NOT NULL REFERENCES exams(id), uploaded_by text REFERENCES users(id), file_path text, imported_at timestamptz NOT NULL DEFAULT now(), status text NOT NULL DEFAULT 'pending');
CREATE TABLE practice_attempts (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, student_id bigint NOT NULL REFERENCES students(id), subject_id bigint REFERENCES subjects(id), started_at timestamptz NOT NULL DEFAULT now(), submitted_at timestamptz, status text NOT NULL DEFAULT 'in_progress');
CREATE TABLE practice_attempt_answers (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, practice_attempt_id bigint NOT NULL REFERENCES practice_attempts(id), question_id bigint NOT NULL REFERENCES questions(id), selected_labels text[], awarded_marks numeric(12,2), UNIQUE(practice_attempt_id, question_id));

CREATE TABLE installments (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, enrollment_id bigint NOT NULL REFERENCES enrollments(id), seq integer NOT NULL, due_on date NOT NULL, amount numeric(12,2) NOT NULL, status text NOT NULL DEFAULT 'scheduled', UNIQUE(enrollment_id, seq));
CREATE TABLE student_payments (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, receipt_no text NOT NULL UNIQUE, enrollment_id bigint NOT NULL REFERENCES enrollments(id), branch_id bigint NOT NULL REFERENCES branches(id), amount numeric(12,2) NOT NULL, kind text NOT NULL CHECK(kind IN ('payment','reversal','correction_reversal')), reverses_payment_id bigint UNIQUE REFERENCES student_payments(id), method text NOT NULL CHECK(method IN ('cash','bkash','nagad','bank','other')), transaction_ref text, received_by text REFERENCES users(id), approved_by text REFERENCES users(id), paid_at timestamptz NOT NULL DEFAULT now(), note text);
CREATE TABLE expense_categories (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL UNIQUE);
CREATE TABLE expenses (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, branch_id bigint NOT NULL REFERENCES branches(id), category_id bigint NOT NULL REFERENCES expense_categories(id), amount numeric(12,2) NOT NULL, submitted_by text REFERENCES users(id), approved_by text REFERENCES users(id), paid_at timestamptz, note text, CHECK(approved_by IS DISTINCT FROM submitted_by));
CREATE TABLE honorarium_payouts (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, teacher_id text NOT NULL REFERENCES users(id), branch_id bigint NOT NULL REFERENCES branches(id), period_start date NOT NULL, period_end date NOT NULL, amount numeric(12,2) NOT NULL, status text NOT NULL DEFAULT 'draft', approved_by text REFERENCES users(id));
CREATE TABLE honorarium_lines (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, payout_id bigint NOT NULL REFERENCES honorarium_payouts(id), class_schedule_id bigint NOT NULL UNIQUE REFERENCES class_schedules(id), amount numeric(12,2) NOT NULL);

CREATE TABLE qa_threads (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, student_id bigint REFERENCES students(id), course_id bigint REFERENCES courses(id), subject_id bigint REFERENCES subjects(id), title text NOT NULL, status text NOT NULL DEFAULT 'open', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE qa_messages (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, thread_id bigint NOT NULL REFERENCES qa_threads(id), author_id text REFERENCES users(id), body_md text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE inquiries (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, guardian_id bigint REFERENCES guardians(id), student_id bigint REFERENCES students(id), subject text, body_md text, status text NOT NULL DEFAULT 'open', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE inquiry_messages (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, inquiry_id bigint NOT NULL REFERENCES inquiries(id), author_id text REFERENCES users(id), body_md text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE master_classes (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, title text NOT NULL, video_url text, starts_at timestamptz, ends_at timestamptz, status text NOT NULL DEFAULT 'draft');
CREATE TABLE master_class_course (master_class_id bigint NOT NULL REFERENCES master_classes(id) ON DELETE CASCADE, course_id bigint NOT NULL REFERENCES courses(id) ON DELETE CASCADE, PRIMARY KEY(master_class_id, course_id));
CREATE TABLE settings (key text PRIMARY KEY, value jsonb NOT NULL DEFAULT '{}'::jsonb, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE notifications (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id text REFERENCES users(id), title text NOT NULL, body text, is_read boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE activity_log (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor_id text REFERENCES users(id), action text NOT NULL, entity_type text, entity_id bigint, metadata jsonb, created_at timestamptz NOT NULL DEFAULT now());

CREATE VIEW enrollment_balances AS
SELECT e.id AS enrollment_id, e.list_fee - e.discount_amount AS net_fee,
       COALESCE((SELECT sum(amount) FROM student_payments p WHERE p.enrollment_id=e.id AND p.kind='payment'),0) -
       COALESCE((SELECT sum(amount) FROM student_payments p WHERE p.enrollment_id=e.id AND p.kind IN ('reversal','correction_reversal')),0) AS paid_total
FROM enrollments e;

CREATE VIEW daily_collection_summary AS
SELECT p.branch_id, p.received_by, p.method, (p.paid_at AT TIME ZONE 'Asia/Dhaka')::date AS collection_date,
       sum(CASE WHEN p.kind='payment' THEN p.amount ELSE -p.amount END) AS amount
FROM student_payments p GROUP BY p.branch_id,p.received_by,p.method,(p.paid_at AT TIME ZONE 'Asia/Dhaka')::date;

CREATE VIEW teacher_inquiries AS
SELECT i.id, i.student_id, i.subject, i.body_md, i.status, i.created_at
FROM inquiries i;

CREATE VIEW practice_eligible_questions AS
SELECT q.id AS question_id, q.subject_id, q.chapter_id, q.topic_id
FROM questions q WHERE q.status='approved';

CREATE VIEW student_weak_topics AS
SELECT a.student_id, q.subject_id, q.chapter_id, q.topic_id,
       count(*) FILTER (WHERE aaa.awarded_marks > 0) AS correct_count,
       count(*) AS attempt_count
FROM exam_attempts a
JOIN exam_attempt_answers aaa ON aaa.exam_attempt_id=a.id
JOIN exam_set_questions esq ON esq.id=aaa.exam_set_question_id
JOIN questions q ON q.id=esq.question_id
GROUP BY a.student_id,q.subject_id,q.chapter_id,q.topic_id;

CREATE MATERIALIZED VIEW mv_branch_pnl AS SELECT branch_id, sum(amount) AS amount FROM expenses GROUP BY branch_id WITH NO DATA;
CREATE UNIQUE INDEX mv_branch_pnl_branch ON mv_branch_pnl(branch_id);
CREATE MATERIALIZED VIEW mv_overdue AS SELECT e.id AS enrollment_id, e.branch_id FROM enrollments e WHERE e.status='active' WITH NO DATA;
CREATE UNIQUE INDEX mv_overdue_enrollment ON mv_overdue(enrollment_id);
CREATE MATERIALIZED VIEW mv_course_standing AS SELECT course_id, count(*) AS enrollment_count FROM enrollments GROUP BY course_id WITH NO DATA;
CREATE UNIQUE INDEX mv_course_standing_course ON mv_course_standing(course_id);
