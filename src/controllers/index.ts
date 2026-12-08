import {
  aiRecommendationService,
  answerService,
  assessmentSessionService,
  categoryScoreService,
  consultantReviewService,
  participantService,
  questionService,
  userService,
} from '../services/index.js';
import { createCrudController } from './base.controller.js';

export const userController = createCrudController(userService);
export const participantController = createCrudController(participantService);
export const questionController = createCrudController(questionService);
export const assessmentSessionController = createCrudController(assessmentSessionService);
export const answerController = createCrudController(answerService);
export const categoryScoreController = createCrudController(categoryScoreService);
export const aiRecommendationController = createCrudController(aiRecommendationService);
export const consultantReviewController = createCrudController(consultantReviewService);
