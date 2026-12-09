import { enqueueRecommendation } from '../../services/aiQueue.js';
import { dimensions } from '../../services/scoring.js';
import { pool } from '../../config/database.js';
import { AppError } from '../../types/app-error.js';
import type { z } from 'zod';
import type { listSessionsSchema, reviewSchema } from './schema.js';

type ListQuery = z.infer<typeof listSessionsSchema>;
type ReviewInput = z.infer<typeof reviewSchema>;

const dimensionMap = new Map(dimensions.map((dimension) => [dimension.code, dimension]));

export async function listSessions(query: ListQuery) {
  const filters: string[] = [];
  const values: unknown[] = [];
  const add = (sql: string, value?: unknown) => { if (value !== undefined) { values.push(value); filters.push(sql.replace('?', `$${values.length}`)); } else filters.push(sql); };
  if (query.status) add('session.status = ?', query.status);
  if (query.released) add(query.released === 'true' ? 'session.result_released_at IS NOT NULL' : 'session.result_released_at IS NULL');
  if (query.q) {
    values.push(`%${query.q}%`);
    filters.push(`(participant.full_name ILIKE $${values.length} OR participant.participant_code ILIKE $${values.length})`);
  }
  if (query.top_category) add("EXISTS (SELECT 1 FROM category_scores score WHERE score.session_id = session.id AND score.category = ? AND score.is_top)", query.top_category);
  if (query.major) add("EXISTS (SELECT 1 FROM ai_recommendations recommendation WHERE recommendation.id = latest_recommendation.id AND EXISTS (SELECT 1 FROM jsonb_array_elements(recommendation.output_payload->'recommendations') item WHERE item->>'major' ILIKE ?))", `%${query.major}%`);
  if (query.review_status === 'none') add('latest_review.id IS NULL');
  if (query.review_status && query.review_status !== 'none') add('latest_review.status = ?', query.review_status);
  const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  const offset = (query.page - 1) * query.page_size;
  values.push(query.page_size, offset);
  const sql = `SELECT session.id AS session_id, participant.participant_code, participant.full_name, session.status, session.result_released_at, session.created_at, latest_recommendation.status AS ai_status, latest_recommendation.output_payload, latest_recommendation.id AS recommendation_id, latest_review.status AS review_status, latest_review.ai_recommendation_id AS review_recommendation_id, ARRAY(SELECT score.category FROM category_scores score WHERE score.session_id = session.id AND score.is_top) AS top_categories, COUNT(*) OVER()::int AS total FROM assessment_sessions session JOIN participants participant ON participant.id = session.participant_id LEFT JOIN LATERAL (SELECT * FROM ai_recommendations recommendation WHERE recommendation.session_id = session.id ORDER BY recommendation.created_at DESC LIMIT 1) latest_recommendation ON true LEFT JOIN LATERAL (SELECT review.* FROM consultant_reviews review JOIN ai_recommendations recommendation ON recommendation.id = review.ai_recommendation_id WHERE recommendation.session_id = session.id ORDER BY review.reviewed_at DESC LIMIT 1) latest_review ON true ${where} ORDER BY session.created_at DESC LIMIT $${values.length - 1} OFFSET $${values.length}`;
  const result = await pool.query<any>(sql, values);
  return { items: result.rows.map((row) => ({ session_id: row.session_id, participant_code: row.participant_code, full_name: row.full_name, status: row.status, ai_status: row.ai_status ?? null, released: Boolean(row.result_released_at), top_categories: row.top_categories, recommended_majors: row.output_payload?.recommendations?.slice(0, 3).map((item: any) => ({ rank: item.rank, major: item.major, field: item.field })) ?? null, review_status: row.review_status ?? null, review_outdated: Boolean(row.review_recommendation_id && row.recommendation_id && row.review_recommendation_id !== row.recommendation_id), created_at: row.created_at })), page: query.page, page_size: query.page_size, total: result.rows[0]?.total ?? 0 };
}

