# Instruksi untuk AI: Membangun Backend Sanedu

Salin seluruh isi file ini sebagai prompt awal ke AI coding assistant (Claude Code, Cursor, dan sejenisnya). **Lampirkan juga** file berikut, karena prompt ini merujuk ke sana:

1. `api_endpoints_sanedu.md` (request/response lengkap semua endpoint)
2. `san_edu_erd.dbml` (skema database)
3. `Kontrak_API_Layanan_AI_Sanedu__Draf_v0_1_.pdf` (kontrak layanan AI dari Raditya)
4. `TES_MINAT_BAKAT.docx` (sumber soal untuk seed)

---

## 1. Peran dan tujuan

Kamu adalah backend engineer. Bangun **backend REST API** untuk aplikasi digitalisasi tes minat bakat UMKM Sanedu (konsultan pendidikan).

Alur bisnis:
1. Siswa mendaftar, login, lalu mengerjakan 237 butir tes (27 bakat + 210 minat).
2. Backend menghitung skor per kategori secara otomatis.
3. Backend mengirim skor (tanpa data pribadi) ke layanan AI terpisah untuk membuat **draf** interpretasi dan rekomendasi jurusan.
4. Konsultan Sanedu meninjau draf di dasbor, menulis teks akhir, lalu merilis hasil.
5. Siswa melihat skor dan teks akhir konsultan. **Siswa tidak pernah melihat draf AI mentah.**

Layanan AI **tidak kamu bangun**. Kamu hanya memanggilnya sesuai kontrak (lampiran 3).

## 2. Stack (default, ubah bila tim sudah memutuskan lain)

Default ini pilihan saya, **bukan keputusan tim**. Jika ada yang tidak cocok, tanyakan dulu sebelum mulai.

- Node.js 20+, Express, **TypeScript**
- PostgreSQL (target deploy: Supabase). Pakai `pg` dengan migrasi SQL biasa, tanpa ORM berat
- Validasi input: `zod`
- Auth: `jsonwebtoken` + `argon2` (atau `bcrypt`)
- Keamanan: `helmet`, `cors` (origin dari env), `express-rate-limit`
- Tes: `vitest` atau `jest` + `supertest`
- Semua konfigurasi dari `.env`. **Jangan commit rahasia.** Sediakan `.env.example`.

## 3. Aturan keras (tidak boleh dilanggar)

Privasi dan keamanan:
1. Payload ke layanan AI **hanya** berisi field yang ada di kontrak (lampiran 3). Dilarang mengirim `full_name`, `email`, `participant_code`, `user_id`, atau field lain. Layanan AI menolak field tambahan dengan 422.
2. `assessment_id` ke layanan AI = `assessment_sessions.id`.
3. Endpoint siswa **tidak pernah** mengembalikan `ai_recommendations.output_payload`, `error_code`, atau metadata AI. Siswa hanya menerima skor dan `consultant_reviews.final_text`.
4. `GET /questions` **tidak pernah** mengembalikan kolom `category`.
5. Siswa hanya bisa mengakses sesi miliknya. Pelanggaran dibalas 403. Endpoint `/admin/*` hanya untuk `role = consultant`.
6. Password di-hash. Jangan pernah mencatat password, JWT, atau `full_name` di log.
7. Kunci `AI_SERVICE_API_KEY`, `JWT_SECRET`, dan kredensial DB hanya dari env.

Perilaku sistem:
8. `submit` menghitung skor dan menulis `category_scores`, mengubah status sesi, dan membuat baris `ai_recommendations` (`pending`) dalam **satu transaksi database**.
9. `submit` dan `regenerate` **membalas 202 tanpa menunggu AI**. Panggilan AI berjalan di belakang.
10. Kegagalan AI tidak boleh merusak skor. Skor tetap tersimpan dan tampil; hanya `ai_recommendations.status` yang menjadi `failed`.
11. Semua error memakai satu format (lihat lampiran 1) dengan `X-Request-ID`.
12. Jangan membuat endpoint, tabel, atau kolom di luar lampiran 1 dan 2 tanpa bertanya.

