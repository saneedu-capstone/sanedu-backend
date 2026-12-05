import type { QueryResultRow } from 'pg';
import { AppError } from '../types/app-error.js';

type Repository<T extends QueryResultRow> = {
  findAll(): Promise<T[]>;
  findById(id: string): Promise<T | null>;
  create(data: Record<string, unknown>): Promise<T>;
  update(id: string, data: Record<string, unknown>): Promise<T | null>;
  delete(id: string): Promise<boolean>;
};

export class BaseService<T extends QueryResultRow> {
  constructor(private readonly repository: Repository<T>) {}

  findAll(): Promise<T[]> {
    return this.repository.findAll();
  }

  async findById(id: string): Promise<T> {
    const entity = await this.repository.findById(id);
    if (!entity) throw new AppError(404, 'Data tidak ditemukan');
    return entity;
  }

  create(data: Record<string, unknown>): Promise<T> {
    return this.repository.create(data);
  }

  async update(id: string, data: Record<string, unknown>): Promise<T> {
    const entity = await this.repository.update(id, data);
    if (!entity) throw new AppError(404, 'Data tidak ditemukan');
    return entity;
  }

  async delete(id: string): Promise<void> {
    if (!(await this.repository.delete(id))) throw new AppError(404, 'Data tidak ditemukan');
  }
}
