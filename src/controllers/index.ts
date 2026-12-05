import { createCrudController } from './base.controller.js';
import {
  aiRecommendationService,
  answerService,
  dimensionService,
  optionService,
  participantService,
  questionService,
  testSessionService,
  userService,
} from '../services/index.js';

export const userController = createCrudController(userService);
export const participantController = createCrudController(participantService);
export const dimensionController = createCrudController(dimensionService);
export const questionController = createCrudController(questionService);
export const optionController = createCrudController(optionService);
export const testSessionController = createCrudController(testSessionService);
export const answerController = createCrudController(answerService);
export const aiRecommendationController = createCrudController(aiRecommendationService);
