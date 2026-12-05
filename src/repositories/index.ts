import { BaseRepository } from './base.repository.js';

export const userRepository = new BaseRepository('users', 'id', ['name', 'email', 'password_hash']);
export const participantRepository = new BaseRepository('participants', 'id', ['participant_code', 'full_name', 'school', 'education_level', 'school_track']);
export const dimensionRepository = new BaseRepository('dimensions', 'code', ['code', 'name', 'max_score']);
export const questionRepository = new BaseRepository('questions', 'id', ['order_no', 'text']);
export const optionRepository = new BaseRepository('options', 'id', ['question_id', 'label', 'dimension_code', 'points']);
export const testSessionRepository = new BaseRepository('test_sessions', 'id', ['participant_id', 'test_code', 'scoring_version', 'status', 'scores', 'submitted_at', 'scored_at']);
export const answerRepository = new BaseRepository('answers', 'id', ['session_id', 'question_id', 'option_id']);
export const aiRecommendationRepository = new BaseRepository('ai_recommendations', 'id', ['session_id', 'status', 'output', 'error_code', 'review_status', 'edited_content', 'reviewed_by', 'reviewed_at']);
