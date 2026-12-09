import { describe, expect, it, vi } from 'vitest';
import { requestRecommendation, type RecommendationPayload } from '../services/aiClient.js';

const payload: RecommendationPayload = {
  assessment_id: 'assessment-uuid',
  test: { code: 'MINAT_BAKAT_V1', version: '1.0' },
  scores: [{ dimension_code: 'KIN', dimension_name: 'Kinestetik', score: 10, max_score: 15 }],
  options: { max_recommendations: 3 },
};

function response(status: number, body: unknown, headers = new Headers()): Response {
  return new Response(JSON.stringify(body), { status, headers });
}

describe('AI client', () => {
  it('sends only contract payload keys and returns success payload', async () => {
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const sent = JSON.parse(String(init?.body));
      expect(Object.keys(sent).sort()).toEqual(['assessment_id', 'options', 'scores', 'test']);
      expect(JSON.stringify(sent)).not.toMatch(/full_name|email|participant_code|user_id/);
      expect(new Headers(init?.headers).get('X-API-Key')).toBe('secret');
      return response(200, { status: 'draft', meta: { config_id: 'cfg-a', model: 'provider/model', prompt_version: 'p1' } });
    });

    const result = await requestRecommendation('http://mock', 'secret', payload, 'request-id', fetchMock);
    expect(result.ok).toBe(true);
  });

  it.each([
    [401, 'UNAUTHORIZED', false],
    [413, 'PAYLOAD_TOO_LARGE', false],
    [422, 'INVALID_INPUT', false],
    [429, 'RATE_LIMITED', true],
    [502, 'LLM_UPSTREAM_ERROR', true],
    [502, 'LLM_OUTPUT_INVALID', true],
    [503, 'LLM_QUOTA_EXCEEDED', false],
    [503, 'LLM_NOT_CONFIGURED', false],
    [504, 'LLM_TIMEOUT', true],
    [500, 'INTERNAL_ERROR', true],
  ])('maps HTTP %i %s', async (status, code, retryable) => {
    const result = await requestRecommendation('http://mock', 'secret', payload, 'request-id', async () => response(status, { error: { code, retryable } }));
    expect(result).toMatchObject({ ok: false, code, retryable });
  });

  it('uses Retry-After for 429', async () => {
    const headers = new Headers({ 'Retry-After': '4' });
    const result = await requestRecommendation('http://mock', 'secret', payload, 'request-id', async () => response(429, { error: { code: 'RATE_LIMITED', retryable: true } }, headers));
    expect(result).toMatchObject({ ok: false, retryAfterMs: 4000 });
  });

  it('marks network failures unreachable', async () => {
    const result = await requestRecommendation('http://mock', 'secret', payload, 'request-id', async () => { throw new Error('offline'); });
    expect(result).toMatchObject({ ok: false, code: 'AI_UNREACHABLE', retryable: false });
  });
});
