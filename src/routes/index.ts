import { Router } from 'express';
import type { QueryResultRow } from 'pg';
import { createCrudController } from '../controllers/base.controller.js';
import { aiRecommendationController, answerController, dimensionController, optionController, participantController, questionController, testSessionController, userController } from '../controllers/index.js';

type Controller = ReturnType<typeof createCrudController<QueryResultRow>>;

function crudRouter(controller: Controller): Router {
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
apiRouter.use('/dimensions', crudRouter(dimensionController));
apiRouter.use('/questions', crudRouter(questionController));
apiRouter.use('/options', crudRouter(optionController));
apiRouter.use('/test-sessions', crudRouter(testSessionController));
apiRouter.use('/answers', crudRouter(answerController));
apiRouter.use('/ai-recommendations', crudRouter(aiRecommendationController));
