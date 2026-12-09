# Daftar Endpoint Backend Sanedu (v0.2, dengan autentikasi akun)

Prefix: `/api/v1`. Format JSON, field `snake_case`, waktu ISO 8601 UTC.

## Autentikasi

Semua endpoint memakai header `Authorization: Bearer <JWT>`, kecuali `register`, `login`, dan `health`.

| Peran | Cara dapat akun | Masa berlaku token (usulan) |
|---|---|---|
| `student` | Daftar sendiri lewat `/auth/register` | 4 jam (tes 237 butir bisa lama, jangan sampai kedaluwarsa di tengah pengerjaan) |
| `consultant` | Dibuat manual (seed), tidak ada registrasi | 1 jam |

Aturan akses:
- Endpoint siswa hanya untuk `role = student`, dan siswa hanya bisa mengakses **sesi miliknya sendiri**. Selain itu: 403 `FORBIDDEN`.
- Endpoint `/admin/*` hanya untuk `role = consultant`.
- Tidak ada refresh token di MVP. Setelah kedaluwarsa, pengguna login ulang.

Format error (semua endpoint):

```json
{
  "error": {
    "code": "INVALID_INPUT",
    "message": "Ada jawaban yang tidak valid.",
    "details": [{ "field": "answers[3].value", "message": "Harus 1 sampai 5" }],
    "request_id": "9d1c6a52-0f3e-4b8a-a7d2-1e5f9c3b8a10"
  }
}
```

Kode error: `UNAUTHORIZED` 401, `INVALID_CREDENTIALS` 401, `FORBIDDEN` 403, `NOT_FOUND` 404, `EMAIL_ALREADY_REGISTERED` 409, `SESSION_LOCKED` 409, `ALREADY_SUBMITTED` 409, `SESSION_NOT_SCORED` 409, `AI_ALREADY_PENDING` 409, `RECOMMENDATION_NOT_READY` 409, `RESULT_ALREADY_RELEASED` 409, `INVALID_INPUT` 422, `INCOMPLETE_ANSWERS` 422, `RATE_LIMITED` 429, `INTERNAL_ERROR` 500.

---

## Auth

### 1. POST /auth/register
Auth: tidak perlu. Selalu membuat akun `student`.

Request:
```json
{ "full_name": "Adinda Putri", "email": "adinda@example.com", "password": "minimal-8-karakter" }
```

Response 201:
```json
{
  "access_token": "<jwt>",
  "token_type": "Bearer",
  "expires_in": 14400,
  "user": { "user_id": "uuid", "role": "student", "email": "adinda@example.com" },
  "participant": { "participant_code": "SE-7K3Q9M", "full_name": "Adinda Putri" }
}
```
Error: `EMAIL_ALREADY_REGISTERED`, `INVALID_INPUT`, `RATE_LIMITED`.

### 2. POST /auth/login
Auth: tidak perlu. Dipakai siswa dan konsultan.

Request:
```json
{ "email": "adinda@example.com", "password": "..." }
```

Response 200:
```json
{
  "access_token": "<jwt>",
  "token_type": "Bearer",
  "expires_in": 14400,
  "user": { "user_id": "uuid", "role": "student", "email": "adinda@example.com" }
}
```
Error: `INVALID_CREDENTIALS`, `RATE_LIMITED`.

### 3. GET /auth/me
Auth: siswa atau konsultan.

Response 200:
```json
{
  "user_id": "uuid",
  "role": "student",
  "email": "adinda@example.com",
  "participant": { "participant_code": "SE-7K3Q9M", "full_name": "Adinda Putri" }
}
```
`participant` bernilai `null` untuk konsultan.

---

## Siswa (role: student)

### 4. GET /questions

Response 200:
```json
{
  "total": 237,
  "questions": [
    { "id": 1, "number": 1, "statement": "Saya menjalani hidup yang aktif", "answer_type": "likert_5", "group": "bakat-1" },
    { "id": 28, "number": 28, "statement": "Memperbaiki alat-alat listrik (seterika, dll)", "answer_type": "binary", "group": "minat-1" }
  ]
}
```
- `answer_type`: `likert_5` = nilai 1-5, `binary` = 1 (S) atau 0 (TS)
- Kolom `category` tidak pernah dikirim

