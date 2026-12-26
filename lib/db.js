import postgres from 'postgres';
import { PREFIX, istYear, regNo } from './util';

const g = globalThis;
function makeClient() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const local = /localhost|127\.0\.0\.1/.test(url);
  return postgres(url, { ssl: local ? false : 'require', max: 5, idle_timeout: 20, prepare: false });
}
const client = () => g.__sql || (g.__sql = makeClient());
/** Lazily-created client (so builds work without DATABASE_URL). */
export const sql = new Proxy(function () {}, {
  apply: (_t, _this, args) => client()(...args),
  get: (_t, prop) => { const c = client(); const v = c[prop]; return typeof v === 'function' ? v.bind(c) : v; },
});

let ready = g.__schemaReady || null;
/** Identifies the deployment (Vercel); schema setup runs once per deployment, every time locally. */
const DEPLOY = process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || '';
export function ensureSchema() {
  if (!ready) {
    ready = g.__schemaReady = (async () => {
      // already done for this deployment (by another server instance) → skip the DDL and data fixes
      if (DEPLOY) { try { const [m] = await sql`SELECT v FROM meta WHERE k='schema_deploy'`; if (m?.v === DEPLOY) return; } catch {} }
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS students (
          id SERIAL PRIMARY KEY,
          reg_no TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          mobile TEXT UNIQUE NOT NULL,
          dob DATE NOT NULL,
          district TEXT NOT NULL,
          qualification TEXT,
          created_at TIMESTAMPTZ DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS tests (
          id SERIAL PRIMARY KEY,
          title TEXT NOT NULL,
          start_at TIMESTAMPTZ NOT NULL,
          end_at TIMESTAMPTZ NOT NULL,
          duration_min INT NOT NULL DEFAULT 180,
          marks_per_q NUMERIC NOT NULL DEFAULT 1.5,
          unanswered_penalty NUMERIC NOT NULL DEFAULT 2,
          penalty_mode INT NOT NULL DEFAULT 1,
          published BOOLEAN NOT NULL DEFAULT false,
          created_at TIMESTAMPTZ DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS questions (
          test_id INT NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
          qno INT NOT NULL,
          section TEXT NOT NULL DEFAULT 'GS',
          en_q TEXT NOT NULL DEFAULT '',
          en_opts JSONB NOT NULL DEFAULT '[]',
          ta_q TEXT NOT NULL DEFAULT '',
          ta_opts JSONB NOT NULL DEFAULT '[]',
          answer TEXT NOT NULL,
          PRIMARY KEY (test_id, qno)
        );
        CREATE TABLE IF NOT EXISTS attempts (
          id SERIAL PRIMARY KEY,
          test_id INT NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
          student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
          started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          deadline TIMESTAMPTZ NOT NULL,
          submitted_at TIMESTAMPTZ,
          answers JSONB NOT NULL DEFAULT '{}',
          tab_switches INT NOT NULL DEFAULT 0,
          score NUMERIC, correct INT, wrong INT, e_count INT, unanswered INT,
          section_scores JSONB,
          UNIQUE (test_id, student_id)
        );
        ALTER TABLE students ADD COLUMN IF NOT EXISTS gender TEXT;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS community TEXT;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS email TEXT;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS priority JSONB NOT NULL DEFAULT '[]';
        ALTER TABLE students ADD COLUMN IF NOT EXISTS priority_other TEXT;
        ALTER TABLE tests ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'TNPSC_G2';
        ALTER TABLE tests ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'full';
        ALTER TABLE tests ADD COLUMN IF NOT EXISTS negative_mark NUMERIC NOT NULL DEFAULT 0;
        ALTER TABLE tests ADD COLUMN IF NOT EXISTS allow_e BOOLEAN NOT NULL DEFAULT true;
        ALTER TABLE questions ADD COLUMN IF NOT EXISTS nopts INT NOT NULL DEFAULT 4;
        ALTER TABLE questions ADD COLUMN IF NOT EXISTS imgs JSONB NOT NULL DEFAULT '{}';
        CREATE TABLE IF NOT EXISTS qimages (id TEXT PRIMARY KEY, mime TEXT NOT NULL, data BYTEA NOT NULL, w INT, h INT, created_at TIMESTAMPTZ DEFAULT now());
        CREATE INDEX IF NOT EXISTS tests_cat_idx ON tests (category, kind, start_at);
        CREATE INDEX IF NOT EXISTS attempts_student_idx ON attempts (student_id);
        CREATE INDEX IF NOT EXISTS attempts_done_idx ON attempts (test_id, submitted_at) WHERE submitted_at IS NOT NULL;
        CREATE INDEX IF NOT EXISTS tests_kind_idx ON tests (kind, start_at) WHERE published;
        ALTER TABLE attempts ADD COLUMN IF NOT EXISTS last_seen TIMESTAMPTZ;
        ALTER TABLE attempts ADD COLUMN IF NOT EXISTS end_reason TEXT;
        CREATE TABLE IF NOT EXISTS push_tokens (
          token TEXT PRIMARY KEY,
          student_id INT REFERENCES students(id) ON DELETE CASCADE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS push_log (
          id SERIAL PRIMARY KEY,
          title TEXT NOT NULL, body TEXT, link TEXT, target TEXT,
          sent INT NOT NULL DEFAULT 0, failed INT NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS practice_attempts (
          id SERIAL PRIMARY KEY,
          test_id INT NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
          student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
          started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          deadline TIMESTAMPTZ NOT NULL,
          last_seen TIMESTAMPTZ,
          submitted_at TIMESTAMPTZ,
          answers JSONB NOT NULL DEFAULT '{}',
          tab_switches INT NOT NULL DEFAULT 0,
          score NUMERIC, correct INT, wrong INT, e_count INT, unanswered INT,
          section_scores JSONB
        );
        CREATE INDEX IF NOT EXISTS practice_attempts_ts ON practice_attempts (test_id, student_id);
        UPDATE attempts SET last_seen=now() WHERE last_seen IS NULL AND submitted_at IS NULL;
        CREATE TABLE IF NOT EXISTS faculty (
          id SERIAL PRIMARY KEY,
          name TEXT NOT NULL,
          mobile TEXT UNIQUE NOT NULL,
          pass_hash TEXT NOT NULL,
          active BOOLEAN NOT NULL DEFAULT true,
          created_at TIMESTAMPTZ DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS submissions (
          id SERIAL PRIMARY KEY,
          faculty_id INT NOT NULL REFERENCES faculty(id) ON DELETE CASCADE,
          category TEXT NOT NULL,
          kind TEXT NOT NULL DEFAULT 'g2_daily',
          title TEXT NOT NULL,
          note TEXT,
          questions JSONB NOT NULL,
          n INT NOT NULL,
          status TEXT NOT NULL DEFAULT 'pending',
          admin_note TEXT,
          test_id INT REFERENCES tests(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ DEFAULT now(),
          reviewed_at TIMESTAMPTZ
        );
        ALTER TABLE tests ADD COLUMN IF NOT EXISTS syllabus TEXT;
        ALTER TABLE submissions ADD COLUMN IF NOT EXISTS syllabus TEXT;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS old_reg_no TEXT;
        CREATE TABLE IF NOT EXISTS exams (
          id SERIAL PRIMARY KEY,
          code TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          description TEXT,
          qcount INT,
          marks_per_q NUMERIC NOT NULL DEFAULT 1.5,
          negative_mark NUMERIC NOT NULL DEFAULT 0,
          unanswered_penalty NUMERIC NOT NULL DEFAULT 2,
          allow_e BOOLEAN NOT NULL DEFAULT true,
          weekly_analysis BOOLEAN NOT NULL DEFAULT false,
          progress BOOLEAN NOT NULL DEFAULT false,
          sort INT NOT NULL DEFAULT 0,
          active BOOLEAN NOT NULL DEFAULT true,
          created_at TIMESTAMPTZ DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);
        ALTER TABLE tests ADD COLUMN IF NOT EXISTS subject TEXT;
        ALTER TABLE tests ADD COLUMN IF NOT EXISTS ttype TEXT;
        UPDATE tests SET ttype = CASE WHEN kind='full' THEN 'full' WHEN kind='subject' THEN 'subject' ELSE 'class' END WHERE ttype IS NULL;
        ALTER TABLE tests ADD COLUMN IF NOT EXISTS districts TEXT[];
        UPDATE tests SET districts = ARRAY['மயிலாடுதுறை'] WHERE ttype='class' AND districts IS NULL;
        ALTER TABLE submissions ADD COLUMN IF NOT EXISTS subject TEXT;
        CREATE TABLE IF NOT EXISTS feedback (
          id SERIAL PRIMARY KEY,
          test_id INT NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
          student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
          rating INT NOT NULL,
          difficulty TEXT,
          comment TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'pending',
          created_at TIMESTAMPTZ DEFAULT now(),
          reviewed_at TIMESTAMPTZ,
          UNIQUE (test_id, student_id)
        );
        CREATE TABLE IF NOT EXISTS enquiries (
          id SERIAL PRIMARY KEY,
          name TEXT NOT NULL,
          mobile TEXT NOT NULL,
          district TEXT,
          message TEXT,
          status TEXT NOT NULL DEFAULT 'new',
          created_at TIMESTAMPTZ DEFAULT now()
        );
        UPDATE tests SET kind = CASE kind WHEN 'daily' THEN 'g2_daily' WHEN 'weekly' THEN 'g2_weekly' WHEN 'weekend' THEN 'coll_weekend' END WHERE kind IN ('daily','weekly','weekend');
        UPDATE submissions SET kind = CASE kind WHEN 'daily' THEN 'g2_daily' WHEN 'weekly' THEN 'g2_weekly' WHEN 'weekend' THEN 'coll_weekend' END WHERE kind IN ('daily','weekly','weekend');
        CREATE INDEX IF NOT EXISTS students_old_reg_idx ON students (old_reg_no);
        ALTER TABLE students ADD COLUMN IF NOT EXISTS coaching_venue TEXT;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS guidance JSONB NOT NULL DEFAULT '[]';
        ALTER TABLE students ADD COLUMN IF NOT EXISTS g4_applied BOOLEAN;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS g4_app_no TEXT;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS g4_at TIMESTAMPTZ;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS g2_applied BOOLEAN;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS qualification_old TEXT;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS photo_skipped_at TIMESTAMPTZ;
        ALTER TABLE feedback ADD COLUMN IF NOT EXISTS reply TEXT;
        ALTER TABLE feedback ADD COLUMN IF NOT EXISTS replied_at TIMESTAMPTZ;
        ALTER TABLE feedback ADD COLUMN IF NOT EXISTS reply_seen BOOLEAN NOT NULL DEFAULT false;
        ALTER TABLE feedback ADD COLUMN IF NOT EXISTS auto_kept BOOLEAN NOT NULL DEFAULT false;
        ALTER TABLE exams ADD COLUMN IF NOT EXISTS whatsapp_link TEXT;
        CREATE TABLE IF NOT EXISTS subjects (
          id SERIAL PRIMARY KEY,
          name TEXT UNIQUE NOT NULL,
          description TEXT,
          sort INT NOT NULL DEFAULT 100,
          active BOOLEAN NOT NULL DEFAULT true
        );
        UPDATE feedback SET status='kept' WHERE status='rejected';
        ALTER TABLE students ADD COLUMN IF NOT EXISTS g2_app_no TEXT;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS g2_hall_ticket TEXT;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS district_other TEXT;
        ALTER TABLE tests ADD COLUMN IF NOT EXISTS unit INT;
        CREATE TABLE IF NOT EXISTS class_attendance (
          student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE, day DATE NOT NULL, venue TEXT NOT NULL,
          status CHAR(1) NOT NULL, marked_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (student_id, day)
        );
        CREATE INDEX IF NOT EXISTS class_attendance_venue_day ON class_attendance (venue, day);
        ALTER TABLE class_attendance ADD COLUMN IF NOT EXISTS in_at TIMESTAMPTZ;
        ALTER TABLE class_attendance ADD COLUMN IF NOT EXISTS out_at TIMESTAMPTZ;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS class_info_at TIMESTAMPTZ;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS study_place TEXT;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS study_note TEXT;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS study_exams TEXT[];
        ALTER TABLE students ADD COLUMN IF NOT EXISTS study_exam_other TEXT;
        CREATE TABLE IF NOT EXISTS class_feedback (
          id SERIAL PRIMARY KEY,
          student_id INT NOT NULL,
          venue TEXT,
          rating INT,
          teaching INT,
          facility INT,
          comment TEXT NOT NULL,
          suggestion TEXT,
          seen BOOLEAN NOT NULL DEFAULT false,
          created_at TIMESTAMPTZ DEFAULT now()
        );
        ALTER TABLE class_feedback ADD COLUMN IF NOT EXISTS reply TEXT;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS class_source TEXT[];
        ALTER TABLE students ADD COLUMN IF NOT EXISTS class_source_other TEXT;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS father_name TEXT;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS mother_name TEXT;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS address TEXT;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS pincode TEXT;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS disabled BOOLEAN;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS disability TEXT;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS edu JSONB;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS prev_exams TEXT;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS train_medium TEXT;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS train_mode TEXT;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS sc_at TIMESTAMPTZ;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS sc_printed_at TIMESTAMPTZ;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS g4_offline BOOLEAN;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS cx_interest BOOLEAN;
        -- Nagapattinam is now a district of its own at registration: move "Others" students who typed it (Reg. No. unchanged)
        UPDATE students SET district='நாகப்பட்டினம்', district_other=NULL
          WHERE district IN ('இதர', 'பிற மாநிலம்') AND district_other IS NOT NULL
            AND district_other ~* '^\s*(நாகப்பட்டின|நாகப்பட்டண|நாகை|naga+p+att?inam|nagai)';
        ALTER TABLE students ADD COLUMN IF NOT EXISTS cx_exams TEXT[];
        ALTER TABLE students ADD COLUMN IF NOT EXISTS cx_apps JSONB;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS cx_none BOOLEAN;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS cx_at TIMESTAMPTZ;
        ALTER TABLE faculty ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'approved';
        ALTER TABLE faculty ADD COLUMN IF NOT EXISTS designation TEXT;
        ALTER TABLE faculty ADD COLUMN IF NOT EXISTS office TEXT;
        ALTER TABLE faculty ADD COLUMN IF NOT EXISTS district TEXT;
        ALTER TABLE faculty ADD COLUMN IF NOT EXISTS teach_districts TEXT[];
        ALTER TABLE faculty ADD COLUMN IF NOT EXISTS resubmitted_at TIMESTAMPTZ;
        ALTER TABLE faculty ADD COLUMN IF NOT EXISTS prev_reject_note TEXT;
        ALTER TABLE faculty ADD COLUMN IF NOT EXISTS subjects TEXT;
        ALTER TABLE faculty ADD COLUMN IF NOT EXISTS email TEXT;
        ALTER TABLE faculty ADD COLUMN IF NOT EXISTS self_reg BOOLEAN NOT NULL DEFAULT false;
        ALTER TABLE faculty ADD COLUMN IF NOT EXISTS decided_at TIMESTAMPTZ;
        ALTER TABLE faculty ADD COLUMN IF NOT EXISTS reject_note TEXT;
        ALTER TABLE faculty ADD COLUMN IF NOT EXISTS course_ids INT[];
        -- faculty passport photo + teaching experience (asked at registration; existing faculty fill it in after login)
        ALTER TABLE faculty ADD COLUMN IF NOT EXISTS exp_years NUMERIC;
        ALTER TABLE faculty ADD COLUMN IF NOT EXISTS exp_places TEXT;
        ALTER TABLE faculty ADD COLUMN IF NOT EXISTS profile_at TIMESTAMPTZ;
        -- 'forgot password': faculty choose a new password, the admin confirms it (by phone) before it takes effect
        CREATE TABLE IF NOT EXISTS faculty_pw_requests (
          faculty_id INT PRIMARY KEY REFERENCES faculty(id) ON DELETE CASCADE,
          pass_hash TEXT NOT NULL,
          typed_name TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS faculty_photos (
          faculty_id INT PRIMARY KEY REFERENCES faculty(id) ON DELETE CASCADE,
          photo BYTEA NOT NULL, thumb BYTEA NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        ALTER TABLE students ADD COLUMN IF NOT EXISTS g4_offline_at TIMESTAMPTZ;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS g4_off_centre TEXT;
        -- in-person G4 mock tests: one answer per student per test date (attend + centre)
        -- AI practice: question sets generated by Claude for a topic (cached and reused), attempts, error reports
        CREATE TABLE IF NOT EXISTS ai_sets (
          id SERIAL PRIMARY KEY, topic TEXT NOT NULL, topic_key TEXT NOT NULL, n INT NOT NULL, model TEXT,
          questions JSONB NOT NULL, created_by INT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), uses INT NOT NULL DEFAULT 0, hidden BOOLEAN NOT NULL DEFAULT false
        );
        CREATE INDEX IF NOT EXISTS ai_sets_key ON ai_sets (topic_key);
        CREATE TABLE IF NOT EXISTS ai_attempts (
          id SERIAL PRIMARY KEY, set_id INT NOT NULL REFERENCES ai_sets(id) ON DELETE CASCADE, student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
          answers JSONB NOT NULL, score INT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS ai_reports (
          id SERIAL PRIMARY KEY, set_id INT NOT NULL REFERENCES ai_sets(id) ON DELETE CASCADE, q INT NOT NULL, student_id INT, note TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(), resolved BOOLEAN NOT NULL DEFAULT false
        );
        CREATE TABLE IF NOT EXISTS g4m_regs (
          student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
          exam_date DATE NOT NULL,
          attend BOOLEAN NOT NULL,
          centre TEXT,
          at TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (student_id, exam_date)
        );
        -- earlier answers (one per student) belong to the test that was next when they answered
        INSERT INTO g4m_regs (student_id, exam_date, attend, centre, at)
          SELECT id, CASE WHEN g4_offline_at <= '2026-12-19 12:30+05:30' THEN DATE '2026-12-19'
                          WHEN g4_offline_at <= '2026-12-26 12:30+05:30' THEN DATE '2026-12-26' ELSE DATE '2027-01-02' END,
                 g4_offline, CASE WHEN g4_offline THEN g4_off_centre END, g4_offline_at
          FROM students WHERE g4_offline IS NOT NULL AND g4_offline_at IS NOT NULL AND g4_offline_at <= '2027-01-02 12:30+05:30'
          ON CONFLICT DO NOTHING;
        CREATE TABLE IF NOT EXISTS coaching_courses (
          id SERIAL PRIMARY KEY,
          name TEXT NOT NULL,
          district TEXT,
          place TEXT NOT NULL,
          days INT[] NOT NULL,
          slots JSONB NOT NULL,
          start_date DATE NOT NULL,
          end_date DATE,
          note TEXT,
          active BOOLEAN NOT NULL DEFAULT true,
          created_at TIMESTAMPTZ DEFAULT now()
        );
        ALTER TABLE coaching_courses ADD COLUMN IF NOT EXISTS exam TEXT;
        ALTER TABLE coaching_courses ADD COLUMN IF NOT EXISTS venue_code TEXT;
        CREATE TABLE IF NOT EXISTS faculty_sessions (
          id SERIAL PRIMARY KEY,
          course_id INT NOT NULL REFERENCES coaching_courses(id) ON DELETE CASCADE,
          faculty_id INT NOT NULL REFERENCES faculty(id) ON DELETE CASCADE,
          day DATE NOT NULL,
          t_from TEXT NOT NULL,
          t_to TEXT NOT NULL,
          subject TEXT NOT NULL,
          topic TEXT,
          created_at TIMESTAMPTZ DEFAULT now()
        );
        CREATE INDEX IF NOT EXISTS faculty_sessions_cd ON faculty_sessions (course_id, day);
        ALTER TABLE faculty_sessions ADD COLUMN IF NOT EXISTS hrs NUMERIC; -- hours the faculty member says they taught (may be less than end − start, e.g. lunch)
        ALTER TABLE faculty_sessions ADD COLUMN IF NOT EXISTS by_admin BOOLEAN NOT NULL DEFAULT false; -- entered by the admin on the faculty member's behalf
        CREATE TABLE IF NOT EXISTS faculty_session_clashes (
          id SERIAL PRIMARY KEY,
          course_id INT REFERENCES coaching_courses(id) ON DELETE CASCADE,
          faculty_id INT REFERENCES faculty(id) ON DELETE CASCADE,
          day DATE NOT NULL,
          t_from TEXT NOT NULL,
          t_to TEXT NOT NULL,
          subject TEXT,
          existing_id INT,
          reason TEXT,
          seen BOOLEAN NOT NULL DEFAULT false,
          created_at TIMESTAMPTZ DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS session_ratings (
          session_id INT NOT NULL REFERENCES faculty_sessions(id) ON DELETE CASCADE,
          student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
          clarity INT NOT NULL,
          teaching INT NOT NULL,
          comment TEXT,
          created_at TIMESTAMPTZ DEFAULT now(),
          PRIMARY KEY (session_id, student_id)
        );
        CREATE TABLE IF NOT EXISTS student_signs (
          student_id INT PRIMARY KEY REFERENCES students(id) ON DELETE CASCADE,
          sign BYTEA NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        ALTER TABLE class_feedback ADD COLUMN IF NOT EXISTS replied_at TIMESTAMPTZ;
        ALTER TABLE class_feedback ADD COLUMN IF NOT EXISTS reply_seen BOOLEAN NOT NULL DEFAULT false;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS g2_ht_deferred_at TIMESTAMPTZ;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
        ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS student_id INT;
        ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS reply TEXT;
        ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS replied_at TIMESTAMPTZ;
        ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS reply_seen BOOLEAN NOT NULL DEFAULT false;
        ALTER TABLE submissions ADD COLUMN IF NOT EXISTS unit INT;
        CREATE TABLE IF NOT EXISTS volunteers (
          id SERIAL PRIMARY KEY, name TEXT NOT NULL, mobile TEXT UNIQUE NOT NULL, email TEXT,
          dept TEXT NOT NULL, dept_other TEXT, designation TEXT NOT NULL, office TEXT NOT NULL, qualification TEXT,
          subjects JSONB NOT NULL DEFAULT '[]', subject_other TEXT, venues JSONB NOT NULL DEFAULT '[]', days JSONB NOT NULL DEFAULT '[]',
          experience TEXT, created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now()
        );
        ALTER TABLE students ADD COLUMN IF NOT EXISTS guidance_at TIMESTAMPTZ;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false;
        -- class tests written on paper at the office: student (or admin) enters the total; counts only after verification
        ALTER TABLE attempts ADD COLUMN IF NOT EXISTS offline BOOLEAN NOT NULL DEFAULT false;
        ALTER TABLE students ADD COLUMN IF NOT EXISTS g4_skips INT NOT NULL DEFAULT 0; -- 'later' presses on the Group 4 application-number prompt
        CREATE TABLE IF NOT EXISTS offline_scores (
          id SERIAL PRIMARY KEY,
          test_id INT NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
          student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
          score NUMERIC NOT NULL,
          correct INT, wrong INT, minutes INT,
          status TEXT NOT NULL DEFAULT 'pending',
          by_admin BOOLEAN NOT NULL DEFAULT false,
          note TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          verified_at TIMESTAMPTZ,
          UNIQUE (test_id, student_id)
        );
        ALTER TABLE offline_scores ADD COLUMN IF NOT EXISTS correct INT;
        ALTER TABLE offline_scores ADD COLUMN IF NOT EXISTS wrong INT;
        ALTER TABLE offline_scores ADD COLUMN IF NOT EXISTS minutes INT;
        CREATE INDEX IF NOT EXISTS offline_scores_status_idx ON offline_scores (status, test_id);
        CREATE TABLE IF NOT EXISTS student_photos (
          student_id INT PRIMARY KEY REFERENCES students(id) ON DELETE CASCADE,
          photo BYTEA NOT NULL,
          thumb BYTEA NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);
      await migrateRegNos();
      await seedExams();
      await seedSubjectExam();
      await backfillVenues();
      await migrateQualifications();
      await autoKeepGeneric();
      await seedWhatsapp();
      await (await import('./subjects')).seedSubjects();
      await openAllTests();
      if (DEPLOY) await sql`INSERT INTO meta (k, v) VALUES ('schema_deploy', ${DEPLOY}) ON CONFLICT (k) DO UPDATE SET v=EXCLUDED.v`;
    })().catch((e) => { ready = g.__schemaReady = null; throw e; });
  }
  return ready;
}

/**
 * One-time conversion of old registration numbers (MYL0001 …) to the new format
 * DISTRICT + YEAR + 6-digit serial (MYD2026000001), in registration order.
 * The old number is kept in old_reg_no so students can still log in with it.
 */
async function migrateRegNos() {
  const [{ n }] = await sql`SELECT count(*)::int n FROM students WHERE reg_no !~ '^[A-Z]{3}[0-9]{10}$'`;
  if (!n) return;
  await sql.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(712026)`;
    const rows = await tx`SELECT id, reg_no, district, created_at FROM students WHERE reg_no !~ '^[A-Z]{3}[0-9]{10}$' ORDER BY created_at, id`;
    const next = {};
    for (const r of rows) {
      const key = (PREFIX[r.district] || 'OTH') + istYear(r.created_at || new Date());
      if (next[key] == null) {
        const [{ m }] = await tx`SELECT COALESCE(MAX(substring(reg_no from 8)::int),0) m FROM students WHERE reg_no LIKE ${key + '%'} AND reg_no ~ '^[A-Z]{3}[0-9]{10}$'`;
        next[key] = m;
      }
      next[key] += 1;
      await tx`UPDATE students SET old_reg_no=reg_no, reg_no=${regNo(key.slice(0, 3), key.slice(3), next[key])} WHERE id=${r.id}`;
    }
  });
}


/** First run only: the six exams in use (admin can rename, describe, add more). */
async function seedExams() {
  const [done] = await sql`SELECT 1 FROM meta WHERE k='exams_seeded'`;
  if (done) return;
  await sql.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(712029)`;
    const [again] = await tx`SELECT 1 FROM meta WHERE k='exams_seeded'`;
    if (again) return;
    const rows = [
      { code: 'g2_daily', name: 'TNPSC Gr2/2A Daily Class Test', description: 'DECGC Study Circle – தினசரி வகுப்புத் தேர்வு. அன்றைய வகுப்புப் பாடங்களிலிருந்து 20 வினாக்கள், 18 நிமிடம்.', qcount: 20, weekly_analysis: true, sort: 1 },
      { code: 'g2_weekly', name: 'TNPSC Gr2/2A Daily Class – Weekly Revision Test', description: 'ஒவ்வொரு சனிக்கிழமையும் அந்த வார வகுப்புகளை அடிப்படையாகக் கொண்ட திருப்புதல் தேர்வு – 200 வினாக்கள், 3 மணி நேரம்.', qcount: 200, sort: 2 },
      { code: 'coll_weekend', name: 'Collector Office Weekend Class', description: 'மாவட்ட ஆட்சியர் அலுவலக வார இறுதி வகுப்புத் தேர்வு – 100 வினாக்கள், 90 நிமிடம்.', qcount: 100, sort: 3 },
      { code: 'coll_evening', name: 'Collector Office Evening Class – Weekly Test', description: 'மாவட்ட ஆட்சியர் அலுவலக மாலை வகுப்பு வாராந்திரத் தேர்வு – 100 வினாக்கள், 90 நிமிடம்.', qcount: 100, sort: 4 },
      { code: 'pspt', name: 'PSPT MGR College Class – Weekly Test', description: 'பி.எஸ்.பி.டி. எம்.ஜி.ஆர். அரசு கலை மற்றும் அறிவியல் கல்லூரி, சீர்காழி – வாராந்திரத் தேர்வு, 100 வினாக்கள், 90 நிமிடம்.', qcount: 100, sort: 5 },
      { code: 'full', name: 'TNPSC Gr2/2A Full Mock Test', description: 'TNPSC குரூப் 2/2A முழு மாதிரித் தேர்வு – பொதுத்தமிழ் 100 + பொது அறிவு & திறனறிவு 100 = 200 வினாக்கள், 3 மணி நேரம். ஒவ்வொரு தேர்விலும் உங்கள் முன்னேற்றம் காட்டப்படும்.', qcount: 200, progress: true, sort: 6 },
    ];
    for (const r of rows) await tx`INSERT INTO exams ${tx(r)} ON CONFLICT (code) DO NOTHING`;
    await tx`INSERT INTO meta (k, v) VALUES ('exams_seeded', '1') ON CONFLICT DO NOTHING`;
  });
}

/** Adds the 'Subject-wise Mock Test' exam once (existing sites already have the first six). */
async function seedSubjectExam() {
  const [done] = await sql`SELECT 1 FROM meta WHERE k='exam_subject_seeded'`;
  if (done) return;
  await sql`INSERT INTO exams (code, name, description, qcount, sort) VALUES ('subject', 'Subject-wise Mock Test',
    'பாட வாரியான மாதிரித் தேர்வுகள் – ஒவ்வொரு பாடத்துக்கும் தனித் தேர்வு (பொதுத்தமிழ், அரசியலமைப்பு, வரலாறு, பொருளாதாரம், திறனறிவு …). வினா எண்ணிக்கைக்கு ஏற்ப நேரம்.', NULL, 7)
    ON CONFLICT (code) DO NOTHING`;
  await sql`INSERT INTO meta (k, v) VALUES ('exam_subject_seeded', '1') ON CONFLICT DO NOTHING`;
}

/** Districts with a single coaching venue (their DECGC): fill it in for students registered before venues existed. */
async function backfillVenues() {
  const { DISTRICT_LIST } = await import('./util');
  const { venueOptions } = await import('./venues');
  const pairs = DISTRICT_LIST.map(([ta, , code]) => [ta, venueOptions(code)]).filter(([, o]) => o.length === 1).map(([ta, o]) => [ta, o[0].code]);
  if (!pairs.length) return;
  await sql`UPDATE students s SET coaching_venue = v.code FROM (SELECT * FROM jsonb_to_recordset(${sql.json(pairs.map(([d, code]) => ({ d, code })))}) AS x(d text, code text)) v
    WHERE s.district = v.d AND s.coaching_venue IS NULL`;
}

/** Qualification became a dropdown: map old free-text entries (kept in qualification_old); unclear ones are asked at next login. */
async function migrateQualifications() {
  const { QUALIFICATIONS, mapQualification } = await import('./util');
  const rows = await sql`SELECT id, qualification FROM students WHERE qualification IS NOT NULL AND qualification <> ALL(${QUALIFICATIONS})`;
  for (const r of rows) {
    await sql`UPDATE students SET qualification_old = COALESCE(qualification_old, ${r.qualification}), qualification = ${mapQualification(r.qualification)} WHERE id=${r.id}`;
  }
}

/** Pending feedback that is only generic praise → Keep (see lib/feedbackFilter.js). */
async function autoKeepGeneric() {
  const { isGenericFeedback } = await import('./feedbackFilter');
  const rows = await sql`SELECT id, comment FROM feedback WHERE status='pending'`;
  const ids = rows.filter((r) => isGenericFeedback(r.comment)).map((r) => r.id);
  if (ids.length) await sql`UPDATE feedback SET status='kept', auto_kept=true WHERE id = ANY(${ids})`;
}

/** WhatsApp group for the TNPSC Gr2/2A Full Mock (shown after the test on the feedback page); editable in Admin → Exams. */
async function seedWhatsapp() {
  const [done] = await sql`SELECT 1 FROM meta WHERE k='wa_full_seeded'`;
  if (done) return;
  await sql`UPDATE exams SET whatsapp_link='https://chat.whatsapp.com/IOl28ds7OeE2oybuPYX5lA?s=cl&p=a&mlu=4&ilr=4' WHERE code='full' AND whatsapp_link IS NULL`;
  await sql`INSERT INTO meta (k, v) VALUES ('wa_full_seeded', '1') ON CONFLICT DO NOTHING`;
}

/** No last date any more: every existing test stays open, so students can write past tests any time. */
async function openAllTests() {
  const [done] = await sql`SELECT 1 FROM meta WHERE k='tests_open_ended'`;
  if (done) return;
  await sql`UPDATE tests SET end_at='2099-12-31T18:29:59Z' WHERE end_at < '2099-01-01'`;
  await sql`INSERT INTO meta (k, v) VALUES ('tests_open_ended', '1') ON CONFLICT DO NOTHING`;
}
