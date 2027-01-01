# Master Architecture Blueprint

## 1. Overview & Non-Negotiable Principles

The platform is maintained in one **TypeScript / Next.js Turborepo monorepo** serving four subdomains (`portal.`, `teacher.`, `staff.`, `admin.`) plus APIs, and containing a **Native Cross-Platform Tauri Print & Scan Station** for branch PCs. The desktop app is built and released independently, but shares the repository, API contracts, and domain fixtures with the web platform. **Neon (PostgreSQL 18)** remains the single source of truth, with every financial, academic, scheduling, and security rule enforced inside the database and shared domain packages, never in client UI code alone.

* **Enforce invariants in PostgreSQL:** Schedule non-overlaps (`btree_gist` with `COALESCE(subject_id, -1)` and soft-delete filters), composite keys, append-only payment triggers, a restricted app SQL role, and PII-stripped SQL views prevent bugs in any app from corrupting data.
* **Strict data scoping:** RBAC policies govern actions; Drizzle query helpers (`withBranchScope`) govern row visibility, surfacing students to every branch that currently teaches them.
* **Server-authoritative clock:** Store all timestamps in `UTC`, format in `Asia/Dhaka`. Exam deadlines, QStash auto-submits, and post-window rankings never trust browser time.
* **Snapshot historical truth:** `list_fee` at enrollment, `rate_snapshot` at class confirmation, and full question JSON in `exam_set_questions.snapshot` freeze history against future edits.
* **Zero-Chromium, No-Docker, Vercel-first:** Build and test on **Vercel** with Neon, Neon Object Storage, and Upstash. Buy a VPS only afterwards (Bangladesh **BDIX**), provisioned with `deploy/provision.sh`, one `pg_dump`/`pg_restore`, and a scheduler provider swap.

---

## 2. Monorepo & Turborepo Workspace Topology

Turborepo isolates domain, database, auth, PDF, and UI logic into strict packages. It builds **three web apps/services** deployed as Vercel projects (`apps/portal`, `apps/console`, `apps/api`) and includes the native desktop app at `apps/desktop`, which is packaged and released separately. There is no cross-leakage between public student traffic and internal operations.

```text
institute-platform/ (npm workspaces + Turborepo)
├── apps/
│   ├── portal/          # Next.js App Router PWA  -> portal.yourdomain.com (Student & Guardian)
│   ├── console/         # Next.js App Router      -> Host-routed: teacher. | staff. | admin.
│   │                    #   Strict middleware isolation + host-only cookies per subdomain
│   ├── api/             # Lightweight Hono server -> /api/print/*, /api/omr/*, /api/webhooks/qstash/*
│   │                    #   (~40 MB RAM; keeps print/OMR/webhook traffic decoupled from Next.js)
│   └── desktop/         # Tauri/Rust Print & Scan Station -> independently released native installers
├── packages/
│   ├── db/              # Drizzle ORM schema, raw Postgres 18 SQL migrations, views, archive CLI
│   ├── auth/            # Self-hosted Better Auth (Drizzle adapter), student/guardian/MFA/RBAC
│   ├── domain/          # Pure TS business logic: bundles, fees, Mulberry32 PRNG, grading,
│   │                    #   TaskSchedulerInterface (QStash / Local), VideoProviderInterface
│   ├── pdf/             # Typst CLI wrapper + Kalpurush.ttf templates (receipts, admit cards,
│   │                    #   result cards, Monthly Guardian Progress Cards) + @media print CSS
│   ├── ui/              # Shared shadcn/ui + Tailwind v4, Kalpurush.woff2, KaTeX + mhchem, Prism
│   └── contracts/       # Shared Zod + OpenAPI contracts & Mulberry32 test vectors for desktop
└── openspec/            # Living specs & feature change slices

```

