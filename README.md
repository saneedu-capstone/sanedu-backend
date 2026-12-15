# Sanedu Backend

REST API untuk digitalisasi tes minat dan bakat Sanedu. API ini menangani akun siswa dan konsultan, bank soal, pengerjaan tes, penilaian, draf rekomendasi AI, tinjauan konsultan, serta rilis hasil kepada siswa.

Base URL lokal:

```text
http://localhost:5000/api/v1
```

## Fitur

- Registrasi siswa dan login berbasis JWT.
- Manajemen pengguna dan bank soal.
- Satu sesi tes untuk setiap siswa, dengan penyimpanan jawaban secara bertahap.
- Penilaian 9 dimensi bakat dan 6 dimensi minat.
- Pembuatan draf rekomendasi jurusan melalui layanan AI.
- Tinjauan, perbaikan, penolakan, dan rilis hasil oleh konsultan.

## Persyaratan

- Node.js dan npm.
- PostgreSQL.
- File `.env` yang berisi koneksi database dan rahasia JWT.

## Menjalankan

1. Salin `.env.example` menjadi `.env`, lalu sesuaikan nilainya.
2. Buat database PostgreSQL sesuai nama database pada `DATABASE_URL`.
3. Pasang dependensi:

```bash
npm install
```

1. Terapkan skema database:

```bash
npm run migrate
```

1. Buat akun konsultan awal:

```bash
npm run seed:consultant
```

1. Masukkan 237 soal dari `TES MINAT BAKAT.md`:

```bash
npm run seed:questions
```

1. Jalankan API:

```bash
npm run dev
```

1. Periksa koneksi API dan database:

```bash
curl -i http://localhost:5000/api/v1/health
```

Untuk produksi, bangun dan jalankan hasil kompilasi:

```bash
npm run build
npm start
```

## Variabel lingkungan

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `PORT` | Tidak | Port API. Nilai bawaan `5000`. |
| `DATABASE_URL` | Ya | URL koneksi PostgreSQL. |
| `JWT_SECRET` | Ya | Rahasia penandatanganan JWT. Gunakan nilai acak yang panjang. |
| `CORS_ORIGIN` | Tidak | Origin frontend yang diizinkan. Nilai bawaan `http://localhost:3000`. |
| `AI_SERVICE_URL` | Untuk rekomendasi AI | URL layanan AI tanpa path endpoint. |
| `AI_SERVICE_API_KEY` | Untuk rekomendasi AI | API key yang dikirim sebagai `X-API-Key`. |
| `CONSULTANT_EMAIL` | Untuk seed konsultan | Email akun konsultan awal. |
| `CONSULTANT_PASSWORD` | Untuk seed konsultan | Password akun konsultan awal. |

Contoh:

```dotenv
PORT=5000
DATABASE_URL=postgresql://postgres:password@localhost:5432/sanedu
JWT_SECRET=ganti-dengan-rahasia-acak-yang-panjang
CORS_ORIGIN=http://localhost:3000
AI_SERVICE_URL=http://localhost:8000
AI_SERVICE_API_KEY=ganti-dengan-api-key-layanan-ai
CONSULTANT_EMAIL=consultant@example.com
CONSULTANT_PASSWORD=ganti-dengan-password-kuat
```

Jangan menyimpan nilai rahasia sungguhan di repositori.

## Perintah npm

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Menjalankan API dengan pemuatan ulang otomatis. |
| `npm run build` | Mengompilasi TypeScript ke `dist/`. |
| `npm start` | Menjalankan hasil build. |
| `npm run typecheck` | Memeriksa tipe tanpa menghasilkan file. |
| `npm test` | Menjalankan pengujian Vitest. |
| `npm run migrate` | Menerapkan `schema_mvp_v2.sql` satu kali. |
| `npm run seed:consultant` | Membuat atau memperbarui akun konsultan dari env. |
| `npm run seed:questions` | Memasukkan atau memperbarui 237 soal. |
| `npm run seed:simulate-quiz` | Membuat siswa, sesi, jawaban, dan submission simulasi. |
| `npm run mock:ai` | Menjalankan layanan AI tiruan di port `8000`. |

Migrasi dicatat di tabel `schema_migrations`. Menjalankannya ulang tidak menerapkan ulang skema yang sama. Seed soal dan konsultan bersifat upsert, sehingga aman dijalankan kembali.

