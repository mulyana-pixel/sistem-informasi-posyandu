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
| Posyandu Lengkap | `config/p3-lengkap.json` | 19 fitur: semua fitur aktif, pengingat WhatsApp |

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

Belum ditentukan. Bagian ini diisi setelah stack aplikasi diputuskan
kelompok, termasuk frontend, backend, basis data, dan tempat deploy-nya.

## Menjalankan lokal

Belum bisa dijalankan, kode aplikasinya menyusul. Setelah aplikasi dibangun,
bagian ini berisi prasyarat, langkah setup pertama kali, cara menjalankan
migrasi dan seed bila ada, dan cara mengganti konfigurasi produk.

## Anggota Kelompok 7

| Nama | NIM |
|---|---|
| Helda Sopi Yani | 10223007 |
| Sinta Nur Fauziah | 10223122 |
| Mulyana | 10223012 |

## Dokumen

- [Model fitur](docs/model-fitur.md) — pohon fitur notasi FODA, grup OR/XOR,
  dan 5 batasan lintas-pohon.
- SRS menyusul di folder `docs/`.
