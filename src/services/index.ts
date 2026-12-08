import {
  aiRecommendationRepository,
  answerRepository,
  assessmentSessionRepository,
  categoryScoreRepository,
  consultantReviewRepository,
  participantRepository,
  questionRepository,
  userRepository,
} from '../repositories/index.js';
import { BaseService } from './base.service.js';

export const userService = new BaseService(userRepository);
export const participantService = new BaseService(participantRepository);
export const questionService = new BaseService(questionRepository);
export const assessmentSessionService = new BaseService(assessmentSessionRepository);
export const answerService = new BaseService(answerRepository);
export const categoryScoreService = new BaseService(categoryScoreRepository);
export const aiRecommendationService = new BaseService(aiRecommendationRepository);
export const consultantReviewService = new BaseService(consultantReviewRepository);
