import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const sessionStatusEnum = pgEnum('session_status', ['in_progress', 'scored', 'reviewed']);
export const aiStatusEnum = pgEnum('ai_status', ['pending', 'ready', 'failed']);
export const userRoleEnum = pgEnum('user_role', ['student', 'consultant']);
export const reviewStatusEnum = pgEnum('review_status', ['approved', 'edited', 'rejected']);

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: varchar('email', { length: 150 }).notNull().unique(),
  password_hash: varchar('password_hash', { length: 255 }).notNull(),
  role: userRoleEnum('role').notNull(),
});

export const participants = pgTable('participants', {
  id: uuid('id').defaultRandom().primaryKey(),
  user_id: uuid('user_id')
    .notNull()
    .unique()
    .references(() => users.id),
  participant_code: varchar('participant_code', { length: 20 }).notNull().unique(),
  full_name: varchar('full_name', { length: 150 }).notNull(),
});

export const questions = pgTable('questions', {
  id: smallint('id').generatedAlwaysAsIdentity().primaryKey(),
  number: smallint('number').notNull().unique(),
  category: varchar('category', { length: 20 }).notNull(),
  statement: text('statement').notNull(),
});

export const assessmentSessions = pgTable('assessment_sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  participant_id: uuid('participant_id')
    .notNull()
    .unique()
    .references(() => participants.id),
  status: sessionStatusEnum('status').notNull().default('in_progress'),
  result_released_at: timestamp('result_released_at', { withTimezone: true }),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const answers = pgTable(
  'answers',
  {
    id: bigint('id', { mode: 'number' }).generatedAlwaysAsIdentity().primaryKey(),
    session_id: uuid('session_id')
      .notNull()
      .references(() => assessmentSessions.id, { onDelete: 'cascade' }),
    question_id: smallint('question_id')
      .notNull()
      .references(() => questions.id),
    value: smallint('value').notNull(),
  },
  (table) => [
    unique('uq_answers_session_question').on(table.session_id, table.question_id),
    index('idx_answers_session').on(table.session_id),
  ],
);

export const categoryScores = pgTable(
  'category_scores',
  {
    id: bigint('id', { mode: 'number' }).generatedAlwaysAsIdentity().primaryKey(),
    session_id: uuid('session_id')
      .notNull()
      .references(() => assessmentSessions.id, { onDelete: 'cascade' }),
    category: varchar('category', { length: 20 }).notNull(),
    raw_score: integer('raw_score').notNull(),
    max_score: integer('max_score').notNull(),
    is_top: boolean('is_top').notNull().default(false),
  },
  (table) => [
    unique('uq_scores_session_category').on(table.session_id, table.category),
    index('idx_scores_session').on(table.session_id),
  ],
);

export const aiRecommendations = pgTable(
  'ai_recommendations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    session_id: uuid('session_id')
      .notNull()
      .references(() => assessmentSessions.id, { onDelete: 'cascade' }),
    status: aiStatusEnum('status').notNull().default('pending'),
    error_code: varchar('error_code', { length: 40 }),
    config_id: varchar('config_id', { length: 50 }),
    model_name: varchar('model_name', { length: 100 }),
    prompt_version: varchar('prompt_version', { length: 20 }),
    input_payload: jsonb('input_payload').$type<Record<string, unknown>>().notNull(),
    output_payload: jsonb('output_payload').$type<Record<string, unknown> | null>(),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_recommendations_session').on(table.session_id),
    index('idx_recommendations_status').on(table.status),
  ],
);

export const consultantReviews = pgTable(
  'consultant_reviews',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ai_recommendation_id: uuid('ai_recommendation_id')
      .notNull()
      .unique()
      .references(() => aiRecommendations.id),
    reviewer_id: uuid('reviewer_id')
      .notNull()
      .references(() => users.id),
    status: reviewStatusEnum('status').notNull(),
    final_text: text('final_text'),
    reviewed_at: timestamp('reviewed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('idx_reviews_reviewer').on(table.reviewer_id)],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Participant = typeof participants.$inferSelect;
export type NewParticipant = typeof participants.$inferInsert;
export type Question = typeof questions.$inferSelect;
export type NewQuestion = typeof questions.$inferInsert;
export type AssessmentSession = typeof assessmentSessions.$inferSelect;
export type NewAssessmentSession = typeof assessmentSessions.$inferInsert;
export type Answer = typeof answers.$inferSelect;
export type NewAnswer = typeof answers.$inferInsert;
export type CategoryScore = typeof categoryScores.$inferSelect;
export type NewCategoryScore = typeof categoryScores.$inferInsert;
export type AiRecommendation = typeof aiRecommendations.$inferSelect;
export type NewAiRecommendation = typeof aiRecommendations.$inferInsert;
export type ConsultantReview = typeof consultantReviews.$inferSelect;
export type NewConsultantReview = typeof consultantReviews.$inferInsert;
