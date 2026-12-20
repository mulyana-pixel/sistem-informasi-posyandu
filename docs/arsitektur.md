# Arsitektur

Aplikasi terdiri dari tiga bagian yang dijalankan dengan Docker Compose:

- `frontend/` — Next.js, tampilan kader, bidan/admin, dan Portal Ibu.
- `backend/` — Go, REST API JSON di bawah `/api`, autentikasi dan peran,
  aturan bisnis, dan validator konfigurasi produk.
- PostgreSQL — basis data, skemanya mengikuti model domain pada SRS bagian 3.

Satu basis kode menghasilkan tiga konfigurasi produk. Berkas konfigurasi di
folder `config/` (`p1-dasar.json`, `p2-menengah.json`, `p3-lengkap.json`)
memilih fitur yang aktif dan dibaca backend saat aplikasi dinyalakan.
Validator memeriksa konfigurasi terhadap grup OR, grup XOR, dan 5 batasan
lintas-pohon. Frontend membaca `GET /api/config` dan hanya menampilkan menu
serta layar milik fitur yang aktif; endpoint fitur yang tidak aktif juga
tidak tersedia.

Kode dipisah menjadi `core/` untuk fitur inti yang selalu aktif dan
`features/` untuk satu folder per fitur opsional, dengan nama folder yang
sama di backend dan frontend.

Posyandu Dasar dan Posyandu Lengkap di-deploy live dari basis kode yang sama
dengan berkas konfigurasi berbeda. Detail kebutuhan ada di
[SRS](SRS.md) bagian 9.
