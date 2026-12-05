```{=html}
<!-- Halaman 1 -->
```
Kontrak API Layanan AI Sanedu (Draf v0.1) Nov 30, 2026 · ​Raditya
Ringkasan Layanan AI Sanedu punya satu endpoint utama, POST
/v1/recommendations , yang menerima skor tes yang sudah dihitung dan
dianonimkan, lalu mengembalikan draf interpretasi dan rekomendasi
jurusan dalam JSON tetap dengan status selalu "draft" . Kontrak ini
tidak bergantung pada penyedia LLM, jadi backend tidak perlu berubah
saat penyedia atau model diganti. Alur pemanggilan: 1. Backend Express
menyimpan jawaban dan menghitung skor (auto-scoring). 2. Backend
mengirim skor tanpa data pribadi ke layanan AI (FastAPI). 3. Layanan AI
memanggil LLM, memvalidasi hasilnya terhadap skema, lalu mengembalikan
draf. 4. Backend menyimpan draf dan menampilkannya di dasbor konsultan
untuk ditinjau. 5. Kalau langkah 3 gagal, backend tetap menampilkan skor
tanpa rekomendasi dan menandai draf AI sebagai belum tersedia. Di luar
cakupan MVP: RAG dan knowledge base, streaming respons, penyimpanan data
di sisi layanan AI, dan pemanggilan langsung dari frontend. Asumsi Draf
ini memakai asumsi berikut. Kalau ada yang salah, tandai lewat komentar.
A1. Jenis tes dan dimensi skornya belum final. Contoh di dokumen ini
memakai dimensi gaya RIASEC hanya sebagai ilustrasi. Skema menerima
daftar dimensi apa pun, jadi bisa disesuaikan setelah aturan scoring
dari tim Data Science siap. A2. Skor yang dikirim adalah hasil
auto-scoring yang sudah final dari backend. Layanan AI tidak menghitung
ulang skor. A3. Penghapusan data pribadi dilakukan sebelum data dikirim.
Layanan AI tetap menolak permintaan yang membawa field di luar skema
sebagai lapis pengaman kedua. A4. Layanan AI tidak menyimpan data apa
pun. Backend yang menyimpan draf, hasil tinjauan, dan status AI di
PostgreSQL. Page 1 of 11

------------------------------------------------------------------------

```{=html}
<!-- Halaman 2 -->
```
A5. Layanan AI hanya dipanggil oleh backend Express, bukan dari browser.
A6. Satu permintaan menghasilkan satu draf untuk satu peserta.
Pemrosesan massal (batch) di luar MVP. A7. Bahasa keluaran adalah bahasa
Indonesia. A8. Konteks yang dikirim hanya jenjang dan peminatan sekolah.
Field lain bisa ditambah nanti tanpa mengubah endpoint. A9. Jumlah
rekomendasi bawaan 3, bisa diubah lewat options.max_recommendations
sampai 5. A10. Health check tidak memanggil LLM, supaya tidak memakai
kuota. Konvensi umum Endpoint yang tersedia: Hal Ketentuan Base URL
Diatur lewat env backend AI_SERVICE_URL , misalnya http://localhost:8000
saat lokal Versi Prefix path /v1 . Perubahan yang merusak kompatibilitas
pindah ke /v2 Autentikasi Header X-API-Key berisi rahasia bersama dari
env AI_SERVICE_API_KEY di kedua layanan. Tidak disimpan di repositori
Pelacakan Header X-Request-ID (UUID) dikirim backend dan dikembalikan
apa adanya di respons dan log Format Content-Type: application/json ,
UTF-8. Waktu dalam ISO 8601 UTC Penamaan field snake_case Dokumentasi
Swagger otomatis FastAPI di /docs , skema OpenAPI di /openapi.json Page
2 of 11

------------------------------------------------------------------------