```text
  [ Branch PC: Native Print & Scan Station (apps/desktop) ]
    ├── Print: POST /api/print/exams/:id/batches -> Kalpurush + LaTeX + OMR PDF locally
    └── Scan:  Verify signed QR offline -> OpenCV (Roll No + answers) -> permanent local WebP + durable sync queue
                                                        └── On reconnect: Neon Object Storage upload -> JSON ingest to apps/api
                                      │
                                      ▼
  [ Cloudflare Free: DNS • Turnstile • Static CDN ]
                                      │
                                      ▼
  [ Vercel: three projects, Singapore region (sin1), Node 22, bundled Typst binary ]
    ├── apps/portal  (portal.  — PWA, Live Exam Runner, Weak-Topic Radar, Guardian Switcher)
    ├── apps/console (teacher. | staff. | admin. — Host-routed, isolated cookies)
    └── apps/api     (Hono — Desktop Print/OMR APIs, QStash Webhooks, Neon Warmup)
            │                         │                         │
            ▼                         ▼                         ▼
    [ Neon Postgres 18 + Object Storage ]     [ Upstash Free Tier ]     [ YouTube ]
    • Pooled URL (pg Pool)   • Redis (exam drafts)     • Pre-signed PUT uploads
    • Direct URL (DDL)       • QStash (one-shot        • 30d omr-scans/ expiry
    • Restricted app role      exam & rank timers)     • Nightly encrypted pg_dump
```

---

## 3. Technology Stack & Vercel-to-BDIX Upgrade Path

> **Why Typst instead of `@react-pdf`, `pdfkit`, or Chromium:** JavaScript PDF libraries (`@react-pdf/renderer`, `pdfkit`, `pdfmake`) break Bangla conjuncts (*যুক্তবর্ণ*) and reorder vowel signs like *i-kar* (`ি`). Running a single ~30 MB **Typst CLI binary** inside `packages/pdf` uses native HarfBuzz OpenType shaping (~20–35 MB RAM, zero Chromium), renders **`Kalpurush.ttf`** cleanly, and lets web PDFs and `apps/desktop` question papers + OMR sheets share one typesetting language. Counter staff still use browser `@media print` for instant prints.

| Layer | Pilot Stack (Vercel) | BDIX Production Cutover |
| --- | --- | --- |
| **Monorepo & Runtime** | **Turborepo + npm workspaces + Node 22 LTS** (**Next.js** + **Hono** on Vercel) | Same, with `output: 'standalone'` |
| **App Host (No Docker)** | **Vercel** (Hobby only while non-commercial; **Pro** for business use) | **BDIX VPS** (Ubuntu LTS, Caddy, PM2) provisioned with `deploy/provision.sh` |
| **Database & ORM** | **Neon Free** (Postgres 18, `aws-ap-southeast-1`, 1 GB, 100 CU-hrs/mo) + **Drizzle ORM** over standard `node-postgres` (`pg`, `max: 5` pool on `-pooler`, direct URL for migrations) | Local **PostgreSQL 18** on BDIX server (`pg_dump` / `pg_restore`, zero ORM changes) |
| **Authentication & RBAC** | **Self-hosted Better Auth** (`packages/auth`, Drizzle adapter, 2FA plugin for `admin.`, custom student/guardian flows, scoped Bearer tokens for Desktop App) | Identical (zero vendor lock-in; avoid Neon Managed Auth) |
| **Cache & Autosave Buffer** | **Upstash Redis Free** (250 MB, 500K cmds/mo, `ap-southeast-1`, no read replica) | Local **Redis / Valkey** on BDIX server |
| **Delayed Exam Timers** | **Upstash QStash Free** (1,000 msgs/day, 7-day max delay, zero DB polling) | Local Redis queue via `TaskSchedulerInterface` swap |
| **DNS, WAF & SSL** | **Cloudflare Free** DNS (DNS-only, pointing to Vercel, which provides SSL) + Turnstile on `portal.` | DNS-only on `portal.`, `teacher.`, `staff.` (Caddy SSL); Cloudflare Proxy + Zero Trust on `admin.` |
| **Storage & Backups** | **Neon Object Storage** with private `assets` and `backups` buckets; direct pre-signed PUT uploads; OMR cloud copies retained until authorized manual deletion; nightly GitHub Actions encrypted `pg_dump` | Neon Object Storage branches with the database; do not rely on S3 lifecycle rules for expiration |
| **PDF & Bangla Font** | **`Kalpurush.woff2`** (web/print CDN) + **`Kalpurush.ttf`** in **Typst** (`packages/pdf`) | Identical |
| **Email & Video** | **Resend** (3,000/mo free) or **Brevo** (300/day free); **Testmail** for CI; **YouTube Unlisted** | Add Bangladesh SMS gateway + optional Bunny Stream/Vimeo (Phase 5) |
| **Desktop App Distribution** | **GitHub Actions** (desktop-specific tags/builds) -> **GitHub Releases** + `latest.json` on GitHub Pages | Identical |
| **Operational Notes** | **Redis:** Use "lazy" draft strategy (delta-only) to manage 250MB capacity. | |
| | **Vercel:** Monitor total deployment size (Typst binary + fonts) to stay under serverless limits. | |

