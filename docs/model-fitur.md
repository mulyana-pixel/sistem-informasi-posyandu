# Model Fitur Sistem Informasi Posyandu

Notasi FODA. 19 fitur, 5 batasan lintas-pohon (cross-tree constraints).

## Pohon fitur

```text
Sistem Informasi Posyandu
├── [Inti] Autentikasi dan Peran
├── [Inti] Data Ibu dan Balita
│   └── [Opsional] Data Kontak Ibu
├── [Inti] Jadwal Kegiatan
├── [Inti] Pencatatan Kunjungan
├── [Inti] Penimbangan dan Pengukuran
├── [Inti] Laporan Dasar
├── [Opsional] Grafik Pertumbuhan
├── Layanan Tambahan [grup OR: pilih minimal satu]
│   ├── Imunisasi
│   ├── Vitamin dan PMT
│   └── Penyuluhan
├── [Opsional] Rujukan ke Puskesmas
├── [Opsional] Dashboard Puskesmas
├── [Opsional] Ekspor Laporan
├── [Opsional] Pengingat Jadwal
│   └── Kanal Pengingat [grup XOR: pilih tepat satu]
│       ├── WhatsApp
│       └── SMS
└── [Opsional] Portal Ibu
    └── [Opsional] Konfirmasi Kehadiran
```

## Grup OR dan XOR

- Grup OR Layanan Tambahan: setiap produk wajib memilih minimal satu dari
  Imunisasi, Vitamin dan PMT, atau Penyuluhan.
  Rumus: `Imunisasi OR VitaminPMT OR Penyuluhan`
- Grup XOR Kanal Pengingat: bila Pengingat Jadwal dipilih, kanal yang aktif
  tepat satu, WhatsApp atau SMS.
  Rumus: `PengingatJadwal -> (WhatsApp XOR SMS)`

## Batasan lintas-pohon

- CTC-01: Dashboard Puskesmas membutuhkan Ekspor Laporan.
  `DashboardPuskesmas -> EksporLaporan`
- CTC-02: Pengingat Jadwal membutuhkan Data Kontak Ibu.
  `PengingatJadwal -> DataKontakIbu`
- CTC-03: Rujukan ke Puskesmas membutuhkan Dashboard Puskesmas.
  `Rujukan -> DashboardPuskesmas`
- CTC-04: Portal Ibu membutuhkan Data Kontak Ibu.
  `PortalIbu -> DataKontakIbu`
- CTC-05: Konfirmasi Kehadiran membutuhkan Portal Ibu.
  `KonfirmasiKehadiran -> PortalIbu`

Konfirmasi Kehadiran adalah rencana hadir, bukan bukti kehadiran. Kehadiran
resmi tetap dicatat kader saat check-in pada hari kegiatan, dan laporan resmi
hanya menghitung Kunjungan hasil check-in tersebut.
