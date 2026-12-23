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
| `GET /api/mothers` | Daftar ibu, cari dengan `?q=nama`; nomor HP hanya tampil bila Data Kontak Ibu aktif (FR-DATA-01, FR-DATA-03) |
| `POST /api/mothers` | Tambah ibu, isi `name` dan `phone` bila Data Kontak Ibu aktif |
| `PUT /api/mothers/{id}` | Ubah data ibu |
| `GET /api/children` | Daftar balita beserta nama ibunya, cari dengan `?q=nama` |
| `POST /api/children` | Tambah balita, isi `motherId`, `name`, `birthDate` (YYYY-MM-DD), `sex` (`LAKI_LAKI`/`PEREMPUAN`) |
| `PUT /api/children/{id}` | Ubah data balita |
| `GET /api/children/{id}` | Detail balita beserta riwayat penimbangan `measurements` (FR-DATA-02) |

Endpoint data ibu dan balita hanya untuk peran KADER dan BIDAN_ADMIN.
| `GET /api/activities` | Daftar jadwal kegiatan urut tanggal, saring per bulan dengan `?month=YYYY-MM`; tiap kegiatan berisi `status` Selesai atau Akan datang (FR-JADWAL-01, FR-JADWAL-03) |
| `POST /api/activities` | Buat jadwal, isi `title`, `date` (YYYY-MM-DD), `startTime` dan `endTime` (HH:MM), `location` |
| `PUT /api/activities/{id}` | Ubah jadwal kegiatan |
| `GET /api/activities/next` | Satu kegiatan terdekat yang belum lewat untuk dashboard, `activity` bernilai null bila tidak ada (FR-JADWAL-02) |

Endpoint jadwal kegiatan hanya untuk peran KADER dan BIDAN_ADMIN.
| `GET /api/activities/{id}/visits` | Daftar kunjungan satu kegiatan beserta penimbangannya; kegiatan tidak ada dijawab 404 (FR-KUNJ-02, FR-TIMBANG-02) |
| `POST /api/activities/{id}/check-ins` | Check-in balita, isi `childId`; balita yang sudah check-in dijawab 409 (FR-KUNJ-01) |
| `POST /api/visits/{id}/measurement` | Catat atau koreksi penimbangan, isi `weightKg` dan `heightCm`, keduanya harus lebih besar dari nol (FR-TIMBANG-01) |

Endpoint kunjungan dan penimbangan hanya untuk peran KADER dan BIDAN_ADMIN.
| `GET /api/reports/activities` | Laporan dasar per kegiatan: `checkedInCount`, `measuredCount`, dan `plannedCount` yang dihitung terpisah (FR-LAP-01) |
| `GET /api/reports/activities.csv` | Unduh rekap laporan sebagai CSV; hanya ada bila Ekspor Laporan aktif (FR-LAP-03) |

Endpoint laporan hanya untuk peran KADER dan BIDAN_ADMIN.

Route selain `/health`, `/api/config`, dan login wajib membawa token.
Peran yang tidak diizinkan dijawab 403, fitur yang tidak aktif pada
konfigurasi produk dijawab 404.