## Mock AI lokal

Jalankan layanan tiruan pada terminal terpisah:

```bash
npm run mock:ai
```

Atur:

```dotenv
AI_SERVICE_URL=http://localhost:8000
AI_SERVICE_API_KEY=local-development-key
```

Mock menyediakan:

- `GET /v1/health`
- `POST /v1/recommendations`

Nilai query `scenario` dapat digunakan untuk simulasi kegagalan: `rate`, `upstream`, atau `quota`.

## Autentikasi dan otorisasi

Endpoint selain health membutuhkan header:

```http
Authorization: Bearer <access_token>
Content-Type: application/json
```

Terdapat dua peran:

- `student`: mengerjakan tes dan membaca hasil miliknya.
- `consultant`: mengelola pengguna, soal, sesi, tinjauan, dan rilis hasil.

Masa berlaku token:

- Siswa: 4 jam (`expires_in: 14400`).
- Konsultan: 1 jam (`expires_in: 3600`).

Login dan register dibatasi 5 permintaan per menit per IP. Endpoint terautentikasi dibatasi 100 permintaan per menit per pengguna.

## Format error

```json
{
  "error": {
    "code": "INVALID_INPUT",
    "message": "Input tidak valid.",
    "details": [
      {
        "field": "email",
        "message": "Invalid email address"
      }
    ],
    "request_id": "uuid-permintaan"
  }
}
```

`details` bernilai `null` jika tidak ada rincian tambahan. Header `X-Request-ID` dapat dikirim klien; jika tidak ada, server membuatnya.

## Alur penggunaan

### Siswa

1. Daftar melalui `POST /auth/register` atau minta konsultan membuat akun.
2. Simpan `access_token`.
3. Ambil soal dari `GET /questions`.
4. Buat sesi dengan `POST /sessions`.
5. Simpan jawaban secara bertahap melalui `PUT /sessions/:id/answers`.
6. Kirim seluruh jawaban melalui `POST /sessions/:id/submit`.
7. Pantau `GET /results/me` hingga `released` menjadi `true`.

### Konsultan

1. Login menggunakan akun hasil `seed:consultant`.
2. Pastikan status AI pada detail sesi sudah `ready`.
3. Tinjau draf melalui `POST /recommendations/:id/review`.
4. Rilis hasil melalui `POST /sessions/:id/release`.
5. Siswa kemudian dapat melihat skor dan teks rekomendasi akhir.

## Health

### `GET /health`

Tidak membutuhkan autentikasi. Memeriksa API dan koneksi database.

Respons `200`:

```json
{
  "status": "ok",
  "service": "sanedu-backend",
  "version": "0.1.0",
  "database": "up"
}
```

Respons `503` saat database tidak dapat dijangkau:

```json
{
  "status": "degraded",
  "database": "down"
}
```

## Autentikasi

### `POST /auth/register`

Membuat akun siswa dan langsung login. Email disimpan dalam huruf kecil.

Body:

```json
{
  "full_name": "Adinda Putri",
  "email": "adinda@example.com",
  "password": "password123"
}
```

Aturan:

- `full_name`: 1–150 karakter.
- `email`: format email, maksimal 150 karakter.
- `password`: 8–128 karakter.

Respons `201`:

```json
{
  "access_token": "<jwt>",
  "token_type": "Bearer",
  "expires_in": 14400,
  "user": {
    "user_id": "uuid",
    "role": "student",
    "email": "adinda@example.com"
  },
  "participant": {
    "participant_code": "SE-A1B2C3",
    "full_name": "Adinda Putri"
  }
}
```

Error utama: `422 INVALID_INPUT`, `409 EMAIL_ALREADY_REGISTERED`.

### `POST /auth/login`

Body:

```json
{
  "email": "consultant@example.com",
  "password": "password-konsultan"
}
```

Respons `200` berisi `access_token`, `token_type`, `expires_in`, dan `user`. Error kredensial adalah `401 INVALID_CREDENTIALS`.

### `GET /auth/me`

Mengembalikan profil token aktif.

```json
{
  "user_id": "uuid",
  "role": "student",
  "email": "adinda@example.com",
  "participant": {
    "participant_code": "SE-A1B2C3",
    "full_name": "Adinda Putri"
  }
}
```