---

## 4. Subdomains, Roles, Authentication & Scoping

All cookies are **host-only** (no `Domain` attribute), so logging into `portal.` never shares a session with `staff.`, `teacher.`, or `admin.`. Every Server Action and API route validates session, role permission, and branch scope via `packages/auth`.

| Surface | App & Guardrails | Roles | Responsibilities |
| --- | --- | --- | --- |
| **`portal.`** | `apps/portal` (PWA + Turnstile + rate limits) | Student, Guardian | **Student:** Dashboard, Weak-Topic Radar & "My Mistakes", class schedule, notices, notes, online exams (Flag-for-Review palette, batched autosave), Negative-Marking Impact Meter, next-day practice engine, "Report Question Error", ranks, Q&A, Master Classes, downloadable Kalpurush receipts/result cards.<br><br>**Guardian:** Single login with multi-child switcher; read-only schedule, attendance, exam results, **Monthly Progress Card PDF**, fee ledger, confidential inquiries. |
| **`teacher.`** | `apps/console/(teacher)` | Teacher | Class notes, versioned KaTeX/`mhchem` question bank, **Question Error Reports triage**, exam builder (sets A–D, hybrid flags), written marks entry, Master Class links, Q&A replies, anonymized `teacher_inquiries` replies, marking classes `taught`. |
| **`staff.`** | `apps/console/(staff)` | Office Staff, Course Coordinator | **Staff:** **Front-Desk Walk-In Lead Tracker** (1-click Convert to Admission), student admission (`registration_no` + `roll_no`), guardian linking & password resets, course/bundle enrollments, unified installments, no-refund payments with same-day reversals and correction requests, **Daily Cash Drawer Summary**, Kalpurush receipts & Student ID/Admit Cards, **Browser QR Attendance Scanner**, **Lecture Sheet Handout Tracker**, OMR review queue, expense entry, notices.<br><br>**Coordinator:** Academic sessions, courses & bundles, batches, teacher rates, schedule generator, class confirmation, honorarium drafts. |
| **`admin.`** | `apps/console/(admin)` + mandatory TOTP MFA (Cloudflare Zero Trust added in the VPS phase) | Admin, Director | **Admin:** Branches, users, RBAC roles, course bundles, global settings, audit logs, time-limited logged impersonation.<br><br>**Director:** Executive P&L dashboard, branch lead-conversion funnel, high-discount approvals, expense & honorarium payout approvals, payment correction approvals. |
| **`api.`** (or `/api/*`) | `apps/api` (Hono + Bearer token + `X-Desktop-Version`) | Print/OMR Staff, QStash | Locked exam payloads, atomic print reservations, void-and-reprint, pre-signed Neon Object Storage upload URLs, OMR JSON ingestion, signed QStash webhooks, Neon warmup ping. |

### Identity & Anti-Hijacking Rules

* **Students (no phone number stored):** Passwordless login via **`registration_no`** (official education board registration, unique, min 8 digits) + **`roll_no`** (globally unique across the entire coaching center, permanent across all courses and transfers). Protected by **Cloudflare Turnstile**, strict Upstash per-IP/per-`roll_no` lockouts, **single active session enforcement during live online exams** (recording `session_token`, IP, and user-agent on `exam_attempts`), and an optional student-enabled 4-digit PIN.
* **Guardians:** Login via **`phone` (`+8801XXXXXXXXX`) + `password`** (Phase 5 SMS OTP ready). Verified rows in `guardian_student` drive the multi-child switcher. Staff trigger audited temporary password resets without ever seeing existing passwords.
* **Cross-Branch Visibility:** `withBranchScope()` on `students` grants access through `home_branch_id` **or any active `enrollment_batches → batches.branch_id`**. A student taught at two branches is visible to both.

