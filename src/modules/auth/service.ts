import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { randomBytes } from 'node:crypto';
import { env } from '../../config/env.js';
import { pool } from '../../config/database.js';
import { AppError } from '../../types/app-error.js';
import type { LoginInput, RegisterInput } from './schema.js';

const TOKEN_TTL = {
  student: 4 * 60 * 60,
  consultant: 60 * 60,
} as const;

type UserRole = keyof typeof TOKEN_TTL;

type UserRow = {
  id: string;
  email: string;
  role: UserRole;
  password_hash: string;
  participant_code: string | null;
  full_name: string | null;
};

function tokenResponse(user: Pick<UserRow, 'id' | 'email' | 'role'>) {
  const expiresIn = TOKEN_TTL[user.role];

  return {
    access_token: jwt.sign({ role: user.role }, env.jwtSecret, { subject: user.id, expiresIn }),
    token_type: 'Bearer' as const,
    expires_in: expiresIn,
    user: { user_id: user.id, role: user.role, email: user.email },
  };
}

function participantCode(): string {
  return `SE-${randomBytes(4).toString('hex').slice(0, 6).toUpperCase()}`;
}

async function findUser(email: string): Promise<UserRow | null> {
  const result = await pool.query<UserRow>(
    `SELECT u.id, u.email, u.role, u.password_hash, p.participant_code, p.full_name
     FROM users u
     LEFT JOIN participants p ON p.user_id = u.id
     WHERE u.email = $1`,
    [email.toLowerCase()],
  );

  return result.rows[0] ?? null;
}

export async function register(input: RegisterInput) {
  const email = input.email.toLowerCase();
  const existing = await pool.query('SELECT 1 FROM users WHERE email = $1', [email]);

  if (existing.rowCount) {
    throw new AppError(409, 'EMAIL_ALREADY_REGISTERED', 'Email sudah terdaftar.');
  }

  const passwordHash = await argon2.hash(input.password);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const user = await client.query<{ id: string; email: string }>('INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id, email', [email, passwordHash, 'student']).catch((error: unknown) => {
      if (typeof error === 'object' && error && 'code' in error && error.code === '23505') {
        throw new AppError(409, 'EMAIL_ALREADY_REGISTERED', 'Email sudah terdaftar.');
      }
      throw error;
    });

    let participant: { participant_code: string; full_name: string } | undefined;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        const inserted = await client.query<{ participant_code: string; full_name: string }>('INSERT INTO participants (user_id, participant_code, full_name) VALUES ($1, $2, $3) RETURNING participant_code, full_name', [user.rows[0].id, participantCode(), input.full_name.trim()]);
        participant = inserted.rows[0];
        break;
      } catch (error) {
        if (!(typeof error === 'object' && error && 'code' in error && error.code === '23505' && attempt < 4)) {
          throw error;
        }
      }
    }

    if (!participant) {
      throw new AppError(500, 'INTERNAL_ERROR', 'Kode peserta tidak dapat dibuat.');
    }

    await client.query('COMMIT');

    return {
      ...tokenResponse({ id: user.rows[0].id, email: user.rows[0].email, role: 'student' }),
      participant,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function login(input: LoginInput) {
  const user = await findUser(input.email);

  if (!user || !(await argon2.verify(user.password_hash, input.password))) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email atau password salah.');
  }

  return tokenResponse(user);
}

export async function me(userId: string) {
  const result = await pool.query<UserRow>(
    `SELECT u.id, u.email, u.role, p.participant_code, p.full_name
     FROM users u
     LEFT JOIN participants p ON p.user_id = u.id
     WHERE u.id = $1`,
    [userId],
  );
  const user = result.rows[0];

  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Pengguna tidak ditemukan.');
  }

  return {
    user_id: user.id,
    role: user.role,
    email: user.email,
    participant: user.participant_code && user.full_name ? { participant_code: user.participant_code, full_name: user.full_name } : null,
  };
}