`participant` bernilai `null` untuk pengguna tanpa data peserta.

## Pengguna

Semua endpoint `/users` membutuhkan pengguna yang sudah login. Operasi ini ditujukan untuk konsultan.

### `GET /users`

Query:

| Parameter | Aturan |
| --- | --- |
| `page` | Bilangan bulat positif. Bawaan `1`. |
| `page_size` | Bilangan bulat `1–100`. Bawaan `20`. |
| `role` | `student` atau `consultant`. |
| `q` | Pencarian email atau nama, 1–150 karakter. |

Contoh:

```bash
curl "http://localhost:5000/api/v1/users?role=student&q=adinda&page=1&page_size=20" \
  -H "Authorization: Bearer $TOKEN"
```

Respons berisi `data` dan `meta`. `meta` memiliki `page`, `page_size`, `total`, dan `total_pages`.

### `GET /users/:id`

`id` harus UUID. Respons berisi `id`, `email`, `role`, `participant_code`, dan `full_name`. Error: `404 USER_NOT_FOUND`.

### `POST /users`

Body:

```json
{
  "email": "siswa.baru@example.com",
  "password": "password123",
  "role": "student",
  "full_name": "Siswa Baru"
}
```

`full_name` opsional. Untuk siswa tanpa nama, nama awal diambil dari bagian email sebelum `@`. Data peserta juga dibuat bila `full_name` dikirim untuk peran lain. Respons `201`.

### `PATCH /users/:id`

Semua field opsional, tetapi kirim hanya field yang berubah:

```json
{
  "email": "email.baru@example.com",
  "password": "password-baru",
  "role": "consultant",
  "full_name": "Nama Baru"
}
```

Respons `200` berisi data pengguna terbaru.

### `DELETE /users/:id`

Menghapus data peserta dan pengguna.

```json
{
  "deleted": true,
  "id": "uuid"
}
```

## Soal untuk peserta

### `GET /questions`

Membutuhkan login. Respons menyembunyikan kategori penilaian agar tidak memengaruhi jawaban peserta.

```json
{
  "total": 237,
  "questions": [
    {
      "id": 1,
      "number": 1,
      "statement": "Pernyataan soal",
      "answer_type": "likert_5",
      "group": "bakat-1"
    }
  ]
}
```

Kelompok soal:

| Nomor | `group` | `answer_type` | Nilai valid |
| --- | --- | --- | --- |
| 1–9 | `bakat-1` | `likert_5` | 1–5 |
| 10–18 | `bakat-2` | `likert_5` | 1–5 |
| 19–27 | `bakat-3` | `likert_5` | 1–5 |
| 28–91 | `minat-1` | `binary` | 0 atau 1 |
| 92–155 | `minat-2` | `binary` | 0 atau 1 |
| 156–237 | `minat-3` | `binary` | 0 atau 1 |

Gunakan `id`, bukan `number`, saat menyimpan jawaban.

## Sesi tes

Seluruh endpoint sesi membutuhkan login. Operasi sesi memverifikasi kepemilikan peserta. Membuat sesi juga menolak akun yang tidak memiliki data peserta dengan `403 FORBIDDEN`.

### `POST /sessions`

Tidak membutuhkan body. Setiap peserta hanya memiliki satu sesi.

- `201`: sesi baru berhasil dibuat.
- `200`: sesi yang sudah ada dikembalikan.

```json
{
  "session_id": "uuid",
  "status": "in_progress"
}
```

Status sesi: `in_progress`, `scored`, atau `reviewed`.

### `GET /sessions/:id/answers`

Mengembalikan jawaban yang sudah tersimpan:

```json
{
  "session_id": "uuid",
  "status": "in_progress",
  "answers": [
    {
      "question_id": 1,
      "value": 4
    }
  ]
}
```

### `PUT /sessions/:id/answers`

Menyimpan sebagian atau seluruh jawaban. Jawaban untuk soal yang sama akan ditimpa.

```json
{
  "answers": [
    {
      "question_id": 1,
      "value": 4
    },
    {
      "question_id": 28,
      "value": 1
    }
  ]
}
```

Aturan:

- Minimal 1 dan maksimal 237 item.
- `question_id` tidak boleh duplikat dan harus ada di database.
- Semua item divalidasi sebelum disimpan.
- Jika satu item gagal, seluruh permintaan dibatalkan.

