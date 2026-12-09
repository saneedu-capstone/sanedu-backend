import { randomUUID } from 'node:crypto';
import { pool } from '../config/database.js';
import { dimensions } from './scoring.js';
import { requestRecommendation, type RecommendationPayload } from './aiClient.js';

type Job = { recommendationId: string; attempts: number };
const queue: Job[] = [];
let active = 0;
const startedAt: number[] = [];

export function enqueueRecommendation(recommendationId: string): void {
  queue.push({ recommendationId, attempts: 0 });
  void drain();
}

async function drain(): Promise<void> {
  while (active < 3 && queue.length) {
    const now = Date.now();
    while (startedAt.length && now - startedAt[0] >= 60_000) startedAt.shift();
    if (startedAt.length >= 30) return;
    const job = queue.shift()!;
    active += 1;
    startedAt.push(now);
    void run(job).finally(() => { active -= 1; void drain(); });
  }
}

async function run(job: Job): Promise<void> {
  const row = await pool.query<{ session_id: string; category: string; raw_score: number; max_score: number }>('SELECT recommendation.session_id, score.category, score.raw_score, score.max_score FROM ai_recommendations recommendation JOIN category_scores score ON score.session_id = recommendation.session_id WHERE recommendation.id = $1', [job.recommendationId]);
  if (!row.rowCount) return;
  const names = new Map(dimensions.map((dimension) => [dimension.code, dimension.name]));
  const payload: RecommendationPayload = { assessment_id: row.rows[0].session_id, test: { code: 'MINAT_BAKAT_V1', version: '1.0' }, scores: row.rows.map((score) => ({ dimension_code: score.category, dimension_name: names.get(score.category) ?? score.category, score: score.raw_score, max_score: score.max_score })), options: { max_recommendations: 3 } };
  await pool.query('UPDATE ai_recommendations SET input_payload = $2::jsonb WHERE id = $1', [job.recommendationId, JSON.stringify(payload)]);
  const result = await requestRecommendation(process.env.AI_SERVICE_URL ?? '', process.env.AI_SERVICE_API_KEY ?? '', payload, randomUUID());
  if (result.ok) {
    const meta = result.body.meta as { config_id?: string; model?: string; prompt_version?: string } | undefined;
    await pool.query("UPDATE ai_recommendations SET status = 'ready', output_payload = $2::jsonb, config_id = $3, model_name = $4, prompt_version = $5, error_code = NULL WHERE id = $1", [job.recommendationId, JSON.stringify(result.body), meta?.config_id ?? null, meta?.model ?? null, meta?.prompt_version ?? null]);
    return;
  }
  if (result.retryable && job.attempts === 0) {
    setTimeout(() => {
      queue.push({ ...job, attempts: 1 });
      void drain();
    }, result.retryAfterMs ?? 2000);
    return;
  }
  await pool.query("UPDATE ai_recommendations SET status = 'failed', error_code = $2 WHERE id = $1", [job.recommendationId, result.code]);
}

export async function recoverInterruptedRecommendations(): Promise<void> {
  await pool.query("UPDATE ai_recommendations SET status = 'failed', error_code = 'INTERRUPTED' WHERE status = 'pending' AND created_at < NOW() - INTERVAL '2 minutes'");
}
