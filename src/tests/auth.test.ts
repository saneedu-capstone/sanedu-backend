import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const users = new Map<string, { id: string; email: string; password: string; role: 'student' | 'consultant'; participant_code?: string; full_name?: string }>();
let userSequence = 1;

vi.mock('argon2', () => ({
  default: {
    hash: async (value: string) => `hashed:${value}`,
    verify: async (hash: string, value: string) => hash === `hashed:${value}`,
  },
}));

vi.mock('../config/database.js', () => {
  const pool = {
    query: vi.fn(async (sql: string, values: unknown[] = []) => {
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rowCount: 0, rows: [] };

      if (sql.includes('SELECT 1 FROM users WHERE email')) {
        return { rowCount: users.has(String(values[0])) ? 1 : 0, rows: [] };
      }

      if (sql.startsWith('INSERT INTO users')) {
        const email = String(values[0]);
        const user = { id: `user-${userSequence}`, email, password: String(values[1]), role: values[2] as 'student' };
        userSequence += 1;
        users.set(email, user);
        return { rowCount: 1, rows: [{ id: user.id, email }] };
      }

      if (sql.startsWith('INSERT INTO participants')) {
        const user = [...users.values()].find((item) => item.id === values[0]);
        if (!user) throw Object.assign(new Error('missing user'), { code: '23503' });
        user.participant_code = String(values[1]);
        user.full_name = String(values[2]);
        return { rowCount: 1, rows: [{ participant_code: user.participant_code, full_name: user.full_name }] };
      }

      if (sql.includes('FROM users u')) {
        const value = String(values[0]);
        const user = sql.includes('WHERE u.email') ? users.get(value) : [...users.values()].find((item) => item.id === value);
        return { rowCount: user ? 1 : 0, rows: user ? [{ id: user.id, email: user.email, role: user.role, password_hash: user.password, participant_code: user.participant_code ?? null, full_name: user.full_name ?? null }] : [] };
      }

      throw new Error(`Unexpected SQL: ${sql}`);
    }),
    connect: vi.fn(async () => ({ query: pool.query, release() {} })),
  };

  return { pool };
});

const { app } = await import('../app.js');
const { pool } = await import('../config/database.js');

describe('auth', () => {
  beforeEach(() => {
    users.clear();
    userSequence = 1;
    users.set('consultant@example.com', { id: 'consultant-1', email: 'consultant@example.com', password: 'hashed:secret-password', role: 'consultant' });
    vi.mocked(pool.query).mockClear();
  });

  it('registers a student', async () => {
    const response = await request(app).post('/api/v1/auth/register').send({ full_name: 'Adinda Putri', email: 'Adinda@Example.com', password: 'password123' });

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({ role: 'student', email: 'adinda@example.com' });
    expect(response.body.participant.participant_code).toMatch(/^SE-[A-F0-9]{6}$/);
    expect(response.body.expires_in).toBe(14400);
  });

  it('rejects duplicate email', async () => {
    await request(app).post('/api/v1/auth/register').send({ full_name: 'Adinda', email: 'adinda@example.com', password: 'password123' });
    const response = await request(app).post('/api/v1/auth/register').send({ full_name: 'Adinda', email: 'adinda@example.com', password: 'password123' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_ALREADY_REGISTERED');
  });

  it('rejects invalid credentials', async () => {
    const response = await request(app).post('/api/v1/auth/login').send({ email: 'consultant@example.com', password: 'wrong-password' });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects missing token', async () => {
    const response = await request(app).get('/api/v1/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects student access to admin', async () => {
    const registered = await request(app).post('/api/v1/auth/register').send({ full_name: 'Adinda', email: 'adinda@example.com', password: 'password123' });
    const response = await request(app).get('/api/v1/admin/sessions').set('Authorization', `Bearer ${registered.body.access_token}`);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('allows consultant access to admin', async () => {
    const loggedIn = await request(app).post('/api/v1/auth/login').send({ email: 'consultant@example.com', password: 'secret-password' });
    const response = await request(app).get('/api/v1/admin/sessions').set('Authorization', `Bearer ${loggedIn.body.access_token}`);

    expect(loggedIn.body.expires_in).toBe(3600);
    expect(response.status).toBe(200);
  });
});