Respons `200`:

```json
{
  "saved": 2,
  "answered_total": 2,
  "total_questions": 237
}
```

Error utama: `403 FORBIDDEN`, `409 SESSION_LOCKED`, dan `422 INVALID_INPUT`.

### `POST /sessions/:id/submit`

Mengirim sesi setelah seluruh 237 soal dijawab. Server menghitung skor, mengubah status menjadi `scored`, lalu mengantrikan rekomendasi AI.

Respons `202`:

```json
{
  "session_id": "uuid",
  "status": "scored",
  "message": "Jawaban diterima. Hasil sedang ditinjau konsultan."
}
```

Jika belum lengkap, respons `422 INCOMPLETE_ANSWERS` mengembalikan nomor soal yang kosong pada `details`. Sesi yang sudah dikirim menghasilkan `409 ALREADY_SUBMITTED`.

### `GET /results/me`

Sebelum dirilis:

```json
{
  "released": false,
  "message": "Hasil sedang ditinjau konsultan."
}
```

Setelah dirilis:

```json
{
  "released": true,
  "released_at": "2026-12-15T10:00:00.000Z",
  "participant": {
    "full_name": "Adinda Putri",
    "participant_code": "SE-A1B2C3"
  },
  "scores": [
    {
      "category": "LOG",
      "name": "Logic Math",
      "domain": "talent",
      "score": 12,
      "max_score": 15,
      "is_top": true
    }
  ],
  "recommendation": {
    "text": "Rekomendasi akhir dari konsultan."
  }
}
```

`recommendation` bernilai `null` bila belum ada teks akhir. Error `404 NOT_FOUND` berarti sesi belum dibuat.

## Penilaian

Skor bakat menggunakan soal bernilai 1–5. Skor minat menggunakan soal bernilai 0 atau 1. `max_score` berasal dari jumlah soal kategori dikali nilai maksimum per soal.

Dimensi bakat: `KIN`, `EKS`, `INTER`, `INTRA`, `LOG`, `MUS`, `NAT`, `VER`, dan `SPA`.

Dimensi minat RIASEC: `R`, `I`, `A`, `S`, `E`, dan `C`.

`is_top` menandai skor tertinggi pada masing-masing domain. Jika terdapat nilai tertinggi yang sama, semua kategori tersebut ditandai. Tidak ada kategori teratas bila seluruh skor domain bernilai nol.

## Administrasi soal

Semua endpoint berikut membutuhkan peran `consultant`.

### `GET /admin/questions`

Mengembalikan `{ "data": [...] }`. Setiap item memiliki `id`, `number`, `category`, dan `statement`.

### `GET /admin/questions/:id`

`id` adalah bilangan bulat positif. Error: `404 QUESTION_NOT_FOUND`.

### `POST /admin/questions`

```json
{
  "number": 238,
  "category": "LOG",
  "statement": "Pernyataan soal baru"
}
```

`number` harus bilangan bulat positif. Skema database saat ini juga membatasi nomor bawaan pada rentang 1–237, sehingga nomor di luar rentang tersebut akan ditolak. Respons `201`.

### `PATCH /admin/questions/:id`

Menerima minimal satu dari `number`, `category`, atau `statement`.

### `DELETE /admin/questions/:id`

Berhasil mengembalikan `{ "deleted": true, "id": 1 }`. Soal yang sudah memiliki jawaban menghasilkan `409 QUESTION_IN_USE`.

Nomor soal yang bentrok menghasilkan `409 QUESTION_NUMBER_EXISTS`.

## Administrasi sesi

Semua endpoint membutuhkan peran `consultant`.

### `GET /admin/sessions`

Query:

| Parameter | Nilai |
| --- | --- |
| `page` | Bilangan bulat positif, bawaan `1`. |
| `page_size` | `1–100`, bawaan `20`. |
| `status` | `in_progress`, `scored`, `reviewed`. |
| `released` | `true` atau `false`. |
| `q` | Nama atau kode peserta. |
| `top_category` | Kode dimensi, misalnya `LOG` atau `I`. |
| `major` | Pencarian nama jurusan pada payload AI. |
| `review_status` | `approved`, `edited`, `rejected`, atau `none`. |