## 4. Struktur proyek yang diminta

```
src/
  config/        env, konstanta (dimensi, batas, timeout)
  db/            koneksi, migrations/, seed/
  middleware/    auth (JWT + role), error handler, request-id, rate-limit
  modules/
    auth/  sessions/  questions/  results/  admin/
  services/
    scoring.ts        fungsi murni, mudah diuji
    aiClient.ts       klien HTTP ke layanan AI
    aiQueue.ts        antrean + retry + pemulihan
  tests/
```

## 5. Urutan pengerjaan

Kerjakan **fase demi fase**. Setelah tiap fase, berhenti dan laporkan (lihat bagian 9). Jangan lanjut ke fase berikutnya sebelum saya konfirmasi.

### Fase 0: Fondasi
- Inisialisasi proyek, struktur folder, `.env.example`, error handler, `X-Request-ID`, `GET /health`.
- Migrasi SQL dari `san_edu_erd.dbml` (semua tabel, enum, indeks unik, foreign key, `ON DELETE CASCADE` sesuai file).
- Script seed konsultan dari env (`CONSULTANT_EMAIL`, `CONSULTANT_PASSWORD`). Jangan hardcode.
- **Selesai jika:** server jalan, migrasi berhasil di database kosong, `/health` membalas 200.

### Fase 1: Auth
- `POST /auth/register` (selalu `student`; buat juga baris `participants` dengan `participant_code` unik, misal `SE-` + 6 karakter acak, ulangi jika bentrok), `POST /auth/login`, `GET /auth/me`.
- JWT berisi `sub` dan `role`. Masa berlaku: student 4 jam, consultant 1 jam (nilai di `config`, mudah diubah).
- Middleware `requireAuth` dan `requireRole`.
- **Selesai jika:** semua kasus di tes: email ganda → 409, password salah → 401, token kosong → 401, siswa memanggil `/admin/*` → 403.

### Fase 2: Soal dan pengerjaan siswa
- Seed `questions` dari `TES_MINAT_BAKAT.docx` (lihat bagian 7).
- `GET /questions`, `POST /sessions`, `GET /sessions/:id/answers`, `PUT /sessions/:id/answers`.
- `PUT answers`: atomik (satu butir salah = tidak ada yang tersimpan), upsert pada (sesi, soal), validasi menurut jenis soal, tolak jika sesi bukan `in_progress`.
- **Selesai jika:** siswa B tidak bisa membaca atau mengisi sesi siswa A (403), dan respons `GET /questions` tidak memuat `category`.

### Fase 3: Scoring dan submit
- `services/scoring.ts` sebagai **fungsi murni** (input: jawaban + peta butir ke kategori, output: skor per kategori). Aturan di bagian 7.
- `POST /sessions/:id/submit` sesuai aturan keras no. 8 dan 9. Untuk sementara AI belum dipanggil; cukup buat baris `ai_recommendations` berstatus `pending`.
- `GET /results/me`.
- **Selesai jika:** unit test scoring lulus (termasuk kasus seri), submit dengan butir kosong → 422 dengan nomor butir, submit dua kali → 409, hasil belum dirilis → `released: false`.

### Fase 4: Integrasi layanan AI
- `aiClient.ts` dan `aiQueue.ts` sesuai bagian 8.
- Bangun **mock server** layanan AI sesuai kontrak (sukses dan semua kode error) untuk pengembangan dan tes. Jangan bergantung pada layanan AI asli.
- **Selesai jika:** tes menunjukkan alur sukses, setiap kategori error, retry satu kali, dan bahwa body yang dikirim ke mock **tidak memuat data pribadi** (tes eksplisit yang memeriksa daftar kunci).

