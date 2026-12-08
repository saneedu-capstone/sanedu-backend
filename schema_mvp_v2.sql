
-- =========================================
-- DATABASE: san_edu_tmb
-- Tes Minat Bakat San Edu (A26-CS078)
-- PostgreSQL
-- =========================================

-- UUID generator
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- =========================================
-- ENUM TYPES
-- =========================================

CREATE TYPE session_status AS ENUM (
    'in_progress',
    'scored',
    'reviewed'
);

CREATE TYPE ai_status AS ENUM (
    'pending',
    'ready',
    'failed'
);

CREATE TYPE user_role AS ENUM (
    'student',
    'consultant'
);

CREATE TYPE review_status AS ENUM (
    'approved',
    'edited',
    'rejected'
);

-- =========================================
-- TABLE: users
-- =========================================

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role user_role NOT NULL
);

-- =========================================
-- TABLE: participants
-- =========================================

CREATE TABLE participants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE,
    participant_code VARCHAR(20) NOT NULL UNIQUE,
    full_name VARCHAR(150) NOT NULL,

    CONSTRAINT fk_participants_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
);

-- =========================================
-- TABLE: questions
-- =========================================

CREATE TABLE questions (
    id SMALLINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    number SMALLINT NOT NULL UNIQUE,
    category VARCHAR(20) NOT NULL,
    statement TEXT NOT NULL,

    CONSTRAINT chk_question_number
        CHECK (number BETWEEN 1 AND 237)
);

-- =========================================
-- TABLE: assessment_sessions
-- =========================================

CREATE TABLE assessment_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    participant_id UUID NOT NULL UNIQUE,
    status session_status NOT NULL DEFAULT 'in_progress',
    result_released_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_sessions_participant
        FOREIGN KEY (participant_id)
        REFERENCES participants(id)
);

-- =========================================
-- TABLE: answers
-- =========================================

CREATE TABLE answers (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    session_id UUID NOT NULL,
    question_id SMALLINT NOT NULL,
    value SMALLINT NOT NULL,

    CONSTRAINT fk_answers_session
        FOREIGN KEY (session_id)
        REFERENCES assessment_sessions(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_answers_question
        FOREIGN KEY (question_id)
        REFERENCES questions(id),

    CONSTRAINT uq_answers_session_question
        UNIQUE (session_id, question_id)
);

-- =========================================
-- TABLE: category_scores
-- =========================================

CREATE TABLE category_scores (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    session_id UUID NOT NULL,
    category VARCHAR(20) NOT NULL,
    raw_score INT NOT NULL,
    max_score INT NOT NULL,
    is_top BOOLEAN NOT NULL DEFAULT FALSE,

    CONSTRAINT fk_scores_session
        FOREIGN KEY (session_id)
        REFERENCES assessment_sessions(id)
        ON DELETE CASCADE,

    CONSTRAINT uq_scores_session_category
        UNIQUE (session_id, category),

    CONSTRAINT chk_scores_raw
        CHECK (raw_score >= 0),

    CONSTRAINT chk_scores_max
        CHECK (max_score > 0 AND raw_score <= max_score)
);

-- =========================================
-- TABLE: ai_recommendations
-- =========================================

CREATE TABLE ai_recommendations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL,
    status ai_status NOT NULL DEFAULT 'pending',
    error_code VARCHAR(40),
    config_id VARCHAR(50),
    model_name VARCHAR(100),
    prompt_version VARCHAR(20),
    input_payload JSONB NOT NULL,
    output_payload JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_recommendations_session
        FOREIGN KEY (session_id)
        REFERENCES assessment_sessions(id)
        ON DELETE CASCADE
);

-- =========================================
-- TABLE: consultant_reviews
-- =========================================

CREATE TABLE consultant_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ai_recommendation_id UUID NOT NULL UNIQUE,
    reviewer_id UUID NOT NULL,
    status review_status NOT NULL,
    final_text TEXT,
    reviewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_reviews_recommendation
        FOREIGN KEY (ai_recommendation_id)
        REFERENCES ai_recommendations(id),

    CONSTRAINT fk_reviews_reviewer
        FOREIGN KEY (reviewer_id)
        REFERENCES users(id)
);

-- =========================================
-- INDEXES
-- =========================================

CREATE INDEX idx_answers_session
    ON answers(session_id);

CREATE INDEX idx_scores_session
    ON category_scores(session_id);

CREATE INDEX idx_recommendations_session
    ON ai_recommendations(session_id);

CREATE INDEX idx_recommendations_status
    ON ai_recommendations(status);

CREATE INDEX idx_reviews_reviewer
    ON consultant_reviews(reviewer_id);

-- =========================================
-- END OF SCHEMA
-- =========================================
