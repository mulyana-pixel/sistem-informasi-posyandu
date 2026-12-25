# API

REST API backend Go, format JSON, di bawah `/api`, mengikuti SRS bagian
7.2. Route selain `/health`, `/api/config`, dan login wajib membawa header
`Authorization: Bearer <token>`. Peran yang tidak diizinkan dijawab 403,
fitur yang tidak aktif pada konfigurasi produk dijawab 404.

## Umum dan autentikasi

| Metode dan path | Kegunaan |
|---|---|
| `GET /health` | Status backend, nama produk aktif, dan koneksi PostgreSQL |
| `GET /api/config` | Nama produk, 6 fitur inti, dan fitur variabel yang dipilih (FR-CFG-02) |
| `POST /api/auth/login` | Login username dan password, jawaban berisi token dan data pengguna (FR-AUTH-01) |
| `GET /api/auth/me` | Pengguna yang sedang login, wajib header `Authorization: Bearer <token>` |
| `GET /api/portal-ibu/profil` | Profil ibu yang login; hanya ada bila Portal Ibu aktif dan hanya peran IBU |
## Data ibu dan balita

Hanya peran KADER dan BIDAN_ADMIN.

| Metode dan path | Kegunaan |
|---|---|
| `GET /api/mothers` | Daftar ibu, cari dengan `?q=nama`; nomor HP hanya tampil bila Data Kontak Ibu aktif (FR-DATA-01, FR-DATA-03) |
| `POST /api/mothers` | Tambah ibu, isi `name` dan `phone` bila Data Kontak Ibu aktif |
| `PUT /api/mothers/{id}` | Ubah data ibu |
| `GET /api/children` | Daftar balita beserta nama ibunya, cari dengan `?q=nama` |
| `POST /api/children` | Tambah balita, isi `motherId`, `name`, `birthDate` (YYYY-MM-DD), `sex` (`LAKI_LAKI`/`PEREMPUAN`) |
| `PUT /api/children/{id}` | Ubah data balita |
| `GET /api/children/{id}` | Detail balita beserta riwayat penimbangan `measurements` (FR-DATA-02) |

## Jadwal kegiatan

Hanya peran KADER dan BIDAN_ADMIN.

| Metode dan path | Kegunaan |
|---|---|
| `GET /api/activities` | Daftar jadwal kegiatan urut tanggal, saring per bulan dengan `?month=YYYY-MM`; tiap kegiatan berisi `status` Selesai atau Akan datang (FR-JADWAL-01, FR-JADWAL-03) |
| `POST /api/activities` | Buat jadwal, isi `title`, `date` (YYYY-MM-DD), `startTime` dan `endTime` (HH:MM), `location` |
| `PUT /api/activities/{id}` | Ubah jadwal kegiatan |
| `GET /api/activities/next` | Satu kegiatan terdekat yang belum lewat untuk dashboard, `activity` bernilai null bila tidak ada (FR-JADWAL-02) |

## Kunjungan dan penimbangan

Hanya peran KADER dan BIDAN_ADMIN.

| Metode dan path | Kegunaan |
|---|---|
| `GET /api/activities/{id}/visits` | Daftar kunjungan satu kegiatan beserta penimbangannya; kegiatan tidak ada dijawab 404 (FR-KUNJ-02, FR-TIMBANG-02) |
| `POST /api/activities/{id}/check-ins` | Check-in balita, isi `childId`; balita yang sudah check-in dijawab 409 (FR-KUNJ-01) |
| `POST /api/visits/{id}/measurement` | Catat atau koreksi penimbangan, isi `weightKg` dan `heightCm`, keduanya harus lebih besar dari nol (FR-TIMBANG-01) |

## Laporan

Hanya peran KADER dan BIDAN_ADMIN.

| Metode dan path | Kegunaan |
|---|---|
| `GET /api/reports/activities` | Laporan dasar per kegiatan: `checkedInCount`, `measuredCount`, dan `plannedCount` yang dihitung terpisah (FR-LAP-01) |
| `GET /api/reports/activities.csv` | Unduh rekap laporan sebagai CSV; hanya ada bila Ekspor Laporan aktif (FR-LAP-03) |