### Fase 5: Endpoint konsultan
- `GET /admin/sessions`, `GET /admin/sessions/:id`, `POST /admin/sessions/:id/regenerate`, `POST /admin/recommendations/:id/review`, `POST /admin/sessions/:id/release`.
- `GET /admin/sessions` harus mengembalikan `recommended_majors`, `review_status`, dan `review_outdated`, serta mendukung filter `top_category`, `major`, dan `review_status` (lihat lampiran 1). Untuk filter `major`, gunakan query jsonb pada `output_payload->'recommendations'` (misalnya `EXISTS` dengan `jsonb_array_elements` dan `ILIKE`) pada baris `ready` terbaru per sesi. Hindari N+1 query.
- **Selesai jika:** daftar sesi bisa difilter menurut `major`, `top_category`, dan `review_status`, review dikunci setelah rilis (409), review untuk draf yang belum `ready` ditolak (409), `regenerate` saat masih `pending` (<2 menit) ditolak (409), dan setelah rilis `GET /results/me` menampilkan `final_text` tanpa kebocoran `output_payload`.

### Fase 6: Penutup
- Rate limit (login 5 per menit per IP, endpoint lain 60 per menit per IP; nilai di `config`).
- `README.md`: cara menjalankan, variabel env, cara migrasi dan seed, contoh `curl` per endpoint, cara menjalankan tes.
- Jalankan seluruh tes dan laporkan hasilnya.

## 6. Daftar endpoint (ringkas)

Request/response lengkap ada di lampiran 1. Prefix `/api/v1`.

| # | Endpoint | Peran |
|---|---|---|
| 1 | `POST /auth/register` | publik |
| 2 | `POST /auth/login` | publik |
| 3 | `GET /auth/me` | student, consultant |
| 4 | `GET /questions` | student |
| 5 | `POST /sessions` | student |
| 6 | `GET /sessions/:id/answers` | student (pemilik) |
| 7 | `PUT /sessions/:id/answers` | student (pemilik) |
| 8 | `POST /sessions/:id/submit` | student (pemilik) |
| 9 | `GET /results/me` | student |
| 10 | `GET /admin/sessions` | consultant |
| 11 | `GET /admin/sessions/:id` | consultant |
| 12 | `POST /admin/sessions/:id/regenerate` | consultant |
| 13 | `POST /admin/recommendations/:id/review` | consultant |
| 14 | `POST /admin/sessions/:id/release` | consultant |
| 15 | `GET /health` | publik |

## 7. Data soal dan aturan scoring

**Seed `questions`** dari `TES_MINAT_BAKAT.docx`:
- Butir 1-27: tes bakat, skala 1-5. Kategori ke-k (k = 1..9, urutan tabel di bawah) memuat butir k, k+9, k+18.
- Butir 28-237: tes minat, jawaban S/TS (S = 1, TS = 0). Kategori ditentukan dari penanda (R), (I), (A), (S), (E), (C) pada judul tiap tabel di dokumen.
- **Laporkan** jumlah butir per kategori setelah seed. Jika totalnya bukan 237 atau pemetaan ambigu, **berhenti dan tanya**. Jangan menebak.
- Soal esai di akhir dokumen **tidak** di-seed (di luar MVP).

Kode dimensi (usulan, kode harus unik):

| Domain | Kode | Nama |
|---|---|---|
| talent | `KIN` | Kinestetik |
| talent | `EKS` | Eksistensial |
| talent | `INTER` | Interpersonal |
| talent | `INTRA` | Intrapersonal |
| talent | `LOG` | Logic Math |
| talent | `MUS` | Musical |
| talent | `NAT` | Naturalistik |
| talent | `VER` | Verbal |
| talent | `SPA` | Spasial |
| interest | `R`, `I`, `A`, `S`, `E`, `C` | Realistic, Investigative, Artistic, Social, Enterprising, Conventional |

`group` pada respons `GET /questions` diturunkan dari `number`: `bakat-1` (1-9), `bakat-2` (10-18), `bakat-3` (19-27), `minat-1` (28-91), `minat-2` (92-155), `minat-3` (156-237).