---

## 5. Complete PostgreSQL 18 Schema (`packages/db`)

All tables use `bigint` identity PKs (or Better Auth text IDs mapped cleanly to `users`), `timestamptz` (`UTC`), and `numeric(12,2)` for money. Extensions: `btree_gist`, `citext`, `pg_trgm`. Migrations run via `DATABASE_DIRECT_URL`; the runtime pool connects via `DATABASE_POOLER_URL` using a **restricted SQL role** with `REVOKE UPDATE, DELETE ON student_payments, activity_log`. The log archival CLI uses a **separate maintenance role** that can prune `activity_log`.

### A. Identity, Branches, Leads & Academic Sessions

* **`branches`**: `name, address, phone, is_active`.
* **`academic_sessions`**: `name (e.g., HSC-2026), starts_on, ends_on, is_active`.
* **`users` / `sessions` / `accounts` / `verifications`**: Managed by Better Auth + Drizzle (`email citext`, `phone`, `phone_verified_at`, `is_active`, `notification_prefs jsonb`). Students leave `phone` and `password` null.
* **`roles`, `permissions`, `user_roles`, `role_permissions`**: Normalized RBAC (no single `users.role` column; supports multi-role users such as Teacher + Coordinator).
* **`user_branches`**: PK `(user_id, branch_id), is_primary`.
* **`students`**: `user_id, roll_no (UNIQUE), registration_no (UNIQUE, CHECK char_length >= 8), pin_hash (nullable), institution_name, class_level, academic_session_id, home_branch_id, status (active, graduated, archived)`.
* **`guardians`** & **`guardian_student`**: PK `(guardian_id, student_id), relation, is_primary, can_view_fees, verified_by, verified_at`.
* **`admission_leads`**: `branch_id, student_name, guardian_phone, institution_name, class_level, target_course_id, source (walk_in, referral, facebook, phone), follow_up_date, status (new, contacted, visited, converted, lost), converted_student_id (nullable), notes, assigned_to`.
* **`teacher_assignments`**: `teacher_id, branch_id, course_id, subject_id (nullable), rate_per_class, valid_from, valid_to`; `btree_gist` exclusion on `(teacher_id, branch_id, course_id, COALESCE(subject_id, -1), daterange(valid_from, valid_to, '[]')) WHERE (deleted_at IS NULL)`.

### B. Courses, Bundles, Batches & Enrollments

* **`courses`**: `academic_session_id, name, type (program, subject, bundle), base_fee, is_active`. Discounted multi-subject bundles (e.g., Math + Physics + Chemistry) are created as a `course` with `type = 'bundle'`.
* **`subjects`**, **`course_subject`** (PK `course_id, subject_id`), **`chapters`**, **`topics`**.
* **`batches`**: `branch_id, subject_id, academic_session_id, name, days_of_week (smallint[]), default_start_time, default_end_time, starts_on, ends_on, is_active`. Unique `(branch_id, subject_id, academic_session_id, name)`.
* **`enrollments`**: `student_id, course_id, branch_id (branch that owns unpaid dues), status (active, completed, dropped, transferred), enrolled_on, list_fee, discount_amount, discount_reason, discount_approved_by, overdue_access_override (bool)`; partial unique `(student_id, course_id) WHERE status = 'active'`. Produces **one unified installment plan** even for bundles.
* **`enrollment_batches`**: `enrollment_id, batch_id, subject_id, assigned_on, status (active, transferred, completed)`; partial unique `(enrollment_id, subject_id) WHERE status = 'active'`.
* **`batch_transfers`**: `enrollment_id, subject_id, from_batch_id, to_batch_id, transferred_on, reason, done_by, dues_moved (bool)`. A single-subject transfer leaves `enrollments.branch_id` unchanged unless staff explicitly move the dues. Past payments stay with the branch that received them.
* **`enrollment_balances` (SQL view)**: `enrollment_id, net_fee, paid_total, due_total`.

