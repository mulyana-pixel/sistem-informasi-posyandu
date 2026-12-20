# API

REST API backend Go, format JSON, di bawah `/api`. Endpoint fitur yang tidak
aktif pada konfigurasi produk tidak tersedia. Daftar lengkap endpoint yang
direncanakan ada di SRS bagian 7.2.

Sudah berjalan pada kerangka awal:

| Metode dan path | Kegunaan |
|---|---|
| `GET /health` | Status backend, nama produk aktif, dan koneksi PostgreSQL |
| `GET /api/config` | Nama produk, 6 fitur inti, dan fitur variabel yang dipilih (FR-CFG-02) |
