import argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import { pool } from '../../config/database.js';
import { AppError } from '../../types/app-error.js';
import type { CreateUserInput, ListUsersInput, UpdateUserInput } from './schema.js';

type UserRow = {
  id: string;
  email: string;
  role: 'student' | 'consultant';
  participant_code: string | null;
  full_name: string | null;
};

function participantCode(): string {
  return `SE-${randomBytes(4).toString('hex').slice(0, 6).toUpperCase()}`;
}

export async function listUsers(input: ListUsersInput) {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (input.role) {
    params.push(input.role);
    conditions.push(`u.role = $${params.length}`);
  }

  if (input.q) {
    params.push(`%${input.q}%`);
    conditions.push(`(u.email ILIKE $${params.length} OR p.full_name ILIKE $${params.length})`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const countResult = await pool.query<{ total: string }>(
    `SELECT COUNT(*)::text AS total
     FROM users u
     LEFT JOIN participants p ON p.user_id = u.id
     ${where}`,
    params,
  );

  const total = Number(countResult.rows[0]?.total ?? 0);
  const offset = (input.page - 1) * input.page_size;

  params.push(input.page_size, offset);
  const rows = await pool.query<UserRow>(
    `SELECT u.id, u.email, u.role, p.participant_code, p.full_name
     FROM users u
     LEFT JOIN participants p ON p.user_id = u.id
     ${where}
     ORDER BY u.email ASC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );

  return {
    data: rows.rows,
    meta: {
      page: input.page,
      page_size: input.page_size,
      total,
      total_pages: Math.ceil(total / input.page_size),
    },
  };
}

export async function getUserById(id: string) {
  const result = await pool.query<UserRow>(
    `SELECT u.id, u.email, u.role, p.participant_code, p.full_name
     FROM users u
     LEFT JOIN participants p ON p.user_id = u.id
     WHERE u.id = $1`,
    [id],
  );

  if (!result.rows[0]) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User tidak ditemukan.');
  }

  return result.rows[0];
}

export async function createUser(input: CreateUserInput) {
  const email = input.email.toLowerCase();
  const existing = await pool.query('SELECT 1 FROM users WHERE email = $1', [email]);

  if (existing.rowCount) {
    throw new AppError(409, 'EMAIL_ALREADY_REGISTERED', 'Email sudah terdaftar.');
  }

  const passwordHash = await argon2.hash(input.password);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const userResult = await client.query<{ id: string; email: string; role: 'student' | 'consultant' }>(
      'INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id, email, role',
      [email, passwordHash, input.role],
    );

    const user = userResult.rows[0];
    let participant: { participant_code: string; full_name: string } | null = null;

    if (input.role === 'student' || input.full_name) {
      const fullName = input.full_name?.trim() || email.split('@')[0];

      for (let attempt = 0; attempt < 5; attempt += 1) {
        try {
          const inserted = await client.query<{ participant_code: string; full_name: string }>(
            'INSERT INTO participants (user_id, participant_code, full_name) VALUES ($1, $2, $3) RETURNING participant_code, full_name',
            [user.id, participantCode(), fullName],
          );
          participant = inserted.rows[0];
          break;
        } catch (error) {
          if (!(typeof error === 'object' && error && 'code' in error && error.code === '23505' && attempt < 4)) {
            throw error;
          }
        }
      }
    }

    await client.query('COMMIT');

    return {
      ...user,
      participant_code: participant?.participant_code ?? null,
      full_name: participant?.full_name ?? null,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function updateUser(id: string, input: UpdateUserInput) {
  const existing = await getUserById(id);

  if (input.email && input.email.toLowerCase() !== existing.email) {
    const duplicate = await pool.query('SELECT 1 FROM users WHERE email = $1 AND id <> $2', [input.email.toLowerCase(), id]);
    if (duplicate.rowCount) {
      throw new AppError(409, 'EMAIL_ALREADY_REGISTERED', 'Email sudah terdaftar.');
    }
  }

  const updates: string[] = [];
  const params: unknown[] = [];

  if (input.email) {
    params.push(input.email.toLowerCase());
    updates.push(`email = $${params.length}`);
  }

  if (input.password) {
    params.push(await argon2.hash(input.password));
    updates.push(`password_hash = $${params.length}`);
  }

  if (input.role) {
    params.push(input.role);
    updates.push(`role = $${params.length}`);
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    if (updates.length) {
      params.push(id);
      await client.query(`UPDATE users SET ${updates.join(', ')} WHERE id = $${params.length}`, params);
    }

    if (input.full_name) {
      const updatedParticipant = await client.query(
        'UPDATE participants SET full_name = $1 WHERE user_id = $2',
        [input.full_name.trim(), id],
      );

      if (!updatedParticipant.rowCount) {
        await client.query(
          'INSERT INTO participants (user_id, participant_code, full_name) VALUES ($1, $2, $3)',
          [id, participantCode(), input.full_name.trim()],
        );
      }
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  return getUserById(id);
}

export async function deleteUser(id: string) {
  await getUserById(id);

  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM participants WHERE user_id = $1', [id]);
    await client.query('DELETE FROM users WHERE id = $1', [id]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  return { deleted: true, id };
}
