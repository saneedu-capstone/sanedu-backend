# Sanedu Backend

REST API backend untuk digitalisasi tes minat bakat Sanedu.

## Menjalankan

1. Salin `.env.example` menjadi `.env`.
2. Buat database PostgreSQL sesuai `DATABASE_URL`.
3. `npm install`
4. `npm run migrate`
5. `npm run seed:consultant`
6. `npm run seed:questions`
7. `npm run dev`
8. `curl -i http://localhost:5000/api/v1/health`

Mock AI lokal: `npm run mock:ai`.

## Variabel env

`PORT`, `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, `AI_SERVICE_URL`, `AI_SERVICE_API_KEY`, `CONSULTANT_EMAIL`, `CONSULTANT_PASSWORD`.

## Migrasi dan seed

- `npm run migrate`: menerapkan `schema_mvp_v2.sql`, dicatat pada `schema_migrations`.
- `npm run seed:consultant`: membuat atau memperbarui akun konsultan dari env.
- `npm run seed:questions`: memasukkan 237 soal dari `TES MINAT BAKAT.md`.

## Tes

`npm test`, `npm run typecheck`, `npm run build`.

## Contoh curl

```bash
curl -X POST http://localhost:5000/api/v1/auth/register -H 'Content-Type: application/json' -d '{"full_name":"Adinda","email":"adinda@example.com","password":"password123"}'
curl -X POST http://localhost:5000/api/v1/auth/login -H 'Content-Type: application/json' -d '{"email":"consultant@example.com","password":"..."}'
curl http://localhost:5000/api/v1/auth/me -H "Authorization: Bearer $TOKEN"
curl http://localhost:5000/api/v1/questions -H "Authorization: Bearer $STUDENT"
curl -X POST http://localhost:5000/api/v1/sessions -H "Authorization: Bearer $STUDENT"
curl http://localhost:5000/api/v1/sessions/$SESSION/answers -H "Authorization: Bearer $STUDENT"
curl -X PUT http://localhost:5000/api/v1/sessions/$SESSION/answers -H "Authorization: Bearer $STUDENT" -H 'Content-Type: application/json' -d '{"answers":[{"question_id":1,"value":4}]}'
curl -X POST http://localhost:5000/api/v1/sessions/$SESSION/submit -H "Authorization: Bearer $STUDENT"
curl http://localhost:5000/api/v1/results/me -H "Authorization: Bearer $STUDENT"
curl 'http://localhost:5000/api/v1/admin/sessions?major=Statistika' -H "Authorization: Bearer $CONSULTANT"
curl http://localhost:5000/api/v1/admin/sessions/$SESSION -H "Authorization: Bearer $CONSULTANT"
curl -X POST http://localhost:5000/api/v1/admin/sessions/$SESSION/regenerate -H "Authorization: Bearer $CONSULTANT"
curl -X POST http://localhost:5000/api/v1/admin/recommendations/$RECOMMENDATION/review -H "Authorization: Bearer $CONSULTANT" -H 'Content-Type: application/json' -d '{"status":"edited","final_text":"Teks akhir"}'
curl -X POST http://localhost:5000/api/v1/admin/sessions/$SESSION/release -H "Authorization: Bearer $CONSULTANT"
```
