# Backend

Kerangka awal, skema database, serta login dan pemeriksaan peran
(FR-AUTH-01) sudah berjalan. Backend memakai Go dan menyediakan REST API JSON di bawah
`/api` untuk frontend Next.js, dengan basis data PostgreSQL.

Struktur foldernya mengikuti pola WangiKiloan:

- `main.go` — titik masuk backend, mendaftarkan endpoint fitur inti dan
  fitur opsional yang aktif di konfigurasi produk.
- `config-loader/` — pembaca dan validator berkas konfigurasi produk dari
  folder `config/` di root repo (FR-CFG-01).
- `core/` — fitur inti yang selalu aktif di semua konfigurasi produk, satu
  berkas per area, misalnya `db.go` dan `auth.go`.
- `features/` — satu folder per fitur opsional, misalnya `portal-ibu/` dan
  `konfirmasi-kehadiran/`; endpoint-nya hanya didaftarkan bila fiturnya
  dipilih, selain itu menjawab 404 (FR-CFG-02).
- `migrations/` — skema PostgreSQL dan data contoh bernomor urut
  `00001_...`, dijalankan saat backend dinyalakan.
