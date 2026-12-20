# Skema Database

Basis data memakai PostgreSQL. Skema mengikuti 12 kelas model domain pada
SRS bagian 3: Posyandu, Pengguna (peran Kader, Bidan/Admin, dan Ibu bila
Portal Ibu aktif), Ibu, Balita, Kegiatan, Kunjungan, Penimbangan,
MateriPenyuluhan, Imunisasi, PemberianVitaminPMT, Rujukan, dan
KonfirmasiKehadiran sebagai entitas tersendiri yang terpisah dari Kunjungan.
Tabel milik fitur opsional hanya dipakai pada konfigurasi produk yang
memilih fitur tersebut.
