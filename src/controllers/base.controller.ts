import type { RequestHandler } from 'express';
import type { QueryResultRow } from 'pg';

type Service<T extends QueryResultRow> = {
  findAll(): Promise<T[]>;
  findById(id: string): Promise<T>;
  create(data: Record<string, unknown>): Promise<T>;
  update(id: string, data: Record<string, unknown>): Promise<T>;
  delete(id: string): Promise<void>;
};

export function createCrudController<T extends QueryResultRow>(service: Service<T>) {
  const list: RequestHandler = async (_request, response, next) => {
    try {
      response.json(await service.findAll());
    } catch (error) {
      next(error);
    }
  };

  const getById: RequestHandler = async (request, response, next) => {
    try {
      response.json(await service.findById(String(request.params.id)));
    } catch (error) {
      next(error);
    }
  };

  const create: RequestHandler = async (request, response, next) => {
    try {
      response.status(201).json(await service.create(request.body));
    } catch (error) {
      next(error);
    }
  };

  const update: RequestHandler = async (request, response, next) => {
    try {
      response.json(await service.update(String(request.params.id), request.body));
    } catch (error) {
      next(error);
    }
  };

  const remove: RequestHandler = async (request, response, next) => {
    try {
      await service.delete(String(request.params.id));
      response.status(204).send();
    } catch (error) {
      next(error);
    }
  };

  return { list, getById, create, update, remove };
}