### 5. POST /sessions
Tanpa body. Satu sesi per siswa (MVP).

Response 201 (sesi baru) atau 200 (sesi sudah ada):
```json
{ "session_id": "3f8b2c1e-9a4d-4e7b-b1c2-5d6e7f8a9b0c", "status": "in_progress" }
```

### 6. GET /sessions/:id/answers
Untuk melanjutkan pengerjaan setelah halaman dimuat ulang atau login ulang.

Response 200:
```json
{
  "session_id": "3f8b2c1e-9a4d-4e7b-b1c2-5d6e7f8a9b0c",
  "status": "in_progress",
  "answers": [ { "question_id": 1, "value": 4 }, { "question_id": 2, "value": 5 } ]
}
```

### 7. PUT /sessions/:id/answers

Request:
```json
{
  "answers": [
    { "question_id": 1, "value": 4 },
    { "question_id": 2, "value": 5 }
  ]
}
```

Response 200:
```json
{ "saved": 2, "answered_total": 27, "total_questions": 237 }
```
Error: `SESSION_LOCKED`, `INVALID_INPUT`, `FORBIDDEN`.

### 8. POST /sessions/:id/submit
Tanpa body.

Response 202:
```json
{
  "session_id": "3f8b2c1e-9a4d-4e7b-b1c2-5d6e7f8a9b0c",
  "status": "scored",
  "message": "Jawaban diterima. Hasil sedang ditinjau konsultan."
}
```
Error: `ALREADY_SUBMITTED`, `INCOMPLETE_ANSWERS` (details = nomor butir yang kosong).

### 9. GET /results/me
Menggantikan `GET /results/:token`.

Response 200, belum dirilis:
```json
{ "released": false, "message": "Hasil sedang ditinjau konsultan." }
```

Response 200, sudah dirilis:
```json
{
  "released": true,
  "released_at": "2026-12-12T03:00:00Z",
  "participant": { "full_name": "Adinda Putri", "participant_code": "SE-7K3Q9M" },
  "scores": [
    { "category": "INTRA", "name": "Intrapersonal", "domain": "talent", "score": 15, "max_score": 15, "is_top": true },
    { "category": "A", "name": "Artistic", "domain": "interest", "score": 9, "max_score": 11, "is_top": true }
  ],
  "recommendation": { "text": "Teks akhir dari konsultan..." }
}
```
- `recommendation` = `null` jika tidak ada teks akhir
- Draf AI mentah tidak pernah dikembalikan
- Error `NOT_FOUND` jika siswa belum punya sesi

---

## Konsultan (role: consultant)

### 10. GET /admin/sessions
Query: `page` (default 1), `page_size` (default 20, maks 100), `status` (`in_progress` | `scored` | `reviewed`), `released` (`true` | `false`), `q` (nama atau kode peserta), `top_category` (kode kategori, mis. `INTRA`), `major` (nama jurusan, pencarian sebagian tanpa membedakan huruf besar kecil), `review_status` (`approved` | `edited` | `rejected` | `none`).

