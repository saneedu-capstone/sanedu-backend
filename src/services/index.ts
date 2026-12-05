import { BaseService } from './base.service.js';
import {
  aiRecommendationRepository,
  answerRepository,
  dimensionRepository,
  optionRepository,
  participantRepository,
  questionRepository,
  testSessionRepository,
  userRepository,
} from '../repositories/index.js';

export const userService = new BaseService(userRepository);
export const participantService = new BaseService(participantRepository);
export const dimensionService = new BaseService(dimensionRepository);
export const questionService = new BaseService(questionRepository);
export const optionService = new BaseService(optionRepository);
export const testSessionService = new BaseService(testSessionRepository);
export const answerService = new BaseService(answerRepository);
export const aiRecommendationService = new BaseService(aiRecommendationRepository);