### C. Classes, QR Attendance, Handouts, Notes & Notices

* **`class_schedules`**: `batch_id, branch_id, subject_id, chapter_id, topic_id, teacher_id, original_teacher_id, class_type (regular, extra, makeup, revision), starts_at, ends_at, status (scheduled, taught, confirmed, cancelled), taught_marked_by, taught_marked_at, confirmed_by, confirmed_at, rate_snapshot, billable_minutes`; partial unique index `(batch_id, starts_at) WHERE (status <> 'cancelled' AND deleted_at IS NULL)` plus two `btree_gist` exclusions (`teacher_id` and `batch_id` over `tstzrange(starts_at, ends_at, '[)')`) with the same filter.
* **`holidays`**, **`attendances`** (unique `class_schedule_id, student_id`, `method` in `manual, scan`), **`class_notes`** (`body_md`, Neon Object Storage key in `file_path`, `draft/published`).
* **`study_materials`**: `course_id, subject_id (nullable), academic_session_id, title, material_type (lecture_sheet, question_bank, book), published_on`.
* **`material_distributions`**: `material_id, student_id, branch_id, issued_by, issued_at`; `UNIQUE (material_id, student_id)` prevents duplicate handout claims when scanning ID QR codes.
* **`announcements`**: `branch_id (nullable), course_id (nullable), batch_id (nullable), title, body_md, is_pinned, published_at, expires_at, created_by`.

### D. Question Bank, Error Reports, Hybrid Exams, Desktop Print, OMR & Practice

* **`questions`**, **`question_options`**, **`question_media`**: Versioned (`draft, in_review, approved, archived`), KaTeX/`mhchem` sanitized Markdown.
* **`question_reports`**: `question_id, exam_id (nullable), student_id, reason_type (typo, wrong_key, unclear_diagram, out_of_syllabus), note, status (open, resolved, dismissed), resolved_by, resolved_at`.
* **`exams`**: `course_id, branch_id (nullable), title, mode (online, offline), has_mcq (bool), has_written (bool), status (draft, scheduled, live, closed, published), starts_at, ends_at, duration_minutes, mcq_total_marks, written_total_marks, total_marks, negative_mark_per_wrong, ranking_scheduled_at, results_published_at`.
* **`exam_sets`** (`A, B, C, D`, partial unique `is_selected = true`, `locked_at`, `practice_released_at`) & **`exam_set_questions`** (`snapshot jsonb`; source question unique per exam).
* **`printed_papers`**: `exam_id, exam_set_id, serial_no (UNIQUE), shuffle_seed (bigint), qr_token (UNIQUE; server-signed with a key ID and verifiable by a trusted public key), status (generated, printed, voided, scanned), printed_by, printed_at, voided_by, voided_reason, reprint_of_id`. No `student_id`.
* **`omr_scans`**: `exam_id, printed_paper_id, student_id (nullable), detected_roll_no, r2_webp_path (nullable), scanned_at, uploaded_by, status (queued, needs_review, accepted, rejected), confidence, reviewed_by, reviewed_at`. Unique accepted per `(exam_id, student_id)` and per `printed_paper_id`.
* **`omr_responses`**: PK `(omr_scan_id, exam_set_question_id), marked_labels (text[]), read_status (clear, blank, multiple, unclear)`.
* **`exam_attempts`**: `exam_id, student_id, branch_id, exam_set_id, printed_paper_id (nullable), source (online, omr, hybrid, import), started_at, deadline_at, submitted_at, status (in_progress, submitted, auto_submitted, graded, absent), submit_key, session_token, ip_address, user_agent, draft_answers (jsonb), flagged_question_ids (bigint[]), mcq_marks, written_marks, obtained_marks, positive_marks, negative_marks_lost, correct_count, wrong_count, unanswered_count, time_taken_seconds`; unique `(exam_id, student_id)`.
* **`exam_attempt_answers`**, **`exam_results`** (`branch_rank, overall_rank`), **`marks_imports`**, **`practice_attempts`**, **`practice_attempt_answers`**, **`practice_eligible_questions` (SQL view)**.
* **`student_weak_topics` (SQL view / query)**: Aggregates accuracy per `(student_id, subject_id, chapter_id, topic_id)` across graded `exam_attempt_answers` to power the **Weak-Topic Radar** and **"Retry My Mistakes"** practice mode with zero extra storage.