```{=html}
<!-- Halaman 3 -->
```
Request: POST /v1/recommendations Backend mengirim satu objek JSON per
peserta. Hanya field di tabel ini yang diterima. Field lain, termasuk
nama, email, nomor HP, NISN, nama sekolah, tanggal lahir, atau alamat,
membuat permintaan ditolak dengan INVALID_INPUT . Metode Path Fungsi
Perlu API key POST /v1/recommendations Membuat draf interpretasi dan
rekomendasi jurusan Ya GET /v1/health Cek layanan hidup dan konfigurasi
LLM ada Tidak Field Tipe Wajib Keterangan assessment_id string, maks 64
karakter Ya ID acak dari backend (misalnya UUID). Tidak boleh berisi
atau diturunkan dari identitas siswa test.code string Ya Kode jenis tes,
misalnya MINAT_BAKAT_V1 test.version string Ya Versi aturan scoring,
misalnya 1.0 scores array, 1 sampai 20 item Ya Satu item per dimensi
scores\[\].dimension_code string Ya Kode dimensi, unik dalam satu
permintaan scores\[\].dimension_name string Ya Nama dimensi yang mudah
dibaca scores\[\].score number ≥ 0 Ya Skor hasil auto-scoring Page 3 of
11

------------------------------------------------------------------------

```{=html}
<!-- Halaman 4 -->
```
Contoh: { "assessment_id": "3f8b2c1e-9a4d-4e7b-b1c2-5d6e7f8a9b0c",
"test": { "code": "MINAT_BAKAT_V1", "version": "1.0" }, "scores": \[ {
"dimension_code": "R", "dimension_name": "Realistic", "score": 18,
"max_score": 30 }, { "dimension_code": "I", "dimension_name":
"Investigative", "score": 27, "max_score": 30 }, { "dimension_code":
"A", "dimension_name": "Artistic", "score": 12, "max_score": 30 }, {
"dimension_code": "S", "dimension_name": "Social", "score": 15,
"max_score": 30 }, { "dimension_code": "E", "dimension_name":
"Enterprising", "score": 10, "max_score": 30 }, { "dimension_code": "C",
"dimension_name": "Conventional", "score": 21, "max_score": 30 } \],
"context": { "education_level": "SMA", "school_track": "IPA" },
"options": { "max_recommendations": 3 } } Header yang dikirim: X-API-Key
, X-Request-ID , Content-Type: application/json . Ukuran body maksimal
16 KB. Field Tipe Wajib Keterangan scores\[\].max_score number \> 0 Ya
Skor maksimal dimensi. score tidak boleh melebihinya
context.education_level enum SMP , SMA , SMK , MA Tidak Jenjang
pendidikan saat ini context.school_track enum IPA , IPS , BAHASA ,
KEJURUAN , LAINNYA Tidak Peminatan atau jurusan sekolah
options.max_recommendations integer 1 sampai 5, bawaan 3 Tidak Jumlah
jurusan yang direkomendasikan Page 4 of 11

------------------------------------------------------------------------

```{=html}
<!-- Halaman 5 -->
```
Response sukses (200) Respons sukses selalu punya bentuk yang sama.
Layanan AI memvalidasi keluaran LLM terhadap skema ini sebelum
mengirimnya, jadi backend tidak menerima teks bebas. status selalu
"draft" , karena keputusan akhir tetap di tangan konsultan. Field Tipe
Keterangan assessment_id string Sama dengan request status string,
selalu draft Penanda bahwa ini draf yang wajib ditinjau
interpretation.summary string, maks 1.000 karakter Ringkasan profil
minat-bakat interpretation.dominant_dimensions array string 1 sampai 3
kode dimensi tertinggi, diambil dari scores request
interpretation.dimension_notes\[\] array objek dimension_code dan note
(maks 300 karakter) untuk dimensi yang dibahas recommendations\[\] array
objek, panjang = max_recommendations Urut dari yang paling sesuai
recommendations\[\].rank integer Mulai dari 1 recommendations\[\].major
string Nama jurusan kuliah recommendations\[\].field string Rumpun ilmu,
misalnya Saintek atau Soshum recommendations\[\].reason string, maks 500
karakter Alasan yang merujuk ke skor Page 5 of 11

------------------------------------------------------------------------

