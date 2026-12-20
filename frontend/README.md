# Frontend

Kerangka awal sudah berjalan. Frontend memakai Next.js dan mengambil data dari REST API
backend Go.

Rencana strukturnya mengikuti model fitur:

- `core/` — tampilan fitur inti yang selalu aktif di semua konfigurasi
  produk.
- `features/` — satu folder per fitur opsional, nama foldernya sama dengan
  folder fitur yang bersesuaian di `backend/features/`. Menu fitur yang
  tidak aktif pada konfigurasi produk tidak ditampilkan.