### E. Finance, Reconciliation, Engagement & Reporting

* **`installments`**: Unique `(enrollment_id, seq)`; a **deferred constraint trigger** enforces that their sum equals `enrollments.net_fee`.
* **`student_payments`**: `receipt_no, enrollment_id, branch_id, amount, kind (payment, reversal, correction_reversal), reverses_payment_id (UNIQUE), method (cash, bkash, nagad, bank, other), transaction_ref, received_by, approved_by (nullable), paid_at, note`. **No refunds.** Append-only trigger + DB role `REVOKE UPDATE, DELETE`. Staff may post a `reversal` on the same calendar day (`Asia/Dhaka`). Afterwards only a `correction_reversal` is allowed, with Director approval (`approved_by`) and a required reason (`note`). The right entry is then posted as a new payment.
* **`daily_collection_summary` (SQL view)**: Groups `student_payments` by `(branch_id, received_by, method, DATE(paid_at AT TIME ZONE 'Asia/Dhaka'))` for end-of-day cash drawer reconciliation. Reversals and corrections count on the day they are posted.
* **`expense_categories`**, **`expenses`** (`CHECK approved_by IS DISTINCT FROM submitted_by`), **`honorarium_payouts`**, **`honorarium_lines`** (`UNIQUE class_schedule_id`).
* **`qa_threads` & `qa_messages`**, **`inquiries` & `inquiry_messages`**, **`teacher_inquiries` (PII-free SQL view)**, **`master_classes` & `master_class_course`**, **`settings`**, **`notifications`**, **`activity_log`**.
* **Materialized views** (`mv_branch_pnl`, `mv_overdue`, `mv_course_standing`): Each defines a `UNIQUE` index for lock-free `REFRESH MATERIALIZED VIEW CONCURRENTLY`; `mv_overdue` filters strictly to `enrollments.status = 'active'`. Refreshed nightly or on-demand in `admin.` so Neon sleeps overnight.

---

## 6. Core Operational Flows

### Event-Driven Online Exams & Student Insights (`apps/portal` + `apps/api`)

1. **Pre-Exam Warmup:** `TaskSchedulerInterface` schedules a single QStash ping to `apps/api` (`/api/internal/warmup`) 2 minutes before `exams.starts_at` so Neon is warm when the first student clicks Start.
2. **Start, Session Lock & Question Palette:** Starting an exam sets `deadline_at = LEAST(started_at + duration, ends_at)`, binds `session_token` (blocking concurrent logins on another device during the exam), and, after transaction commit, dispatches one-shot QStash triggers for `AutoSubmitExamAttempt` (`deadline_at + 10s`) and `PublishExamRankings` (`exam.ends_at + 60s`, scheduled once on the first attempt). The PWA exam runner displays a mobile **Question Palette** (Answered / Unanswered / Flagged for Review), buffers selections in `localStorage`, and flushes to Upstash Redis every **2–3 questions or 30–45 seconds**.
3. **Window-End Ranking, Impact Meter & My Mistakes:** Morning finishers during an 8 AM–8 PM window see `"Submitted — results & ranking unlock at 8:00 PM"` (answer keys never enter browser payloads early). At 8:01 PM, the signed QStash webhook verifies `ends_ts`, closes any straggler attempt, grades, and publishes dense ranks. Unlocked results display the **Negative-Marking Impact Meter** (raw vs. guessing loss vs. net), a **"Report Question Error"** button, and automatically update the student's **Weak-Topic Radar** and **"Retry My Mistakes"** practice pool.

### Deterministic Desktop Print & Local OMR Flow (`apps/desktop` <-> `apps/api`)

