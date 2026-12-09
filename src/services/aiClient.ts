const allowedKeys = new Set(['assessment_id', 'test', 'scores', 'options']);

export type RecommendationPayload = {
  assessment_id: string;
  test: { code: 'MINAT_BAKAT_V1'; version: '1.0' };
  scores: Array<{ dimension_code: string; dimension_name: string; score: number; max_score: number }>;
  options: { max_recommendations: 3 };
};

export type AiResult = {
  ok: true;
  body: Record<string, unknown>;
} | {
  ok: false;
  code: string;
  retryable: boolean;
  retryAfterMs?: number;
};

function assertAllowed(value: unknown, path = ''): void {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  const keys = Object.keys(value);
  if (!path && keys.some((key) => !allowedKeys.has(key))) throw new Error('Payload AI mengandung field terlarang');
  for (const key of keys) assertAllowed((value as Record<string, unknown>)[key], `${path}.${key}`);
}

export async function requestRecommendation(url: string, apiKey: string, payload: RecommendationPayload, requestId: string, fetchImpl: typeof fetch = fetch): Promise<AiResult> {
  assertAllowed(payload);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  try {
    const response = await fetchImpl(`${url}/v1/recommendations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': apiKey, 'X-Request-ID': requestId },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const body = await response.json() as Record<string, unknown>;
    if (response.ok) return { ok: true, body };
    const error = body.error as { code?: string; retryable?: boolean } | undefined;
    const retryAfter = Number(response.headers.get('Retry-After'));
    return { ok: false, code: error?.code ?? 'INTERNAL_ERROR', retryable: Boolean(error?.retryable), retryAfterMs: Number.isFinite(retryAfter) ? retryAfter * 1000 : undefined };
  } catch {
    return { ok: false, code: 'AI_UNREACHABLE', retryable: false };
  } finally {
    clearTimeout(timeout);
  }
}
