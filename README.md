# Sistem Informasi Posyandu

Tugas 2 Rekayasa Perangkat Lunak dan Desain Sistem (RPLSD) — Pengembangan
Software berbasis lini produk (software product line). Domain Posyandu adalah
lanjutan dari Tugas 1 (domain modelling).

## Kelompok 7

| Nama | NIM |
|---|---|
| Helda Sopi Yani | 10223007 |
| Sinta Nur Fauziah | 10223122 |
| Mulyana | 10223012 |

## Gambaran

Satu basis kode dipakai untuk beberapa produk Posyandu. Fitur yang aktif di
tiap produk dipilih lewat file konfigurasi, jadi perbedaan antar produk tidak
dibuat dengan menyalin kode.

Model fiturnya mempunyai 19 fitur. Enam fitur inti selalu aktif di semua
produk: Autentikasi dan Peran, Data Ibu dan Balita, Jadwal Kegiatan,
Pencatatan Kunjungan, Penimbangan dan Pengukuran, dan Laporan Dasar. Fitur
lainnya opsional, termasuk Grafik Pertumbuhan, grup Layanan Tambahan
(Imunisasi, Vitamin dan PMT, Penyuluhan — pilih minimal satu), Rujukan ke
Puskesmas, Dashboard Puskesmas, Ekspor Laporan, Pengingat Jadwal dengan kanal
WhatsApp atau SMS (pilih tepat satu), Portal Ibu, dan Konfirmasi Kehadiran.

Detail pohon fitur, grup OR/XOR, dan batasan lintas-pohon ada di
[docs/model-fitur.md](docs/model-fitur.md).

## Tiga konfigurasi produk

| Konfigurasi | Keterangan |
|---|---|
| Posyandu Dasar | Pencatatan dasar untuk kader, grafik pertumbuhan, dan penyuluhan. |
| Posyandu Menengah | Dasar ditambah imunisasi, pengingat jadwal via SMS, Portal Ibu, dan konfirmasi kehadiran. |
| Posyandu Lengkap | Semua fitur aktif, pengingat jadwal via WhatsApp. |

File konfigurasinya ada di folder `configs/` (`dasar.json`, `menengah.json`,
`lengkap.json`). Menu dan halaman fitur yang tidak aktif tidak ditampilkan.

## Struktur repo

```text
.
├── configs/   # konfigurasi tiap produk
├── docs/      # dokumentasi, termasuk model fitur dan SRS
└── README.md
```

## Status

Struktur awal. SRS dan kode aplikasi menyusul.
