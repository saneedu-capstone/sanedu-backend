import { Router } from 'express';
import { createCrudController } from '../controllers/base.controller.js';
import {
  aiRecommendationController,
  answerController,
  assessmentSessionController,
  categoryScoreController,
  consultantReviewController,
  participantController,
  questionController,
  userController,
} from '../controllers/index.js';

function crudRouter<T>(controller: ReturnType<typeof createCrudController<T>>): Router {
  return Router()
    .get('/', controller.list)
    .post('/', controller.create)
    .get('/:id', controller.getById)
    .patch('/:id', controller.update)
    .delete('/:id', controller.remove);
}

export const apiRouter = Router();

apiRouter.use('/users', crudRouter(userController));
apiRouter.use('/participants', crudRouter(participantController));
apiRouter.use('/questions', crudRouter(questionController));
apiRouter.use('/assessment-sessions', crudRouter(assessmentSessionController));
apiRouter.use('/answers', crudRouter(answerController));
apiRouter.use('/category-scores', crudRouter(categoryScoreController));
apiRouter.use('/ai-recommendations', crudRouter(aiRecommendationController));
apiRouter.use('/consultant-reviews', crudRouter(consultantReviewController));
