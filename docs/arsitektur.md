# Arsitektur

Aplikasi terdiri dari tiga bagian:

- `frontend/` — Next.js static export, tampilan kader, bidan/admin, dan
  Portal Ibu. Browser memanggil backend langsung
  (`NEXT_PUBLIC_API_URL` ditetapkan saat build); backend mengizinkan
  origin GitHub Pages dan localhost lewat CORS. Menu dan halaman hanya
  tampil untuk fitur yang aktif pada konfigurasi produk.
- `backend/` — Go, REST API JSON di bawah `/api`, autentikasi dan peran,
  aturan bisnis, dan validator konfigurasi produk. Setiap route dijaga
  berurutan: fitur aktif, login, lalu peran yang diizinkan.
- PostgreSQL — basis data, skemanya mengikuti model domain pada SRS
  bagian 3 dan dibuat migrasi di `backend/migrations/` saat backend
  dinyalakan. Lihat [skema-database.md](skema-database.md).

## Variabilitas

Satu basis kode menghasilkan tiga konfigurasi produk. Berkas konfigurasi di
folder `config/` (`p1-dasar.json`, `p2-menengah.json`, `p3-lengkap.json`)
memilih fitur yang aktif dan dibaca backend saat aplikasi dinyalakan.
Validator di `backend/config-loader/` memeriksa konfigurasi terhadap grup
OR Layanan Tambahan, grup XOR Kanal Pengingat, dan 5 batasan lintas-pohon;
konfigurasi yang melanggar ditolak. Frontend membaca `GET /api/config` dan
hanya menampilkan menu serta layar milik fitur yang aktif; endpoint fitur
yang tidak aktif menjawab 404. Model fiturnya ada di
[model-fitur.md](model-fitur.md).

## Struktur backend dan frontend

Backend: `main.go` di root backend untuk bootstrap dan route,
`config-loader/` untuk pembaca dan validator konfigurasi, `core/` untuk
logika per area (satu berkas per area: auth, data, jadwal, kunjungan,
laporan, layanan, portal, ringkasan, pengguna, cors), `features/` folder penanda
satu per fitur opsional, dan `migrations/` untuk skema PostgreSQL.

Frontend: `app/` untuk rute halaman, `core/` untuk komponen
per halaman beserta kerangka sidebar bersama, dan `features/` untuk
komponen fitur opsional.

## Deployment

Untuk lokal, ketiga bagian dijalankan Docker Compose. Untuk live, dua
konfigurasi di-deploy dari basis kode yang sama dengan berkas konfigurasi
berbeda: frontend static Posyandu Dasar dan Posyandu Lengkap di GitHub Pages
(di-deploy GitHub Actions, browser memanggil backend langsung), backend
dan PostgreSQL masing-masing di Railway. Tautan live dan akun demo ada di
README; detail kebutuhan ada di [SRS](SRS.md) bagian 9.
