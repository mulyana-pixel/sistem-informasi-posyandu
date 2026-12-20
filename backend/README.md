# Backend

Kerangka awal dan skema database sudah berjalan. Backend memakai Go dan menyediakan REST API JSON di bawah
`/api` untuk frontend Next.js, dengan basis data PostgreSQL.

Rencana strukturnya mengikuti model fitur:

- `core/` — fitur inti yang selalu aktif di semua konfigurasi produk.
- `features/` — satu folder per fitur opsional, nama foldernya sama dengan
  folder fitur yang bersesuaian di `frontend/features/`.
- Pembaca berkas konfigurasi produk dari folder `config/` di root repo.
