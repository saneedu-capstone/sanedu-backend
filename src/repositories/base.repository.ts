import type { QueryResultRow } from 'pg';
import { pool } from '../config/database.js';

export class BaseRepository<T extends QueryResultRow> {
  constructor(
    private readonly table: string,
    private readonly idColumn: string,
    private readonly columns: readonly string[],
  ) {}

  async findAll(): Promise<T[]> {
    const result = await pool.query<T>(`SELECT * FROM ${this.table} ORDER BY ${this.idColumn}`);
    return result.rows;
  }

  async findById(id: string): Promise<T | null> {
    const result = await pool.query<T>(`SELECT * FROM ${this.table} WHERE ${this.idColumn} = $1`, [id]);
    return result.rows[0] ?? null;
  }

  async create(data: Record<string, unknown>): Promise<T> {
    const fields = this.pick(data);
    const names = Object.keys(fields);
    const values = Object.values(fields);
    const placeholders = values.map((_, index) => `$${index + 1}`).join(', ');
    const result = await pool.query<T>(`INSERT INTO ${this.table} (${names.join(', ')}) VALUES (${placeholders}) RETURNING *`, values);
    return result.rows[0];
  }

  async update(id: string, data: Record<string, unknown>): Promise<T | null> {
    const fields = this.pick(data);
    const names = Object.keys(fields);

    if (!names.length) return this.findById(id);

    const values = Object.values(fields);
    const sets = names.map((name, index) => `${name} = $${index + 1}`).join(', ');
    const result = await pool.query<T>(`UPDATE ${this.table} SET ${sets} WHERE ${this.idColumn} = $${values.length + 1} RETURNING *`, [...values, id]);
    return result.rows[0] ?? null;
  }

  async delete(id: string): Promise<boolean> {
    const result = await pool.query(`DELETE FROM ${this.table} WHERE ${this.idColumn} = $1`, [id]);
    return result.rowCount === 1;
  }

  private pick(data: Record<string, unknown>): Record<string, unknown> {
    return Object.fromEntries(Object.entries(data).filter(([key, value]) => this.columns.includes(key) && value !== undefined));
  }
}
