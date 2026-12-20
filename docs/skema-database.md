# Skema Database

Basis data memakai PostgreSQL. Skema mengikuti 12 kelas model domain pada
SRS bagian 3 dan dibuat oleh migrasi di `backend/migrations/` yang dijalankan
backend saat aplikasi dinyalakan:

| Tabel | Kelas domain | Isi |
|---|---|---|
| `posyandu` | Posyandu | Identitas posyandu, satu baris per instalasi |
| `pengguna` | Pengguna | Akun login dengan peran KADER, BIDAN_ADMIN, dan/atau IBU; `ibu_id` unik untuk akun Portal Ibu |
| `ibu` | Ibu | Data ibu, nomor HP hanya dicatat bila Data Kontak Ibu aktif |
| `balita` | Balita | Anak terdaftar, tanggal lahir dan jenis kelamin |
| `kegiatan` | Kegiatan | Jadwal kegiatan posyandu |
| `kunjungan` | Kunjungan | Check-in resmi kader, unik per balita dan kegiatan |
| `penimbangan` | Penimbangan | Berat dan tinggi badan, satu per kunjungan, harus lebih besar dari nol |
| `materi_penyuluhan` | MateriPenyuluhan | Materi edukasi fitur Penyuluhan |
| `imunisasi` | Imunisasi | Pemberian vaksin fitur Imunisasi |
| `pemberian_vitamin_pmt` | PemberianVitaminPMT | Pemberian vitamin/PMT |
| `rujukan` | Rujukan | Rujukan ke Puskesmas dan status tindak lanjutnya |
| `konfirmasi_kehadiran` | KonfirmasiKehadiran | Rencana hadir ibu, unik per balita dan kegiatan, terpisah dari Kunjungan |

Tabel milik fitur opsional hanya dipakai pada konfigurasi produk yang
memilih fitur tersebut. Migrasi `00002_data_contoh.sql` mengisi data contoh:
Posyandu Melati, akun demo kader, bidan, dan ibu (kata sandi `posyandu123`),
4 balita, 2 kegiatan, 2 kunjungan beserta penimbangannya. Migrasi dan data
contoh aman dijalankan berulang tanpa menduplikasi data.
