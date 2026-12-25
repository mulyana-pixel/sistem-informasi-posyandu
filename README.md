# Sistem Informasi Posyandu

Sistem Informasi Posyandu adalah **Software Product Line (SPL)** untuk
pencatatan layanan Posyandu. Satu basis kode menghasilkan beberapa varian
produk yang dipilih sepenuhnya lewat berkas konfigurasi sebelum deploy,
bukan lewat menu di aplikasi. Domain Posyandu adalah lanjutan dari Tugas 1
(domain modelling) mata kuliah Rekayasa Perangkat Lunak dan Desain Sistem
(RPLSD), dikerjakan Kelompok 7.

Dokumen terkait:

- [`docs/SRS.md`](docs/SRS.md) — spesifikasi kebutuhan (SRS final),
  PDF-nya di [`docs/SRS.pdf`](docs/SRS.pdf)
- [`docs/model-fitur.md`](docs/model-fitur.md) — pohon fitur notasi FODA,
  grup OR/XOR, dan 5 batasan lintas-pohon
- [`docs/arsitektur.md`](docs/arsitektur.md) — arsitektur sistem
- [`docs/api.md`](docs/api.md) — kontrak REST API
- [`docs/skema-database.md`](docs/skema-database.md) — skema PostgreSQL
- [`docs/planning.md`](docs/planning.md) — rencana dan realisasi pengembangan
- [`docs/penggunaan-ai.md`](docs/penggunaan-ai.md) — catatan penggunaan AI

## Tautan live

| Konfigurasi | Tautan |
|---|---|
| Posyandu Dasar | https://mulyana-pixel.github.io/sistem-informasi-posyandu/dasar/ |
| Posyandu Lengkap | https://mulyana-pixel.github.io/sistem-informasi-posyandu/lengkap/ |

Frontend static di GitHub Pages, di-deploy GitHub Actions; backend Go dan PostgreSQL di Railway. Akun demo:

| Peran | Username | Kata sandi | Dasar | Lengkap |
|---|---|---|---|---|
| Kader | `kader` | `posyandu123` | ya | ya |
| Bidan/Admin | `bidan` | `posyandu123` | ya | ya |
| Ibu | `ibu` | `posyandu123` | tidak | ya, masuk Portal Ibu |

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
XOR, WhatsApp atau SMS, dipilih tepat 1. Backend menolak konfigurasi yang
melanggar grup OR, grup XOR, atau 5 batasan lintas-pohon.

## Stack

| Lapisan | Teknologi |
|---|---|
| Frontend | Next.js 15, React 19 |
| Backend | Go 1.23, REST API JSON di bawah `/api` |
| Basis data | PostgreSQL 16 |
| Autentikasi | Token bertanda tangan (12 jam), bcrypt, peran Kader/Bidan-Admin/Ibu |
| Pengujian | Uji otomatis Go (`go test`), uji manual pada produk live |
| Deployment | Docker Compose untuk lokal; GitHub Actions + GitHub Pages (frontend static) dan Railway (backend + PostgreSQL) untuk live |

## Struktur proyek

```text
sistem-informasi-posyandu/
├── config/                  # Konfigurasi produk P1 Dasar, P2 Menengah, P3 Lengkap
├── feature-model/           # Definisi model fitur (feature-model.json)
├── backend/                 # Backend Go
│   ├── main.go              # Bootstrap, route, penjaga login/peran/fitur
│   ├── config-loader/       # Pembaca dan validator konfigurasi produk
│   ├── core/                # Logika per area: auth, data, jadwal, kunjungan,
│   │                        #   laporan, layanan, portal, ringkasan, pengguna
│   ├── features/            # Folder penanda satu per fitur opsional
│   └── migrations/          # Skema PostgreSQL dan data contoh
├── frontend/                # Frontend Next.js
│   ├── app/                 # Rute halaman (static export)
│   ├── core/                # Komponen per halaman dan kerangka sidebar
│   └── features/            # Komponen fitur opsional (grafik pertumbuhan)
├── docs/                    # SRS, model fitur, arsitektur, API, perencanaan
├── .github/workflows/       # GitHub Actions: uji Go, build, deploy Pages
└── docker-compose.yml       # Frontend, backend, dan PostgreSQL untuk lokal
```

## Prasyarat

- Docker dan Docker Compose, untuk menjalankan lokal.
- Go, hanya bila menjalankan uji backend di luar Docker.

## Menjalankan lokal

```bash
cp .env.example .env
docker compose up --build
```

Frontend terbuka di `http://localhost:3000`, backend di
`http://localhost:8080` (`GET /health` dan `GET /api/config`), PostgreSQL di
port 5432. Konfigurasi produk yang aktif dipilih lewat `PRODUCT_CONFIG` pada
berkas `.env`, misalnya `config/p1-dasar.json` atau
`config/p3-lengkap.json`, lalu jalankan ulang `docker compose up`. Skema
database dan data contoh dibuat otomatis saat backend dinyalakan, termasuk
akun demo di atas.

## Pengujian

```bash
cd backend
go test ./...
```

Uji otomatis Go mencakup validator konfigurasi, autentikasi, data, jadwal,
kunjungan, dan laporan. Selain itu kedua produk live diuji manual: login
tiap peran dan tambah data pada semua fitur yang aktif.

## Anggota Kelompok 7

| Nama | NIM | Bagian |
|---|---|---|
| Helda Sopi Yani | 10223007 | Frontend |
| Sinta Nur Fauziah | 10223122 | Frontend |
| Mulyana | 10223012 | Backend dan deploy |
