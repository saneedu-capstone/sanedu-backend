import { asc, eq, type InferInsertModel, type InferSelectModel } from 'drizzle-orm';
import type { AnyPgColumn, AnyPgTable } from 'drizzle-orm/pg-core';
import { db } from '../config/database.js';
import { AppError } from '../types/app-error.js';

export class BaseRepository<TTable extends AnyPgTable> {
  constructor(
    private readonly table: TTable,
    private readonly idColumn: AnyPgColumn,
    private readonly columns: readonly string[],
    private readonly idType: 'uuid' | 'number' = 'uuid',
  ) {}

  async findAll(): Promise<InferSelectModel<TTable>[]> {
    return (await db.select().from(this.table as AnyPgTable).orderBy(asc(this.idColumn))) as InferSelectModel<TTable>[];
  }

  async findById(id: string): Promise<InferSelectModel<TTable> | null> {
    const parsedId = this.parseId(id);
    const rows = await db.select().from(this.table as AnyPgTable).where(eq(this.idColumn, parsedId));
    return (rows[0] as InferSelectModel<TTable> | undefined) ?? null;
  }

  async create(data: Record<string, unknown>): Promise<InferSelectModel<TTable>> {
    const fields = this.pick(data) as InferInsertModel<TTable>;
    const rows = await db.insert(this.table).values(fields).returning();
    return rows[0] as InferSelectModel<TTable>;
  }

  async update(id: string, data: Record<string, unknown>): Promise<InferSelectModel<TTable> | null> {
    const fields = this.pick(data);
    if (!Object.keys(fields).length) return this.findById(id);

    const parsedId = this.parseId(id);
    const rows = await db
      .update(this.table)
      .set(fields as Partial<InferInsertModel<TTable>>)
      .where(eq(this.idColumn, parsedId))
      .returning();
    return ((rows as unknown[])[0] as InferSelectModel<TTable> | undefined) ?? null;
  }

  async delete(id: string): Promise<boolean> {
    const parsedId = this.parseId(id);
    const rows = await db.delete(this.table).where(eq(this.idColumn, parsedId)).returning();
    return rows.length > 0;
  }

  private parseId(id: string): string | number {
    if (this.idType === 'number') {
      const num = Number(id);
      if (!Number.isInteger(num) || num <= 0) {
        throw new AppError(400, 'INVALID_INPUT', 'ID tidak valid');
      }
      return num;
    }
    return id;
  }

  private pick(data: Record<string, unknown>): Record<string, unknown> {
    return Object.fromEntries(
      Object.entries(data).filter(([key, value]) => this.columns.includes(key) && value !== undefined),
    );
  }
}
