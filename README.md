# Sanedu Backend

Fase 0 fondasi REST API Sanedu.

## Menjalankan

1. Salin `.env.example` menjadi `.env`, lalu atur `DATABASE_URL`, `JWT_SECRET`, `AI_SERVICE_URL`, `AI_SERVICE_API_KEY`, `CONSULTANT_EMAIL`, dan `CONSULTANT_PASSWORD`.
2. Pastikan PostgreSQL tersedia dan database pada `DATABASE_URL` sudah dibuat.
3. Jalankan migrasi: `npm run migrate`.
4. Buat atau perbarui akun konsultan: `npm run seed:consultant`.
5. Jalankan server lokal: `npm run dev`.
6. Periksa kesehatan API: `curl -i http://localhost:5000/health`.

Build/typecheck: `npm run build` dan `npm run typecheck`.

Migrasi memakai `schema_mvp_v2.sql` sebagai sumber skema tunggal dan mencatatnya pada tabel `schema_migrations`. Seed konsultan menggunakan kredensial dari env dan menyimpan password dalam hash Argon2.
