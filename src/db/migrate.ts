import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../config/database.js';

const projectDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const schemaFile = path.join(projectDirectory, 'schema_mvp_v2.sql');

async function migrate(): Promise<void> {
  const client = await pool.connect();

  try {
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');

    const migrationName = path.basename(schemaFile);
    const applied = await client.query<{ name: string }>('SELECT name FROM schema_migrations WHERE name = $1', [migrationName]);

    if (!applied.rowCount) {
      const sql = await readFile(schemaFile, 'utf8');
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [migrationName]);
      await client.query('COMMIT');
    }
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

migrate().catch((error: unknown) => {
  console.error('Migration failed', error);
  process.exitCode = 1;
});