## Layanan tambahan

Hanya peran KADER dan BIDAN_ADMIN, kecuali membaca materi penyuluhan yang
juga boleh peran IBU.

| Metode dan path | Kegunaan |
|---|---|
| `GET /api/immunizations` | Daftar imunisasi, saring per balita dengan `?childId=`; hanya bila Imunisasi aktif (FR-IMUN-02) |
| `POST /api/immunizations` | Catat imunisasi, isi `childId`, `vaccine`, `dose`, `givenAt` (FR-IMUN-01) |
| `GET /api/supplements` | Daftar pemberian vitamin/PMT, saring `?childId=`; hanya bila Vitamin dan PMT aktif (FR-VIT-02) |
| `POST /api/supplements` | Catat vitamin/PMT, isi `childId`, `type`, `item`, `givenAt` (FR-VIT-01) |
| `GET /api/counseling-materials` | Daftar materi penyuluhan, boleh dibaca ibu; hanya bila Penyuluhan aktif (FR-SULUH-02) |
| `POST /api/counseling-materials` | Tambah materi, isi `title`, `summary`, `activityId` bila terkait kegiatan (FR-SULUH-01) |
| `GET /api/referrals` | Daftar rujukan, saring `?childId=`; hanya bila Rujukan ke Puskesmas aktif |
| `POST /api/referrals` | Catat rujukan, isi `childId`, `reason`, `destination` (bawaan Puskesmas) (FR-RUJUK-01) |
| `PATCH /api/referrals/{id}` | Ubah status rujukan, isi `status`; hanya BIDAN_ADMIN (FR-RUJUK-02) |

## Portal Ibu

Hanya peran IBU dan hanya menyentuh anaknya sendiri. Portal menyertakan
riwayat imunisasi dan materi penyuluhan bila fitur itu aktif
(FR-PORTAL-02).

| Metode dan path | Kegunaan |
|---|---|
| `GET /api/portal/me` | Jadwal berikutnya dan data anak milik ibu yang login; hanya bila Portal Ibu aktif (FR-PORTAL-01) |
| `PUT /api/portal/activities/{id}/confirmation` | Ibu menyatakan berencana hadir atau batal, isi `childId` dan `status`; hanya bila Konfirmasi Kehadiran aktif (FR-KONF-01, FR-KONF-02) |

## Pengingat, grafik, dan dashboard Puskesmas

Nomor HP pada daftar pengingat ditampilkan tersamar; tautan WhatsApp/SMS-nya
tetap memakai nomor asli (FR-DATA-03).

| Metode dan path | Kegunaan |
|---|---|
| `GET /api/reminders` | Daftar ibu yang perlu diingatkan untuk kegiatan berikutnya (atau `?activityId=`) beserta tautan WhatsApp/SMS siap kirim; hanya bila Pengingat Jadwal aktif (FR-INGAT-01 sampai FR-INGAT-03) |
| `GET /api/children/{id}/growth` | Titik grafik berat dan tinggi balita; ibu hanya anaknya sendiri; hanya bila Grafik Pertumbuhan aktif (FR-GRAFIK-01) |
| `GET /api/dashboard/puskesmas` | Ringkasan kunjungan, imunisasi, dan rujukan per kegiatan; hanya BIDAN_ADMIN dan bila Dashboard Puskesmas aktif (FR-LAP-02) |

## Kelola akun

| Metode dan path | Kegunaan |
|---|---|
| `GET /api/users` | Daftar akun pengguna; hanya BIDAN_ADMIN (FR-AUTH-02) |
| `POST /api/users` | Buat akun kader/bidan, isi `name`, `username`, `password`, `roles`; hanya BIDAN_ADMIN (FR-AUTH-02) |
| `PATCH /api/users/{id}` | Ubah nama atau nonaktifkan/aktifkan akun, isi `name` dan/atau `active`; hanya BIDAN_ADMIN (FR-AUTH-02) |
| `POST /api/mothers/{id}/portal-account` | Buatkan akun Portal Ibu untuk ibu bernomor HP, isi `username` dan `password`; hanya bila Portal Ibu aktif (FR-DATA-04) |