1. **API-Gated Print & Jam Recovery:** The desktop app sends `X-Desktop-Version` and calls `POST /api/print/exams/:examId/batches`. `apps/api` persists `N` `printed_papers` rows and returns `{ serial_no, shuffle_seed, qr_token }`. Only after `201 Created` does `apps/desktop` shuffle using **Mulberry32** (verified against golden test vectors in `packages/contracts`) and compile Kalpurush + LaTeX + OMR PDFs via Typst. Paper jams call `POST /api/print/papers/:id/void-reprint`.
2. **Local OMR & Durable Sync:** Staff scan 200-dpi sheets on the branch PC. The desktop app verifies the server-signed QR offline with a trusted public key, reads the bubbled `roll_no` and answers with OpenCV/`pyzbar`, and flags unclear bubbles. It permanently archives a compressed grayscale WebP and scan payload in a local outbox. When connectivity returns, it uploads the WebP to the private Neon `assets` bucket using a pre-signed PUT URL and submits compact JSON to `apps/api` with a stable idempotency identity. The UI shows pending sync until both operations succeed; retries do not duplicate evidence or scan rows. Cloud copies remain until an authorized operator manually deletes them; the local archive remains permanent.
3. **Hybrid Ranking & Next-Day Practice Release:** Hybrid offline exams (`has_mcq` + `has_written`) publish combined ranks once both OMR and written marks finalize, marking non-attendees `absent`. A daily 00:15 `Asia/Dhaka` trigger releases unused offline sets to `practice_eligible_questions`.

### QR Gate Operations, Progress Cards & Financial Rules

* **QR Attendance & Handouts:** Staff open mobile routes in `apps/console/(staff)` using `html5-qrcode` to scan Student ID card QR codes for rapid class attendance (`attendances.method = 'scan'`) or to log lecture sheet/book issuance (`material_distributions`).
* **Monthly Guardian Progress Card:** Guardians (or staff) generate an on-demand Kalpurush PDF via `packages/pdf` (Typst) combining monthly attendance %, exam score trend, branch/overall ranks, and fee balance.
* **Bundles, No-Refunds & Transfers:** Bundled courses enroll as one `enrollments` record with one unified installment schedule and multiple subject rows in `enrollment_batches`. Payments are append-only with **no refunds**, **same-day (`Asia/Dhaka`) reversals**, and later **Director-approved corrections**. Teacher and staff visibility follows the student's active batches. Unpaid dues move to another branch only when staff explicitly move them; past payments stay where they were received.

---

## 7. Security, Performance, Zero-Downtime Deploys & Maintenance

* **Deploys (Vercel):** Git pushes create preview deployments; merges to the production branch go live. A single GitHub Actions job runs `drizzle-kit migrate` on `DATABASE_DIRECT_URL` before release, using backward-compatible migrations. Previews use separate Neon branch, Neon Object Storage, and Upstash configuration. Never release during an exam window. `console` needs custom domains for `teacher.`, `staff.`, and `admin.`; previews use a non-production-only surface override.
* **Vercel Constraints:** Bundle the Linux Typst binary and `Kalpurush.ttf` into the functions that render PDFs, and test Bangla output early.
* **Query Hygiene Guard:** Drizzle eliminates hidden ORM lazy-loading; `packages/db` enables a dev-mode request query counter warning if any route exceeds 15 SQL queries, preventing accidental Neon CU-hour burn.
* **Direct-to-Neon Object Storage Uploads & Static Caching:** PDFs, diagrams, and OMR WebPs upload directly from client/desktop to the private `assets` bucket via 5-minute pre-signed PUT URLs. `Kalpurush.woff2` and KaTeX assets serve with 1-year immutable headers behind Cloudflare CDN and PWA Service Worker cache. Cloud OMR copies have no automatic expiration and require authorized manual deletion.
* **Content & Webhook Safety:** Markdown renders through `remark`/`rehype` with raw HTML stripped (`rehype-sanitize`) and KaTeX `trust: false`, paired with strict CSP headers. Every QStash webhook verifies the raw-body SHA-256 JWT signature (`Upstash-Signature`).
* **Automated Backups & Yearly Log Archival:** A nightly GitHub Actions workflow runs `pg_dump` against `DATABASE_DIRECT_URL`, encrypts with GPG, and uploads to the private Neon `backups` bucket. A yearly CLI script (`npm run archive-logs --workspace=@institute/db`, run under the maintenance role) exports `activity_log` and `omr_responses` older than 12 months to gzipped NDJSON in the same bucket before pruning them so Neon stays comfortably under 1 GB.