**Aturan scoring** (usulan, belum final):
- `raw_score` = jumlah `answers.value` per kategori.
- `max_score` = jumlah butir kategori × nilai maksimum per butir (5 untuk bakat, 1 untuk minat).
- `is_top` dihitung **per domain**. Semua kategori yang seri di skor tertinggi domain itu bernilai `true`. Jika skor tertinggi domain adalah 0, tidak ada yang `is_top`.
- Simpan 15 baris `category_scores` per sesi.

## 8. Integrasi layanan AI

Rujuk lampiran 3. Ringkasnya:

- `POST {AI_SERVICE_URL}/v1/recommendations`, header `X-API-Key` (env `AI_SERVICE_API_KEY`), `X-Request-ID`, `Content-Type: application/json`.
- Body: `assessment_id`, `test` (`MINAT_BAKAT_V1`, `1.0` sebagai konstanta), `scores[]` (`dimension_code`, `dimension_name`, `score`, `max_score` dari `category_scores` dan konstanta dimensi), `options.max_recommendations` = 3. `context` tidak dikirim.
- Simpan body persis seperti dikirim di `ai_recommendations.input_payload`.
- **Sukses 200:** simpan seluruh respons ke `output_payload`, isi `config_id`, `model_name`, `prompt_version` dari `meta`, status `ready`.
- **Error:** status `failed`, `error_code` = `error.code`. Jika `retryable = true`, ulangi **sekali** setelah 2 detik (untuk 429, tunggu `Retry-After`).
- **Tidak ada respons:** `failed` dengan `error_code` = `AI_UNREACHABLE`.
- Timeout klien 30 detik.
- Antrean dalam memori: konkurensi maksimal 3 dan tidak melebihi 30 permintaan per menit.
- Saat server menyala, baris `pending` yang lebih tua dari 2 menit diubah menjadi `failed` dengan `error_code` = `INTERRUPTED`.
- (Opsional, disarankan) panggil `GET /v1/health` dulu. Jika 503 atau tidak ada respons, tandai `failed` tanpa memanggil rekomendasi.

## 9. Format laporan setiap fase

Setelah tiap fase, laporkan:
1. Daftar file yang dibuat atau diubah.
2. Cara menjalankan dan mengujinya (perintah persis).
3. Hasil tes (lulus atau gagal, jujur).
4. **Asumsi yang kamu ambil** dan hal yang menurutmu masih ambigu.
5. Apa yang belum selesai.

## 10. Yang BELUM diputuskan tim (jangan menebak diam-diam)

Jika pekerjaanmu bergantung pada salah satu hal berikut, **tanyakan atau tandai jelas di laporan**:

1. Aturan scoring resmi dan penanganan seri (bagian 7 hanyalah usulan).
2. Kode dan nama dimensi final. Ejaan di Excel acuan berbeda dari notulen ("Ekesistensial" dan "Logic Match" vs "Logic Math").
3. Apakah rilis hasil tanpa review konsultan diperbolehkan (default: boleh).
4. Satu sesi per siswa (default: ya).
5. Apakah pendaftaran siswa dibatasi (kode akses kelas) atau terbuka (default: terbuka, dengan rate limit).
6. Kontrak AI v0.1 belum memuat pembeda bakat/minat dan daftar jurusan dari buku panduan. Jangan menambah field di luar kontrak. Cukup catat sebagai keterbatasan.

## 11. Larangan

- Jangan mengirim data pribadi ke layanan AI atau mencatatnya di log.
- Jangan mengembalikan draf AI mentah ke siswa.
- Jangan menambah endpoint, tabel, atau dependensi besar di luar yang tertulis tanpa bertanya.
- Jangan mengarang isi soal, pemetaan kategori, atau aturan bisnis. Jika data tidak ada, berhenti dan tanya.
- Jangan menulis "selesai" jika tes belum dijalankan.
