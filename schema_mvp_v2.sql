-- Skema MVP Sanedu (A26-CS078) v2 - PostgreSQL / Supabase
-- Disesuaikan dengan Kontrak API Layanan AI Sanedu (draf v0.1).
-- Asumsi: 1 jenis tes, tiap opsi jawaban memberi poin ke 1 dimensi.
-- Aturan scoring ada di kode backend; versinya dicatat di test_sessions.scoring_version.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (                      -- konsultan
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL
);

CREATE TABLE participants (               -- siswa
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_code VARCHAR(30) NOT NULL UNIQUE,
  full_name        VARCHAR(150) NOT NULL,   -- PII: jangan dikirim ke layanan AI
  school           VARCHAR(150),            -- PII: jangan dikirim ke layanan AI
  education_level  VARCHAR(10) CHECK (education_level IN ('SMP','SMA','SMK','MA')),
  school_track     VARCHAR(10) CHECK (school_track IN ('IPA','IPS','BAHASA','KEJURUAN','LAINNYA')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE dimensions (                 -- sumber dimension_code/name/max_score untuk kontrak AI
  code      VARCHAR(30) PRIMARY KEY,
  name      VARCHAR(100) NOT NULL,
  max_score NUMERIC(6,2) NOT NULL CHECK (max_score > 0)
);

CREATE TABLE questions (
  id        SERIAL PRIMARY KEY,
  order_no  INT  NOT NULL UNIQUE,
  text      TEXT NOT NULL
);

CREATE TABLE options (
  id             SERIAL PRIMARY KEY,
  question_id    INT  NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  label          TEXT NOT NULL,
  dimension_code VARCHAR(30) NOT NULL REFERENCES dimensions(code),
  points         NUMERIC(5,2) NOT NULL DEFAULT 1
);

CREATE TABLE test_sessions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),  -- = assessment_id (acak, bukan turunan identitas)
  participant_id  UUID NOT NULL REFERENCES participants(id),
  test_code       VARCHAR(30) NOT NULL DEFAULT 'MINAT_BAKAT_V1',  -- test.code
  scoring_version VARCHAR(20) NOT NULL DEFAULT '1.0',             -- test.version
  status          VARCHAR(20) NOT NULL DEFAULT 'in_progress'
                  CHECK (status IN ('in_progress','submitted','scored')),
  scores          JSONB,                                          -- {"R":18,"I":27,...}
  submitted_at    TIMESTAMPTZ,
  scored_at       TIMESTAMPTZ
);

CREATE TABLE answers (
  id          SERIAL PRIMARY KEY,
  session_id  UUID NOT NULL REFERENCES test_sessions(id) ON DELETE CASCADE,
  question_id INT  NOT NULL REFERENCES questions(id),
  option_id   INT  NOT NULL REFERENCES options(id),
  UNIQUE (session_id, question_id)
);

CREATE TABLE ai_recommendations (         -- draf AI + review konsultan
  id             SERIAL PRIMARY KEY,
  session_id     UUID NOT NULL REFERENCES test_sessions(id) ON DELETE CASCADE,
  status         VARCHAR(10) NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending','ready','failed')),
  output         JSONB,        -- respons AI utuh: interpretation, recommendations, disclaimer, meta
  error_code     VARCHAR(40),  -- error.code dari layanan AI bila status = failed
  review_status  VARCHAR(10) CHECK (review_status IN ('approved','edited','rejected')),
  edited_content JSONB,
  reviewed_by    UUID REFERENCES users(id),
  reviewed_at    TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Picu ulang dari dasbor = INSERT baris baru. Draf aktif = baris terbaru per sesi.
CREATE INDEX idx_ai_session_latest ON ai_recommendations(session_id, created_at DESC);

-- Supabase: cegah akses lewat anon key
ALTER TABLE users              ENABLE ROW LEVEL SECURITY;
ALTER TABLE participants       ENABLE ROW LEVEL SECURITY;
ALTER TABLE dimensions         ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions          ENABLE ROW LEVEL SECURITY;
ALTER TABLE options            ENABLE ROW LEVEL SECURITY;
ALTER TABLE test_sessions      ENABLE ROW LEVEL SECURITY;
ALTER TABLE answers            ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_recommendations ENABLE ROW LEVEL SECURITY;
