import {
  aiRecommendations,
  answers,
  assessmentSessions,
  categoryScores,
  consultantReviews,
  participants,
  questions,
  users,
} from '../db/schema.js';
import { BaseRepository } from './base.repository.js';

export const userRepository = new BaseRepository(users, users.id, ['email', 'password_hash', 'role']);

export const participantRepository = new BaseRepository(participants, participants.id, [
  'user_id',
  'participant_code',
  'full_name',
]);

export const questionRepository = new BaseRepository(
  questions,
  questions.id,
  ['number', 'category', 'statement'],
  'number',
);

export const assessmentSessionRepository = new BaseRepository(assessmentSessions, assessmentSessions.id, [
  'participant_id',
  'status',
  'result_released_at',
]);

export const answerRepository = new BaseRepository(
  answers,
  answers.id,
  ['session_id', 'question_id', 'value'],
  'number',
);

export const categoryScoreRepository = new BaseRepository(
  categoryScores,
  categoryScores.id,
  ['session_id', 'category', 'raw_score', 'max_score', 'is_top'],
  'number',
);

export const aiRecommendationRepository = new BaseRepository(aiRecommendations, aiRecommendations.id, [
  'session_id',
  'status',
  'error_code',
  'config_id',
  'model_name',
  'prompt_version',
  'input_payload',
  'output_payload',
]);

export const consultantReviewRepository = new BaseRepository(consultantReviews, consultantReviews.id, [
  'ai_recommendation_id',
  'reviewer_id',
  'status',
  'final_text',
  'reviewed_at',
]);
