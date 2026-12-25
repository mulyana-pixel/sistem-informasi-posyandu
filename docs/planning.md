# Perencanaan dan Realisasi Pengembangan

Rencana pengembangan mengikuti SRS bagian 9.3. Semua tahap sudah
terealisasi; tenggat pengumpulan link repo 8 Januari 2027 pukul 23.59 WIB.

## Pembagian tugas

| Anggota | NIM | Bagian |
|---|---|---|
| Mulyana | 10223012 | Backend semua fitur dan deploy |
| Sinta Nur Fauziah | 10223122 | Frontend: login, dashboard, data ibu dan balita, jadwal, grafik |
| Helda Sopi Yani | 10223007 | Frontend: kunjungan dan penimbangan, laporan, Portal Ibu, layanan tambahan |

Pekerjaan dilacak dengan papan Kanban GitHub Projects dan issue repo;
commit yang menyelesaikan issue menutupnya otomatis.

## Tahapan

1. **Fondasi** — selesai. Repositori, SRS, model fitur 19 fitur dengan
   grup OR/XOR dan 5 batasan lintas-pohon, tiga konfigurasi produk
   (Dasar, Menengah, Lengkap), skema PostgreSQL 12 tabel, pemuat dan
   validator konfigurasi, Docker Compose.
2. **Fitur inti** — selesai. Autentikasi dan peran, data ibu dan balita,
   jadwal kegiatan, kunjungan, penimbangan, laporan dasar, grafik
   pertumbuhan, dan penyuluhan, beserta halaman frontend-nya.
3. **Fitur variabel** — selesai. Data kontak ibu, imunisasi, vitamin dan
   PMT, rujukan ke Puskesmas, dashboard Puskesmas, ekspor laporan,
   pengingat WhatsApp, Portal Ibu, dan konfirmasi kehadiran, masing-masing
   dengan halaman sendiri dan hanya tampil pada konfigurasi yang memilihnya.
4. **Deploy dua konfigurasi live** — selesai 25 Desember 2026. Posyandu
   Dasar (8 fitur) dan Posyandu Lengkap (18 fitur) live dari satu basis
   kode: frontend static di GitHub Pages lewat GitHub Actions, backend
   dan PostgreSQL di Railway. Tautan dan akun demo ada di README.
5. **Pengujian dan dokumentasi** — selesai. Uji otomatis Go untuk
   validator konfigurasi dan area backend, uji manual tambah data pada
   semua fitur produk live, SRS final, dan dokumentasi repo dirapikan
   sebelum pengumpulan.
