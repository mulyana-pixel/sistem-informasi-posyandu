# API

REST API backend Go, format JSON, di bawah `/api`. Endpoint fitur yang tidak
aktif pada konfigurasi produk tidak tersedia. Daftar lengkap endpoint yang
direncanakan ada di SRS bagian 7.2.

Sudah berjalan pada kerangka awal:

| Metode dan path | Kegunaan |
|---|---|
| `GET /health` | Status backend, nama produk aktif, dan koneksi PostgreSQL |
| `GET /api/config` | Nama produk, 6 fitur inti, dan fitur variabel yang dipilih (FR-CFG-02) |
| `POST /api/auth/login` | Login username dan password, jawaban berisi token dan data pengguna (FR-AUTH-01) |
| `GET /api/auth/me` | Pengguna yang sedang login, wajib header `Authorization: Bearer <token>` |
| `GET /api/portal-ibu/profil` | Profil ibu yang login; hanya ada bila Portal Ibu aktif dan hanya peran IBU |

Route selain `/health`, `/api/config`, dan login wajib membawa token.
Peran yang tidak diizinkan dijawab 403, fitur yang tidak aktif pada
konfigurasi produk dijawab 404.