---

## 8. OpenSpec Subdomain-by-Subdomain Build Plan

| Phase | Target Packages / Apps | Deliverables & Release Gate |
| --- | --- | --- |
| **Phase 0** | `packages/db`, `auth`, `domain`, `pdf`, `ui`, `contracts` + `deploy/` | All Postgres 18 Drizzle schemas + raw SQL migrations (GiST exclusions, append-only payment trigger, installment-sum trigger, restricted app and maintenance roles, all SQL views), Better Auth + RBAC + `withBranchScope`, Mulberry32 PRNG + test vectors, `TaskSchedulerInterface` + QStash verifier, Typst `Kalpurush.ttf` PDF engine, Vercel project setup, nightly encrypted Neon Object Storage backup & log archival scripts. **Gate:** A Bangla PDF renders on a Vercel preview; `psql` rejects overlapping schedules & payment updates; cross-branch scope & Mulberry32 parity tests pass. |
| **Phase 1** | `apps/console/(admin)` + `apps/console/(staff)` | Academic sessions, branches, `admin.` MFA, courses & bundles, batches, schedule generator, Front-Desk Lead Tracker + 1-click admission (`registration_no` + `roll_no`), guardian linking, enrollments, unified installments, no-refund payments with same-day reversals and Director-approved corrections, Daily Cash Drawer Summary, Kalpurush receipts & ID/Admit Cards, Browser QR Attendance Scanner, Lecture Sheet Handout Tracker, class confirmation, expenses, honorariums, branch notices. **Gate:** 1 month of test fees, cash summaries, and cross-branch transfers reconcile to the paisa; a next-day correction needs Director approval; after a one-subject transfer both branches keep access. |
| **Phase 2** | `apps/console/(teacher)` | Class notes, versioned KaTeX/`mhchem` question bank, Question Error Reports triage, exam builder (sets A–D, snapshot lock, hybrid flags), written marks entry, Master Class links, Q&A, anonymized `teacher_inquiries`. **Gate:** Guardian PII unreachable from `teacher.` routes or payloads. |
| **Phase 3** | `apps/api` + `apps/desktop` + `apps/console/(staff)` | `/api/print/*` (version header, batch reserve, void-reprint), `/api/omr/*` (pre-signed Neon Object Storage WebP + idempotent JSON ingest), cross-platform Typst + Kalpurush question/OMR PDF generator, local OpenCV OMR scanner with durable offline sync queue, and `staff.` OMR review queue. **Gate:** 20 real printed/bubbled/scanned sheets match manual audit 100%; Mulberry32 shuffle matches between `packages/domain` and `apps/desktop`. |
| **Phase 4** | `apps/portal` (PWA) | Student (`registration_no` + `roll_no` + Turnstile + single-session exam lock + optional PIN) & guardian (multi-child switcher) auth, Weak-Topic Radar & "My Mistakes", schedules, notices, notes, online exam runner (Flag-for-Review palette, batched Redis autosave, QStash auto-submit & window-end ranking), Negative-Marking Impact Meter, "Report Question Error", next-day practice engine, Monthly Guardian Progress Card PDF, Master Classes, Q&A, inquiries. **Gate:** Answer keys absent from live exam responses; 20-student + 4-teacher pilot passes cleanly. |
| **Phase 5** | **BDIX & Commercial Scale** | Buy and provision the BDIX VPS (`deploy/provision.sh`), rehearse the release, move DNS from Vercel, restore Postgres 18 + local Redis, swap `TaskSchedulerInterface` to local queue, keep `portal.`/`teacher.`/`staff.` DNS-only, add Proxy + Zero Trust on `admin.`, integrate Bangladesh SMS gateway + guardian OTP, bKash/Nagad payment intents, optional Bunny Stream/Vimeo. |