```{=html}
<!-- Halaman 6 -->
```
Contoh: { "assessment_id": "3f8b2c1e-9a4d-4e7b-b1c2-5d6e7f8a9b0c",
"status": "draft", "interpretation": { "summary": "Profil peserta paling
kuat pada dimensi Investigative, diikuti Conventional. Peserta cenderung
menyukai kegiatan menganalisis, memecahkan masalah, dan bekerja dengan
data yang terstruktur.", "dominant_dimensions": \["I", "C"\],
"dimension_notes": \[ { "dimension_code": "I", "note": "Skor 27 dari 30,
tertinggi di antara Field Tipe Keterangan
recommendations\[\].related_dimensions array string Kode dimensi
pendukung, harus ada di scores request disclaimer string Teks tetap
untuk ditampilkan di dasbor meta.contract_version string Versi kontrak
ini, 0.1 meta.config_id string Konfigurasi AI yang dipakai, untuk
perbandingan dua konfigurasi meta.model string Penyedia dan model,
misalnya provider/model- name meta.prompt_version string Versi template
prompt meta.generated_at string ISO 8601 Waktu draf dibuat
meta.latency_ms integer Lama pemrosesan di layanan AI Page 6 of 11

------------------------------------------------------------------------

```{=html}
<!-- Halaman 7 -->
```
semua dimensi." }, { "dimension_code": "C", "note": "Skor 21 dari 30,
menunjukkan kenyamanan dengan prosedur dan keteraturan." } \] },
"recommendations": \[ { "rank": 1, "major": "Statistika", "field":
"Saintek", "reason": "Menggabungkan minat analitis (I) dengan ketelitian
dan keteraturan (C).", "related_dimensions": \["I", "C"\] }, { "rank":
2, "major": "Teknik Informatika", "field": "Saintek", "reason": "Sesuai
minat pemecahan masalah (I) dan kerja teknis (R).",
"related_dimensions": \["I", "R"\] }, { "rank": 3, "major": "Farmasi",
"field": "Saintek", "reason": "Membutuhkan minat penelitian (I) dan
kepatuhan pada prosedur (C).", "related_dimensions": \["I", "C"\] } \],
"disclaimer": "Draf ini disusun dengan bantuan AI berdasarkan skor tes
dan wajib ditinjau konsultan Sanedu sebelum digunakan.", "meta": {
"contract_version": "0.1", "config_id": "cfg-a", "model":
"provider/model-name", "prompt_version": "p1", "generated_at":
"2026-12-03T08:15:42Z", "latency_ms": 4120 } } Kode error dan fallback
Semua error memakai satu bentuk, sehingga backend cukup membaca
error.code dan error.retryable . Apa pun errornya, backend tetap
menampilkan skor dan menandai draf AI sebagai belum tersedia. Page 7 of
11

------------------------------------------------------------------------

```{=html}
<!-- Halaman 8 -->
```
{ "error": { "code": "LLM_TIMEOUT", "message": "Layanan AI tidak
merespons dalam batas waktu.", "retryable": true, "request_id":
"9d1c6a52-0f3e-4b8a-a7d2-1e5f9c3b8a10", "details": null } } HTTP code
Kapan terjadi retryable Yang dilakukan backend 401 UNAUTHORIZED
X-API-Key kosong atau salah false Catat sebagai error konfigurasi,
jangan ulangi 413 PAYLOAD_TOO_LARGE Body lebih dari 16 KB false Perbaiki
data, jangan ulangi 422 INVALID_INPUT Field wajib hilang, tipe salah,
score \> max_score , kode dimensi ganda, atau ada field di luar skema
(termasuk data pribadi). details berisi daftar field yang bermasalah
false Tampilkan skor saja, catat details untuk diperbaiki 429
RATE_LIMITED Batas permintaan layanan AI terlampaui true Ulangi setelah
nilai header Retry- After 502 LLM_UPSTREAM_ERROR Penyedia LLM
mengembalikan error true Ulangi sekali, lalu tampilkan skor saja 502
LLM_OUTPUT_INVALID Keluaran LLM tetap tidak sesuai skema setelah 1 kali
percobaan ulang di layanan AI true Ulangi sekali, lalu tampilkan skor
saja Page 8 of 11

------------------------------------------------------------------------

```{=html}
<!-- Halaman 9 -->
```
Usulan status AI yang disimpan backend per asesmen: pending , ready ,
failed . Untuk failed , backend menyimpan error.code agar dasbor bisa
menampilkan pesan yang tepat, misalnya "Rekomendasi AI belum tersedia.
Skor tetap dapat ditinjau." Konsultan bisa memicu ulang pembuatan draf
dari dasbor. Timeout, retry, dan batas Batas waktu disusun berlapis
supaya backend selalu menerima jawaban (sukses atau error) sebelum klien
HTTP-nya menyerah. HTTP code Kapan terjadi retryable Yang dilakukan
backend 503 LLM_QUOTA_EXCEEDED Kuota atau saldo API penyedia habis false
Tampilkan skor saja, beri tahu tim 503 LLM_NOT_CONFIGURED API key LLM
tidak diatur di layanan AI false Tampilkan skor saja, beri tahu tim 504
LLM_TIMEOUT LLM tidak selesai dalam 20 detik true Ulangi sekali, lalu
tampilkan skor saja 500 INTERNAL_ERROR Error tak terduga di layanan AI
true Ulangi sekali, lalu tampilkan skor saja Batas Nilai Pemilik Timeout
satu panggilan ke LLM 20 detik Layanan AI Percobaan ulang ke LLM (error
sementara atau keluaran tidak sesuai skema) maks 1 kali, masih di dalam
anggaran total Layanan AI Anggaran total satu request di layanan AI 25
detik, lewat dari itu kembali LLM_TIMEOUT Layanan AI Timeout klien HTTP
backend 30 detik Backend Percobaan ulang dari backend maks 1 kali, hanya
jika retryable = true, jeda 2 detik Backend Page 9 of 11

------------------------------------------------------------------------

```{=html}
<!-- Halaman 10 -->
```
Karena satu panggilan bisa memakan 5 sampai 25 detik, siswa sebaiknya
tidak menunggu respons AI saat mengirim jawaban. Usulan: backend
menyimpan skor dulu, membalas siswa, lalu memanggil layanan AI di
belakang dan memperbarui status AI saat hasil datang. Health check: GET
/v1/health GET /v1/health menjawab dalam kurang dari 1 detik tanpa
memanggil LLM, sehingga aman dipakai Railway atau backend untuk
pengecekan berkala. Endpoint ini tidak butuh API key dan tidak pernah
menampilkan rahasia. { "status": "ok", "service": "sanedu-ai",
"version": "0.1.0", "contract_version": "0.1", "llm": { "configured":
true, "config_id": "cfg-a" } } HTTP 200 dengan status: "ok" : layanan
hidup dan API key LLM terpasang. HTTP 503 dengan status: "degraded" dan
llm.configured: false : layanan hidup tetapi tidak bisa membuat draf.
Backend boleh langsung menandai draf AI sebagai failed tanpa memanggil
/v1/recommendations . Tidak ada respons: layanan mati, perlakukan sama
seperti degraded . Privasi data Data pribadi siswa tidak pernah sampai
ke LLM. Aturannya: 1. Daftar putih field. Hanya field di tabel request
yang diterima. Skema FastAPI memakai extra="forbid" , jadi field
tambahan langsung ditolak dengan INVALID_INPUT , bukan diabaikan
diam-diam. Batas Nilai Pemilik Rate limit layanan AI 30 request per
menit per API key Layanan AI Ukuran body request 16 KB Layanan AI Page
10 of 11

------------------------------------------------------------------------

```{=html}
<!-- Halaman 11 -->
```
2.  ID tanpa makna. assessment_id adalah UUID acak dari backend. ID ini
    tidak dikirim ke LLM, hanya dipakai untuk mencocokkan respons.
3.  Yang dikirim ke LLM hanya kode tes, dimensi dan skornya, jenjang,
    peminatan sekolah, dan jumlah rekomendasi.
4.  Tidak ada penyimpanan. Layanan AI tidak menyimpan request maupun
    respons. Log hanya berisi request_id , config_id , latensi, dan kode
    error, tanpa isi prompt atau skor.
5.  Rahasia di env. AI_SERVICE_API_KEY dan API key penyedia LLM hanya
    ada di variabel lingkungan, tidak di repositori. Yang perlu
    dipastikan dengan backend Kontrak ini usulan dari sisi AI Engineer.
    Karena backend yang memanggil API, ada beberapa hal yang sebaiknya
    dicek bersama Arqan dan Kholil sebelum layanan FastAPI dibangun.
    Masukan bisa lewat komentar di dokumen ini. Pola pemanggilan: apakah
    backend memanggil layanan AI di belakang setelah skor tersimpan,
    atau menunggu respons AI secara langsung? Apakah status AI pending ,
    ready , failed beserta error.code cocok dengan skema database
    backend? Penghapusan data pribadi dikerjakan di backend sebelum
    request dikirim, atau di modul preprocessing di dalam layanan AI?
    Apakah autentikasi dengan X-API-Key cukup, dan di mana layanan AI
    akan dideploy? Page 11 of 11
