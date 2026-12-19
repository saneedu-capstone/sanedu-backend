import { pool } from '../../config/database.js';
import { enqueueRecommendation } from '../../services/aiQueue.js';
import { calculateScores, dimensions } from '../../services/scoring.js';
import { AppError } from '../../types/app-error.js';
import type { AnswersInput } from './schema.js';

type SessionRow = { id: string; status: 'in_progress' | 'scored' | 'reviewed' };

async function ownedSession(sessionId: string, userId: string): Promise<SessionRow> {
  const result = await pool.query<SessionRow>(`SELECT session.id, session.status FROM assessment_sessions session JOIN participants participant ON participant.id = session.participant_id WHERE session.id = $1 AND participant.user_id = $2`, [sessionId, userId]);
  if (!result.rowCount) throw new AppError(403, 'FORBIDDEN', 'Sesi bukan milik Anda.');
  return result.rows[0];
}

export async function listQuestions() {
  const result = await pool.query<{ id: number; number: number; statement: string }>('SELECT id, number, statement FROM questions ORDER BY number');
  return { total: result.rowCount ?? 0, questions: result.rows.map((question) => ({ ...question, answer_type: question.number <= 27 ? 'likert_5' : 'binary', group: question.number <= 9 ? 'bakat-1' : question.number <= 18 ? 'bakat-2' : question.number <= 27 ? 'bakat-3' : question.number <= 91 ? 'minat-1' : question.number <= 155 ? 'minat-2' : 'minat-3' })) };
}

export async function createSession(userId: string) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const participant = await client.query<{ id: string }>('SELECT id FROM participants WHERE user_id = $1 FOR UPDATE', [userId]);
    if (!participant.rowCount) throw new AppError(403, 'FORBIDDEN', 'Akun bukan siswa.');
    const existing = await client.query<SessionRow>('SELECT id, status FROM assessment_sessions WHERE participant_id = $1', [participant.rows[0].id]);
    if (existing.rowCount) {
      await client.query('COMMIT');
      return { session_id: existing.rows[0].id, status: existing.rows[0].status, created: false };
    }
    const created = await client.query<SessionRow>('INSERT INTO assessment_sessions (participant_id) VALUES ($1) RETURNING id, status', [participant.rows[0].id]);
    await client.query('COMMIT');
    return { session_id: created.rows[0].id, status: created.rows[0].status, created: true };
  } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
}

export async function getAnswers(sessionId: string, userId: string) {
  const session = await ownedSession(sessionId, userId);
  const answers = await pool.query<{ question_id: number; value: number }>('SELECT question_id, value FROM answers WHERE session_id = $1 ORDER BY question_id', [sessionId]);
  return { session_id: session.id, status: session.status, answers: answers.rows };
}

export async function saveAnswers(sessionId: string, userId: string, input: AnswersInput) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const session = await client.query<SessionRow>(`SELECT session.id, session.status FROM assessment_sessions session JOIN participants participant ON participant.id = session.participant_id WHERE session.id = $1 AND participant.user_id = $2 FOR UPDATE`, [sessionId, userId]);
    if (!session.rowCount) throw new AppError(403, 'FORBIDDEN', 'Sesi bukan milik Anda.');
    if (session.rows[0].status !== 'in_progress') throw new AppError(409, 'SESSION_LOCKED', 'Sesi tidak dapat diubah.');
    const ids = input.answers.map((answer) => answer.question_id);
    const questions = await client.query<{ id: number; number: number }>('SELECT id, number FROM questions WHERE id = ANY($1::smallint[])', [ids]);
    if (questions.rowCount !== ids.length) throw new AppError(422, 'INVALID_INPUT', 'Ada question_id tidak valid.');
    const numbers = new Map(questions.rows.map((question) => [question.id, question.number]));
    for (const [index, answer] of input.answers.entries()) {
      const number = numbers.get(answer.question_id)!;
      if (!(number <= 27 ? answer.value >= 1 && answer.value <= 5 : answer.value === 0 || answer.value === 1)) throw new AppError(422, 'INVALID_INPUT', 'Ada jawaban yang tidak valid.', [{ field: `answers[${index}].value`, message: number <= 27 ? 'Harus 1 sampai 5.' : 'Harus 0 atau 1.' }]);
    }
    await client.query('INSERT INTO answers (session_id, question_id, value) SELECT $1::uuid, * FROM unnest($2::smallint[], $3::smallint[]) ON CONFLICT (session_id, question_id) DO UPDATE SET value = EXCLUDED.value', [sessionId, ids, input.answers.map((answer) => answer.value)]);
    const answered = await client.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM answers WHERE session_id = $1', [sessionId]);
    await client.query('COMMIT');
    return { saved: input.answers.length, answered_total: Number(answered.rows[0].count), total_questions: 237 };
  } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
}