Response 200:
```json
{
  "items": [
    {
      "session_id": "3f8b2c1e-9a4d-4e7b-b1c2-5d6e7f8a9b0c",
      "participant_code": "SE-7K3Q9M",
      "full_name": "Adinda Putri",
      "status": "scored",
      "ai_status": "ready",
      "released": false,
      "top_categories": ["INTRA", "A"],
      "recommended_majors": [
        { "rank": 1, "major": "Statistika", "field": "Saintek" },
        { "rank": 2, "major": "Teknik Informatika", "field": "Saintek" },
        { "rank": 3, "major": "Farmasi", "field": "Saintek" }
      ],
      "review_status": "edited",
      "review_outdated": false,
      "created_at": "2026-12-09T08:00:00Z"
    }
  ],
  "page": 1,
  "page_size": 20,
  "total": 42
}
```
- `ai_status`: `pending` | `ready` | `failed` | `null`
- `recommended_majors`: jurusan dari draf AI `ready` terbaru (`recommendations[]` di `output_payload`, maksimal 3 teratas), atau `null` jika belum ada draf. Ini **draf AI**, bukan keputusan final.
- `review_status`: status review terbaru sesi ini, atau `null` jika belum direview
- `review_outdated`: `true` jika konsultan membuat ulang draf (`regenerate`) setelah review, sehingga review itu merujuk ke draf yang lebih lama dari draf terbaru
- Filter `major` mencocokkan salah satu jurusan di `recommended_majors`. Filter `top_category` mencocokkan kategori dengan `is_top = true`.

### 11. GET /admin/sessions/:id

Response 200:
```json
{
  "session_id": "3f8b2c1e-9a4d-4e7b-b1c2-5d6e7f8a9b0c",
  "status": "scored",
  "created_at": "2026-12-09T08:00:00Z",
  "result_released_at": null,
  "participant": { "participant_code": "SE-7K3Q9M", "full_name": "Adinda Putri" },
  "scores": [
    { "category": "INTRA", "name": "Intrapersonal", "domain": "talent", "score": 15, "max_score": 15, "is_top": true }
  ],
  "ai": {
    "latest_status": "ready",
    "error_code": null,
    "draft": {
      "recommendation_id": "b7a1c2d3-0000-4000-8000-123456789abc",
      "config_id": "cfg-a",
      "model_name": "provider/model-name",
      "prompt_version": "p1",
      "created_at": "2026-12-09T08:01:10Z",
      "output": { "status": "draft", "interpretation": {}, "recommendations": [], "disclaimer": "..." }
    }
  },
  "review": null
}
```
- `ai.draft` = `null` jika belum ada draf `ready`
- `ai.draft.output` = isi `output_payload` dari layanan AI apa adanya. Daftar jurusan lengkap (`rank`, `major`, `field`, `reason`, `related_dimensions`) ada di `ai.draft.output.recommendations`
- `review` = `{ "review_id", "status", "final_text", "reviewed_at" }` atau `null`

### 12. POST /admin/sessions/:id/regenerate
Tanpa body.

Response 202:
```json
{ "recommendation_id": "c9d8e7f6-0000-4000-8000-abcdef123456", "status": "pending" }
```
Error: `SESSION_NOT_SCORED`, `AI_ALREADY_PENDING`.

### 13. POST /admin/recommendations/:id/review
`:id` = id baris `ai_recommendations`.

Request:
```json
{ "status": "edited", "final_text": "Berdasarkan hasil tes, Adinda ..." }
```
- `status`: `approved` | `edited` | `rejected`
- `final_text` wajib untuk `approved` dan `edited` (1-4000 karakter), tidak dikirim untuk `rejected`

Response 200:
```json
{ "review_id": "d1e2f3a4-0000-4000-8000-0123456789ab", "status": "edited", "reviewed_at": "2026-12-10T02:30:00Z" }
```
Error: `RECOMMENDATION_NOT_READY`, `RESULT_ALREADY_RELEASED`.

### 14. POST /admin/sessions/:id/release
Tanpa body.

Response 200:
```json
{ "session_id": "3f8b2c1e-9a4d-4e7b-b1c2-5d6e7f8a9b0c", "result_released_at": "2026-12-12T03:00:00Z" }
```
Error: `SESSION_NOT_SCORED`, `RESULT_ALREADY_RELEASED`.

---

## Users (Consultant)
Semua endpoint di bawah butuh `Authorization: Bearer <token>` dengan `role = "consultant"`.

### 15. GET /users
Query params (opsional):
- `page` (default `1`), `page_size` (default `20`, maks `100`)
- `role`: `student` | `consultant`
- `q`: cari di `email` atau `full_name`