Respons berisi `items`, `page`, `page_size`, dan `total`. Item mencakup status sesi, status AI, kategori teratas, ringkasan jurusan, status tinjauan, dan penanda `review_outdated`.

### `GET /admin/sessions/:id`

Mengembalikan peserta, seluruh skor, status dan draf AI terbaru, serta tinjauan terbaru. Error: `404 NOT_FOUND`.

### `POST /admin/sessions/:id/regenerate`

Membuat pekerjaan rekomendasi AI baru untuk sesi yang sudah dinilai. Tidak membutuhkan body.

Respons `202`:

```json
{
  "recommendation_id": "uuid",
  "status": "pending"
}
```

Error:

- `409 SESSION_NOT_SCORED`: sesi masih `in_progress`.
- `409 AI_ALREADY_PENDING`: masih ada pekerjaan pending yang berusia kurang dari 2 menit.

### `POST /admin/recommendations/:id/review`

`id` adalah UUID rekomendasi AI, bukan UUID sesi. Draf harus berstatus `ready` dan hasil belum dirilis.

Menyetujui atau menyunting:

```json
{
  "status": "approved",
  "final_text": "Rekomendasi akhir yang akan dilihat siswa."
}
```

`edited` juga mewajibkan `final_text` dengan panjang 1–4000 karakter.

Menolak:

```json
{
  "status": "rejected"
}
```

Respons `200`:

```json
{
  "review_id": "uuid",
  "status": "approved",
  "reviewed_at": "2026-12-15T10:00:00.000Z"
}
```

Meninjau rekomendasi yang sama akan memperbarui tinjauan yang sudah ada. Error utama: `404 NOT_FOUND`, `409 RECOMMENDATION_NOT_READY`, dan `409 RESULT_ALREADY_RELEASED`.

### `POST /admin/sessions/:id/release`

Merilis hasil kepada siswa dan mengubah status sesi menjadi `reviewed`. Tidak membutuhkan body.

```json
{
  "session_id": "uuid",
  "result_released_at": "2026-12-15T10:00:00.000Z"
}
```

Rilis hanya dapat dilakukan satu kali. Sesi yang belum dinilai menghasilkan `409 SESSION_NOT_SCORED`.

## Status rekomendasi AI

Setelah submission, API membuat rekomendasi berstatus `pending` dan memprosesnya di latar belakang. Hasil sukses menjadi `ready`; kegagalan akhir menjadi `failed` beserta `error_code`.

Antrian membatasi pemrosesan hingga 3 pekerjaan aktif dan 30 pekerjaan yang dimulai dalam 60 detik. Kegagalan yang ditandai dapat diulang oleh layanan AI dicoba kembali satu kali.

Saat API dinyalakan, rekomendasi `pending` yang berusia lebih dari 2 menit ditandai gagal dengan kode `INTERRUPTED`.

## Contoh alur curl

Daftarkan siswa:

```bash
curl -s -X POST http://localhost:5000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"full_name":"Adinda Putri","email":"adinda@example.com","password":"password123"}'
```

Login konsultan:

```bash
curl -s -X POST http://localhost:5000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"consultant@example.com","password":"password-konsultan"}'
```

Buat sesi:

```bash
curl -s -X POST http://localhost:5000/api/v1/sessions \
  -H "Authorization: Bearer $TOKEN"
```

Simpan jawaban:

```bash
curl -s -X PUT http://localhost:5000/api/v1/sessions/$SESSION_ID/answers \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"answers":[{"question_id":1,"value":4}]}'
```

Kirim tes:

```bash
curl -i -X POST http://localhost:5000/api/v1/sessions/$SESSION_ID/submit \
  -H "Authorization: Bearer $TOKEN"
```

## Simulasi data tes

Perintah berikut membuat siswa baru, menjawab seluruh soal, lalu mengirim sesinya:

```bash
npm run seed:simulate-quiz
```

Database harus sudah dimigrasi dan soal harus sudah di-seed. Kredensial siswa, ID pengguna, kode peserta, dan ID sesi dicetak sebagai JSON. Password simulasi adalah `password123`.

## Pengujian

```bash
npm test
npm run typecheck
npm run build
```

## Koleksi Postman

Impor `sanedu-backend.postman_collection.json` untuk mencoba endpoint secara interaktif. Sesuaikan base URL dan token dengan lingkungan lokal.