export async function submitSession(sessionId: string, userId: string) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const session = await client.query<SessionRow>(`SELECT session.id, session.status FROM assessment_sessions session JOIN participants participant ON participant.id = session.participant_id WHERE session.id = $1 AND participant.user_id = $2 FOR UPDATE`, [sessionId, userId]);
    if (!session.rowCount) throw new AppError(403, 'FORBIDDEN', 'Sesi bukan milik Anda.');
    if (session.rows[0].status !== 'in_progress') throw new AppError(409, 'ALREADY_SUBMITTED', 'Sesi sudah dikirim.');
    const answered = await client.query<{ question_id: number; value: number }>('SELECT question_id, value FROM answers WHERE session_id = $1 ORDER BY question_id', [sessionId]);
    const questions = await client.query<{ id: number; number: number; category: string }>('SELECT id, number, category FROM questions ORDER BY number');
    const answerIds = new Set(answered.rows.map((answer) => answer.question_id));
    const missing = questions.rows.filter((question) => !answerIds.has(question.id)).map((question) => question.number);
    if (missing.length) throw new AppError(422, 'INCOMPLETE_ANSWERS', 'Masih ada jawaban kosong.', missing);
    const scores = calculateScores(answered.rows, questions.rows);
    await client.query('INSERT INTO category_scores (session_id, category, raw_score, max_score, is_top) SELECT $1::uuid, * FROM unnest($2::varchar[], $3::int[], $4::int[], $5::boolean[])', [sessionId, scores.map((score) => score.category), scores.map((score) => score.raw_score), scores.map((score) => score.max_score), scores.map((score) => score.is_top)]);
    await client.query("UPDATE assessment_sessions SET status = 'scored' WHERE id = $1", [sessionId]);
    const recommendation = await client.query<{ id: string }>("INSERT INTO ai_recommendations (session_id, status, input_payload) VALUES ($1, 'pending', $2::jsonb) RETURNING id", [sessionId, JSON.stringify({})]);
    await client.query('COMMIT');
    enqueueRecommendation(recommendation.rows[0].id);
    return { session_id: sessionId, status: 'scored', message: 'Jawaban diterima. Hasil sedang ditinjau konsultan.' };
  } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
}

export async function getResult(userId: string) {
  const session = await pool.query<{ id: string; result_released_at: Date | null }>('SELECT session.id, session.result_released_at FROM assessment_sessions session JOIN participants participant ON participant.id = session.participant_id WHERE participant.user_id = $1', [userId]);
  if (!session.rowCount) throw new AppError(404, 'NOT_FOUND', 'Sesi belum dibuat.');
  if (!session.rows[0].result_released_at) return { released: false, message: 'Hasil sedang ditinjau konsultan.' };
  const [participant, scores, review] = await Promise.all([
    pool.query<{ full_name: string; participant_code: string }>('SELECT full_name, participant_code FROM participants WHERE user_id = $1', [userId]),
    pool.query<{ category: string; raw_score: number; max_score: number; is_top: boolean }>('SELECT category, raw_score, max_score, is_top FROM category_scores WHERE session_id = $1 ORDER BY category', [session.rows[0].id]),
    pool.query<{ final_text: string | null }>('SELECT review.final_text FROM consultant_reviews review JOIN ai_recommendations recommendation ON recommendation.id = review.ai_recommendation_id WHERE recommendation.session_id = $1 ORDER BY review.reviewed_at DESC LIMIT 1', [session.rows[0].id]),
  ]);
  const map = new Map(dimensions.map((dimension) => [dimension.code, dimension]));
  return { released: true, released_at: session.rows[0].result_released_at.toISOString(), participant: participant.rows[0], scores: scores.rows.map((score) => { const dimension = map.get(score.category)!; return { category: score.category, name: dimension.name, domain: dimension.domain, score: score.raw_score, max_score: score.max_score, is_top: score.is_top }; }), recommendation: review.rows[0]?.final_text ? { text: review.rows[0].final_text } : null };
}

