import { beforeEach, describe, expect, it, vi } from 'vitest';

const rows = [{ session_id: 'session-1', category: 'KIN', raw_score: 10, max_score: 15 }];
let outcome: 'retry' | 'success' | 'fail' = 'retry';
let calls = 0;
const updates: unknown[][] = [];

vi.mock('../config/database.js', () => ({
  pool: {
    query: vi.fn(async (sql: string, values: unknown[] = []) => {
      if (sql.startsWith('SELECT recommendation.session_id')) return { rowCount: rows.length, rows };
      updates.push([sql, ...values]);
      return { rowCount: 1, rows: [] };
    }),
  },
}));

vi.mock('../services/aiClient.js', () => ({
  requestRecommendation: vi.fn(async (_url: string, _key: string, _payload: unknown, _requestId: string) => {
    calls += 1;
    if (outcome === 'success' && calls > 1) return { ok: true, body: { status: 'draft', meta: { config_id: 'cfg-a', model: 'provider/model', prompt_version: 'p1' } } };
    return outcome === 'fail' ? { ok: false, code: 'LLM_QUOTA_EXCEEDED', retryable: false } : { ok: false, code: 'LLM_UPSTREAM_ERROR', retryable: true };
  }),
}));

const { enqueueRecommendation } = await import('../services/aiQueue.js');

async function flushPromises() {
  for (let index = 0; index < 8; index += 1) await Promise.resolve();
}

describe('AI queue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    calls = 0;
    updates.length = 0;
    outcome = 'retry';
  });

  it('retries a retryable error once after two seconds', async () => {
    enqueueRecommendation('rec-1');
    await flushPromises();
    expect(calls).toBe(1);
    await vi.advanceTimersByTimeAsync(1999);
    await flushPromises();
    expect(calls).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    await flushPromises();
    expect(calls).toBe(2);
    expect(updates.some(([sql]) => String(sql).includes("status = 'failed'"))).toBe(true);
    vi.useRealTimers();
  });

  it('stores successful AI response metadata', async () => {
    outcome = 'success';
    enqueueRecommendation('rec-2');
    await flushPromises();
    expect(calls).toBe(1);
    await vi.advanceTimersByTimeAsync(2000);
    await flushPromises();
    expect(calls).toBe(2);
    expect(updates.some(([sql]) => String(sql).includes("status = 'ready'"))).toBe(true);
    vi.useRealTimers();
  });

  it('marks non-retryable errors failed', async () => {
    outcome = 'fail';
    enqueueRecommendation('rec-3');
    await vi.waitFor(() => expect(calls).toBe(1));
    expect(updates.some(([sql]) => String(sql).includes("status = 'failed'"))).toBe(true);
    vi.useRealTimers();
  });
});
