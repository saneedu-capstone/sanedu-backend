import express from 'express';

const allowed = new Set(['assessment_id', 'test', 'scores', 'options']);
const app = express();
app.use(express.json({ limit: '16kb' }));

app.get('/v1/health', (_request, response) => response.json({ status: 'ok', service: 'sanedu-ai', version: '0.1.0', contract_version: '0.1', llm: { configured: true, config_id: 'cfg-a' } }));

app.post('/v1/recommendations', (request, response) => {
  const extra = Object.keys(request.body).filter((key) => !allowed.has(key));
  if (!request.header('X-API-Key')) return response.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'API key salah.', retryable: false, request_id: request.header('X-Request-ID'), details: null } });
  if (extra.length) return response.status(422).json({ error: { code: 'INVALID_INPUT', message: 'Field di luar skema.', retryable: false, request_id: request.header('X-Request-ID'), details: extra } });
  const scenario = request.query.scenario;
  if (scenario === 'rate') return response.status(429).set('Retry-After', '2').json({ error: { code: 'RATE_LIMITED', retryable: true, request_id: request.header('X-Request-ID'), details: null } });
  if (scenario === 'upstream') return response.status(502).json({ error: { code: 'LLM_UPSTREAM_ERROR', retryable: true, request_id: request.header('X-Request-ID'), details: null } });
  if (scenario === 'quota') return response.status(503).json({ error: { code: 'LLM_QUOTA_EXCEEDED', retryable: false, request_id: request.header('X-Request-ID'), details: null } });
  response.json({ assessment_id: request.body.assessment_id, status: 'draft', interpretation: { summary: 'Draf', dominant_dimensions: ['I'], dimension_notes: [] }, recommendations: ['Teknik Informatika', 'Sistem Informasi'], disclaimer: 'Draf wajib ditinjau.', meta: { contract_version: '0.1', config_id: 'cfg-a', model: 'provider/model-name', prompt_version: 'p1', generated_at: new Date().toISOString(), latency_ms: 1 } });
});

app.listen(Number(process.env.PORT ?? 8000));
