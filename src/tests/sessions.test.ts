import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Session = { id: string; userId: string; status: 'in_progress' | 'scored' };
const questions = [
  { id: 1, number: 1, category: 'KIN', statement: 'Saya menjalani hidup yang aktif' },
  { id: 28, number: 28, category: 'R', statement: 'Memperbaiki alat-alat listrik' },
];
const sessions = new Map<string, Session>();
const answers = new Map<string, Map<number, number>>();
let failSave = false;

vi.mock('../config/database.js', () => {
  const pool = {
    query: vi.fn(async (sql: string, values: unknown[] = []) => {
      if (['BEGIN', 'COMMIT'].includes(sql)) return { rowCount: 0, rows: [] };
      if (sql === 'ROLLBACK') {
        failSave = false;
        return { rowCount: 0, rows: [] };
      }
      if (sql.includes('SELECT id, number, statement FROM questions')) return { rowCount: questions.length, rows: questions.map(({ id, number, statement }) => ({ id, number, statement })) };
      if (sql.includes('SELECT id FROM participants WHERE user_id')) return { rowCount: 1, rows: [{ id: `participant-${values[0]}` }] };
      if (sql.includes('SELECT id, status FROM assessment_sessions WHERE participant_id')) {
        const session = [...sessions.values()].find((item) => item.userId === String(values[0]).replace('participant-', ''));
        return { rowCount: session ? 1 : 0, rows: session ? [{ id: session.id, status: session.status }] : [] };
      }
      if (sql.startsWith('INSERT INTO assessment_sessions')) {
        const userId = String(values[0]).replace('participant-', '');
        const session = { id: `session-${userId}`, userId, status: 'in_progress' as const };
        sessions.set(session.id, session);
        answers.set(session.id, new Map());
        return { rowCount: 1, rows: [{ id: session.id, status: session.status }] };
      }
      if (sql.includes('SELECT session.id, session.status')) {
        const session = sessions.get(String(values[0]));
        return { rowCount: session?.userId === values[1] ? 1 : 0, rows: session?.userId === values[1] ? [session] : [] };
      }
      if (sql.includes('SELECT question_id, value FROM answers')) {
        const rows = [...(answers.get(String(values[0])) ?? [])].map(([question_id, value]) => ({ question_id, value }));
        return { rowCount: rows.length, rows };
      }
      if (sql.includes('SELECT id, number FROM questions WHERE id')) {
        const ids = values[0] as number[];
        const rows = questions.filter((question) => ids.includes(question.id)).map(({ id, number }) => ({ id, number }));
        return { rowCount: rows.length, rows };
      }
      if (sql.startsWith('INSERT INTO answers')) {
        if (failSave) throw new Error('forced failure');
        const [sessionId, ids, answerValues] = values as [string, number[], number[]];
        ids.forEach((id, index) => answers.get(sessionId)!.set(id, answerValues[index]));
        return { rowCount: 1, rows: [] };
      }
      if (sql.includes('SELECT COUNT(*)')) return { rowCount: 1, rows: [{ count: String(answers.get(String(values[0]))?.size ?? 0) }] };
      throw new Error(`Unexpected SQL: ${sql}`);
    }),
    connect: vi.fn(async () => ({ query: pool.query, release() {} })),
  };
  return { pool };
});

const { app } = await import('../app.js');

function token(userId: string) {
  return jwt.sign({ role: 'student' }, process.env.JWT_SECRET!, { subject: userId, expiresIn: 60 });
}

describe('student sessions', () => {
  beforeEach(() => {
    sessions.clear();
    answers.clear();
    failSave = false;
  });

  it('hides question categories', async () => {
    const response = await request(app).get('/api/v1/questions').set('Authorization', `Bearer ${token('student-a')}`);

    expect(response.status).toBe(200);
    expect(response.body.questions[0]).not.toHaveProperty('category');
    expect(response.body.questions[0].group).toBe('bakat-1');
    expect(response.body.questions[1].group).toBe('minat-1');
  });

  it('rejects another student reading or saving answers', async () => {
    const owner = await request(app).post('/api/v1/sessions').set('Authorization', `Bearer ${token('student-a')}`);
    const otherToken = `Bearer ${token('student-b')}`;
    const read = await request(app).get(`/api/v1/sessions/${owner.body.session_id}/answers`).set('Authorization', otherToken);
    const write = await request(app).put(`/api/v1/sessions/${owner.body.session_id}/answers`).set('Authorization', otherToken).send({ answers: [{ question_id: 1, value: 4 }] });

    expect(read.status).toBe(403);
    expect(write.status).toBe(403);
  });

  it('rolls back all answers when one is invalid', async () => {
    const created = await request(app).post('/api/v1/sessions').set('Authorization', `Bearer ${token('student-a')}`);
    const response = await request(app).put(`/api/v1/sessions/${created.body.session_id}/answers`).set('Authorization', `Bearer ${token('student-a')}`).send({ answers: [{ question_id: 1, value: 4 }, { question_id: 28, value: 2 }] });
    const stored = await request(app).get(`/api/v1/sessions/${created.body.session_id}/answers`).set('Authorization', `Bearer ${token('student-a')}`);

    expect(response.status).toBe(422);
    expect(stored.body.answers).toEqual([]);
  });

  it('rolls back when a database write fails', async () => {
    const created = await request(app).post('/api/v1/sessions').set('Authorization', `Bearer ${token('student-a')}`);
    failSave = true;
    const response = await request(app).put(`/api/v1/sessions/${created.body.session_id}/answers`).set('Authorization', `Bearer ${token('student-a')}`).send({ answers: [{ question_id: 1, value: 4 }, { question_id: 28, value: 1 }] });

    expect(response.status).toBe(500);
    expect(answers.get(created.body.session_id)?.size).toBe(0);
  });
});