Response 200:
```json
{
  "data": [
    {
      "id": "b38d7842-d7e4-460f-9a7b-f8a79c4e4ce9",
      "email": "budi@example.com",
      "role": "student",
      "participant_code": "SE-E8997B",
      "full_name": "Budi Santoso"
    }
  ],
  "meta": {
    "page": 1,
    "page_size": 20,
    "total": 1,
    "total_pages": 1
  }
}
```

### 16. GET /users/:id
Response 200:
```json
{
  "id": "b38d7842-d7e4-460f-9a7b-f8a79c4e4ce9",
  "email": "budi@example.com",
  "role": "student",
  "participant_code": "SE-E8997B",
  "full_name": "Budi Santoso"
}
```
Error: `USER_NOT_FOUND` (404).

### 17. POST /users
Request:
```json
{
  "email": "user.baru@example.com",
  "password": "password123",
  "role": "student",
  "full_name": "User Baru"
}
```
- `role`: `student` | `consultant`
- `full_name`: opsional (jika `role = "student"` atau `full_name` diisi, otomatis membuat data `participants`)

Response 201:
```json
{
  "id": "b38d7842-d7e4-460f-9a7b-f8a79c4e4ce9",
  "email": "user.baru@example.com",
  "role": "student",
  "participant_code": "SE-A1B2C3",
  "full_name": "User Baru"
}
```
Error: `EMAIL_ALREADY_REGISTERED` (409).

### 18. PATCH /users/:id
Request (semua field opsional):
```json
{
  "email": "user.baru@example.com",
  "password": "password123",
  "role": "student",
  "full_name": "User Baru Updated"
}
```

Response 200:
```json
{
  "id": "b38d7842-d7e4-460f-9a7b-f8a79c4e4ce9",
  "email": "user.baru@example.com",
  "role": "student",
  "participant_code": "SE-A1B2C3",
  "full_name": "User Baru Updated"
}
```
Error: `USER_NOT_FOUND` (404), `EMAIL_ALREADY_REGISTERED` (409).

### 19. DELETE /users/:id
Response 200:
```json
{ "deleted": true, "id": "b38d7842-d7e4-460f-9a7b-f8a79c4e4ce9" }
```
Error: `USER_NOT_FOUND` (404).

---

## Umum

### 20. GET /health
Auth: tidak perlu.

Response 200:
```json
{ "status": "ok", "service": "sanedu-backend", "version": "0.1.0", "database": "up" }
```
Response 503: `{ "status": "degraded", "database": "down" }`.

---

## Panggilan backend ke layanan AI (bukan endpoint FE)

`POST {AI_SERVICE_URL}/v1/recommendations`
Header: `X-API-Key`, `X-Request-ID`, `Content-Type: application/json`

Request:
```json
{
  "assessment_id": "3f8b2c1e-9a4d-4e7b-b1c2-5d6e7f8a9b0c",
  "test": { "code": "MINAT_BAKAT_V1", "version": "1.0" },
  "scores": [
    { "dimension_code": "INTRA", "dimension_name": "Intrapersonal", "score": 15, "max_score": 15 },
    { "dimension_code": "A", "dimension_name": "Artistic", "score": 9, "max_score": 11 }
  ],
  "options": { "max_recommendations": 3 }
}
```
Tidak boleh ada `full_name`, `email`, `participant_code`, atau field lain di luar skema (ditolak 422).

Response 200: lihat Kontrak API Layanan AI Sanedu v0.1. Seluruhnya disimpan di `ai_recommendations.output_payload`.

Error dari AI: simpan `error.code` ke `ai_recommendations.error_code`. Ulangi sekali setelah 2 detik jika `retryable = true`.

---

## Perubahan dari versi sebelumnya

- **Dihapus:** header `X-Session-Token`, `session_token`, `GET /results/:token`, dan `reset-token`. Siswa yang lupa tautan tidak lagi jadi masalah, karena cukup login.
- **Ditambah:** `register`, `me`, `GET /sessions/:id/answers`, dan `GET /results/me`.
- **`POST /sessions`** tidak lagi menerima nama (nama diambil dari akun).
