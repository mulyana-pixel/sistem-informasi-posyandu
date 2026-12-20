# Sistem Informasi Posyandu

Sistem pencatatan kegiatan Posyandu satu basis kode dengan 3 konfigurasi
produk. Fitur dipilih lewat berkas konfigurasi sebelum deploy, bukan lewat
menu di aplikasi. Domain Posyandu adalah lanjutan dari Tugas 1 (domain
modelling) mata kuliah Rekayasa Perangkat Lunak dan Desain Sistem (RPLSD).

## Konfigurasi produk

| Konfigurasi | Berkas | Fitur |
|---|---|---|
| Posyandu Dasar | `config/p1-dasar.json` | 8 fitur: 6 inti, grafik pertumbuhan, penyuluhan |
| Posyandu Menengah | `config/p2-menengah.json` | 14 fitur: Dasar ditambah data kontak ibu, imunisasi, pengingat SMS, Portal Ibu, konfirmasi kehadiran |
| Posyandu Lengkap | `config/p3-lengkap.json` | 18 fitur aktif dari 19 fitur model, pengingat WhatsApp (SMS tidak aktif karena grup XOR) |

6 fitur inti selalu aktif di semua produk: Autentikasi dan Peran, Data Ibu
dan Balita, Jadwal Kegiatan, Pencatatan Kunjungan, Penimbangan dan
Pengukuran, dan Laporan Dasar. Layanan Tambahan (Imunisasi, Vitamin dan PMT,
Penyuluhan) adalah grup OR, dipilih minimal 1. Kanal pengingat adalah grup
XOR, WhatsApp atau SMS, dipilih tepat 1. Detail pohon fitur dan batasan
lintas-pohon ada di [docs/model-fitur.md](docs/model-fitur.md).

## Tautan live

Belum deploy. 2 konfigurasi live akan ditulis di sini beserta nama
konfigurasinya sebelum penilaian, lengkap dengan akun demo tiap peran
(kader, bidan/admin, dan ibu bila Portal Ibu aktif).

## Teknologi

- Frontend: Next.js (`frontend/`)
- Backend: Go, REST API JSON di bawah `/api` (`backend/`)
- Basis data: PostgreSQL
- Deployment dan menjalankan lokal: Docker Compose, satu container untuk
  frontend, backend, dan PostgreSQL. Dua konfigurasi live memakai basis kode
  yang sama dengan berkas konfigurasi produk yang berbeda.

## Menjalankan lokal

Kerangka aplikasi sudah bisa dijalankan lokal dengan Docker Compose:

```bash
cp .env.example .env
docker compose up --build
```

Frontend Next.js terbuka di `http://localhost:3000`, backend Go di
`http://localhost:8080` (`GET /health` dan `GET /api/config`), PostgreSQL di
port 5432. Konfigurasi produk yang aktif dipilih lewat `PRODUCT_CONFIG` pada
berkas `.env`, misalnya `config/p1-dasar.json` atau
`config/p3-lengkap.json`, lalu jalankan ulang `docker compose up`. Backend
menolak konfigurasi yang melanggar grup OR, grup XOR, atau batasan
lintas-pohon. Skema database dan data contoh sudah dibuat otomatis saat backend
dinyalakan. Akun demo untuk pengembangan: `kader`, `bidan`, dan `ibu`,
kata sandi semuanya `posyandu123` (login-nya dibuat pada tahap berikutnya).
Fitur inti dan fitur variabel menyusul di atas kerangka ini.

## Anggota Kelompok 7

| Nama | NIM |
|---|---|
| Helda Sopi Yani | 10223007 |
| Sinta Nur Fauziah | 10223122 |
| Mulyana | 10223012 |

## Dokumen

- [Model fitur](docs/model-fitur.md) — pohon fitur notasi FODA, grup OR/XOR,
  dan 5 batasan lintas-pohon.
- [SRS](docs/SRS.md) — kebutuhan, model domain, model variabilitas, dan
  matriks keterlacakan.

## Pesan commit

Pesan commit memakai awalan jenis perubahan dan kata kerja bahasa Inggris
(add, update, delete), isinya bahasa Indonesia, dan mencantumkan ID
kebutuhan yang dikerjakan:

- `feat: add login dan pemeriksaan peran (FR-AUTH-01)`
- `feat: update data ibu dan balita (FR-DATA-01)`
- `fix: update validator konfigurasi XOR (FR-CFG-01)`
- `chore: delete berkas lama restruktur backend`
- `docs: update dokumen arsitektur`