export async function sessionDetail(sessionId: string) {
  const session = await pool.query<any>('SELECT session.id, session.status, session.created_at, session.result_released_at, participant.participant_code, participant.full_name FROM assessment_sessions session JOIN participants participant ON participant.id = session.participant_id WHERE session.id = $1', [sessionId]);
  if (!session.rowCount) throw new AppError(404, 'NOT_FOUND', 'Sesi tidak ditemukan.');
  const [scores, recommendation, review] = await Promise.all([
    pool.query<any>('SELECT category, raw_score, max_score, is_top FROM category_scores WHERE session_id = $1 ORDER BY category', [sessionId]),
    pool.query<any>("SELECT * FROM ai_recommendations WHERE session_id = $1 ORDER BY created_at DESC LIMIT 1", [sessionId]),
    pool.query<any>('SELECT review.id, review.status, review.final_text, review.reviewed_at FROM consultant_reviews review JOIN ai_recommendations recommendation ON recommendation.id = review.ai_recommendation_id WHERE recommendation.session_id = $1 ORDER BY review.reviewed_at DESC LIMIT 1', [sessionId]),
  ]);
  const item = session.rows[0]; const ai = recommendation.rows[0];
  return { session_id: item.id, status: item.status, created_at: item.created_at, result_released_at: item.result_released_at, participant: { participant_code: item.participant_code, full_name: item.full_name }, scores: scores.rows.map((score) => ({ category: score.category, name: dimensionMap.get(score.category)?.name, domain: dimensionMap.get(score.category)?.domain, score: score.raw_score, max_score: score.max_score, is_top: score.is_top })), ai: { latest_status: ai?.status ?? null, error_code: ai?.error_code ?? null, draft: ai?.status === 'ready' ? { recommendation_id: ai.id, config_id: ai.config_id, model_name: ai.model_name, prompt_version: ai.prompt_version, created_at: ai.created_at, output: ai.output_payload } : null }, review: review.rows[0] ? { review_id: review.rows[0].id, status: review.rows[0].status, final_text: review.rows[0].final_text, reviewed_at: review.rows[0].reviewed_at } : null };
}

export async function regenerate(sessionId: string) {
  const client = await pool.connect();
  try { await client.query('BEGIN'); const session = await client.query<any>('SELECT status FROM assessment_sessions WHERE id = $1 FOR UPDATE', [sessionId]); if (!session.rowCount) throw new AppError(404, 'NOT_FOUND', 'Sesi tidak ditemukan.'); if (session.rows[0].status === 'in_progress') throw new AppError(409, 'SESSION_NOT_SCORED', 'Sesi belum dinilai.'); const pending = await client.query("SELECT 1 FROM ai_recommendations WHERE session_id = $1 AND status = 'pending' AND created_at > NOW() - INTERVAL '2 minutes'", [sessionId]); if (pending.rowCount) throw new AppError(409, 'AI_ALREADY_PENDING', 'Rekomendasi AI masih diproses.'); const created = await client.query<{ id: string }>("INSERT INTO ai_recommendations (session_id, status, input_payload) VALUES ($1, 'pending', '{}'::jsonb) RETURNING id", [sessionId]); await client.query('COMMIT'); enqueueRecommendation(created.rows[0].id); return { recommendation_id: created.rows[0].id, status: 'pending' }; } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
}

export async function reviewRecommendation(recommendationId: string, reviewerId: string, input: ReviewInput) {
  const client = await pool.connect();
  try { await client.query('BEGIN'); const recommendation = await client.query<any>('SELECT recommendation.id, recommendation.status, session.result_released_at FROM ai_recommendations recommendation JOIN assessment_sessions session ON session.id = recommendation.session_id WHERE recommendation.id = $1 FOR UPDATE', [recommendationId]); if (!recommendation.rowCount) throw new AppError(404, 'NOT_FOUND', 'Rekomendasi tidak ditemukan.'); if (recommendation.rows[0].result_released_at) throw new AppError(409, 'RESULT_ALREADY_RELEASED', 'Hasil sudah dirilis.'); if (recommendation.rows[0].status !== 'ready') throw new AppError(409, 'RECOMMENDATION_NOT_READY', 'Draf AI belum siap.'); const review = await client.query<any>('INSERT INTO consultant_reviews (ai_recommendation_id, reviewer_id, status, final_text) VALUES ($1, $2, $3, $4) ON CONFLICT (ai_recommendation_id) DO UPDATE SET reviewer_id = EXCLUDED.reviewer_id, status = EXCLUDED.status, final_text = EXCLUDED.final_text, reviewed_at = NOW() RETURNING id, status, reviewed_at', [recommendationId, reviewerId, input.status, 'final_text' in input ? input.final_text : null]); await client.query('COMMIT'); return { review_id: review.rows[0].id, status: review.rows[0].status, reviewed_at: review.rows[0].reviewed_at }; } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
}

export async function release(sessionId: string) {
  const result = await pool.query<any>("UPDATE assessment_sessions SET result_released_at = NOW(), status = 'reviewed' WHERE id = $1 AND status IN ('scored', 'reviewed') AND result_released_at IS NULL RETURNING id, result_released_at", [sessionId]);
  if (!result.rowCount) { const found = await pool.query<any>('SELECT status, result_released_at FROM assessment_sessions WHERE id = $1', [sessionId]); if (!found.rowCount) throw new AppError(404, 'NOT_FOUND', 'Sesi tidak ditemukan.'); if (found.rows[0].result_released_at) throw new AppError(409, 'RESULT_ALREADY_RELEASED', 'Hasil sudah dirilis.'); throw new AppError(409, 'SESSION_NOT_SCORED', 'Sesi belum dinilai.'); }
  return { session_id: result.rows[0].id, result_released_at: result.rows[0].result_released_at };
}
