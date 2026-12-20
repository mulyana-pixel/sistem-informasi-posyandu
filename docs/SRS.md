# SRS: Lini Produk Sistem Informasi Posyandu

17 Desember 2026 · Kelompok 7

- Helda Sopi Yani — 10223007
- Sinta Nur Fauziah — 10223122
- Mulyana — 10223012

Status: draf untuk ditinjau kelompok. Struktur mengikuti contoh SRS WarungKu.
Nama produk, teknologi final, dan pembagian tugas masih menunggu keputusan
kelompok.

## 1. Pendahuluan

Sistem Informasi Posyandu adalah lini produk perangkat lunak (software
product line, SPL) untuk pencatatan layanan Posyandu di Indonesia. Satu basis
kode menghasilkan beberapa produk dengan menyalakan atau mematikan fitur:
Posyandu kecil yang hanya mencatat kunjungan dan penimbangan, sampai Posyandu
yang juga mengelola imunisasi, rujukan, pengingat jadwal, dan portal untuk
ibu. Dokumen ini adalah kelanjutan model domain Posyandu pada Tugas 1.

### 1.1 Tujuan

Dokumen ini menetapkan apa yang harus dilakukan Sistem Informasi Posyandu,
bagian mana yang sama di semua produk, dan bagian mana yang bervariasi.
Pembacanya adalah anggota Kelompok 7, dosen sebagai product owner, dan
pengembang yang akan merancang, membangun, menguji, dan men-deploy sistem.

### 1.2 Ruang lingkup

Termasuk:

Pengelolaan data ibu dan balita, jadwal kegiatan, pencatatan kunjungan,
penimbangan dan pengukuran, dan laporan dasar. Fitur opsional: data kontak
ibu, grafik pertumbuhan, imunisasi, vitamin dan PMT, penyuluhan, rujukan ke
Puskesmas, dashboard Puskesmas, ekspor laporan, pengingat jadwal lewat
WhatsApp atau SMS, Portal Ibu, dan konfirmasi kehadiran. Konfigurasi produk
dengan memilih fitur dari model variabilitas (bagian 4).

Tidak termasuk:

Diagnosis, penentuan status gizi otomatis, konsultasi medis, dan chat dengan
tenaga kesehatan. Grafik hanya menampilkan hasil pengukuran. Pengiriman
WhatsApp dan SMS otomatis lewat gateway berbayar; aplikasi menyiapkan tautan
dan pesan siap kirim, pengiriman dilakukan kader. Integrasi dengan sistem
Puskesmas, Dinas Kesehatan, atau aplikasi kesehatan lain. Pengelolaan stok
vaksin dan PMT, keuangan, dan banyak Posyandu dalam satu instalasi.

### 1.3 Definisi

| Istilah | Arti |
|---|---|
| SPL | Software product line: keluarga produk yang dibangun dari aset inti bersama dan variasi yang dikelola. |
| Fitur | Karakteristik yang terlihat oleh pengguna dan dapat dimasukkan atau tidak ke dalam sebuah produk. |
| Model fitur | Pohon fitur dengan relasi wajib, opsional, OR, dan XOR (alternatif), ditambah batasan lintas-pohon. |
| Konfigurasi produk | Pilihan fitur yang valid dan mendefinisikan satu produk. |
| Kader | Petugas Posyandu yang mencatat data ibu, balita, kunjungan, dan penimbangan. |
| Bidan/Admin | Petugas Puskesmas atau pengelola yang memantau ringkasan dan rujukan. |
| Kunjungan | Kehadiran resmi balita pada satu kegiatan, dicatat kader saat check-in. |
| Check-in resmi | Pencatatan kehadiran oleh kader pada hari kegiatan. Hanya check-in yang masuk laporan kehadiran. |
| Rencana hadir | Pernyataan ibu melalui Portal Ibu bahwa ia berencana datang. Bukan bukti kehadiran dan tidak masuk laporan. |
| PMT | Pemberian makanan tambahan untuk balita. |
| Portal Ibu | Tampilan khusus ibu untuk melihat jadwal dan catatan anaknya sendiri. |

### 1.4 Konvensi

ID kebutuhan: FR-<area>-<nomor> untuk kebutuhan fungsional dan NFR-<nomor>
untuk kebutuhan non-fungsional. Setiap kebutuhan fungsional menyebut fitur
pemiliknya. Inti berarti kebutuhan itu ada di semua produk. Prioritas memakai
MoSCoW: Must (wajib), Should (sebaiknya ada), Could (boleh ada). ID kebutuhan
dipakai pada commit, pengujian, dan issue di repositori.

## 2. Deskripsi umum

Setiap produk Sistem Informasi Posyandu adalah aplikasi web yang dijalankan
satu Posyandu di browser laptop atau ponsel. Server berjalan di cloud, dan
satu instalasi melayani satu Posyandu. Fitur yang aktif ditentukan oleh file
konfigurasi produk yang dibaca saat aplikasi dinyalakan.

### 2.1 Perspektif produk

Sistem ini menggantikan buku register dan rekap tulis tangan kader. Sistem
ini baru, berdiri sendiri, dan tidak wajib terhubung ke sistem luar. Backend
menyediakan REST API, dan frontend berupa aplikasi web untuk kader dan
bidan/admin. Ibu hanya berinteraksi lewat Portal Ibu yang bersifat lihat
saja, kecuali konfirmasi kehadiran.

### 2.2 Kelompok pengguna

| Pengguna | Peran di Sistem Informasi Posyandu | Ada di |
|---|---|---|
| Kader | Mengelola data ibu dan balita, jadwal, check-in kunjungan, penimbangan, layanan tambahan, pengingat, dan laporan dasar. | Semua produk |
| Bidan/Admin | Memantau ringkasan layanan, imunisasi, dan rujukan; mengelola akun pengguna. | Semua produk; dashboard ringkasan hanya pada produk dengan Dashboard Puskesmas |
| Ibu | Melihat jadwal berikutnya dan catatan anaknya sendiri, menyatakan berencana hadir atau batal. | Produk dengan Portal Ibu |

Di Posyandu kecil, kader sering juga menjadi pengelola data. Satu akun boleh
memegang peran Kader dan Bidan/Admin.

### 2.3 Lingkungan operasi

Klien: versi terbaru Chrome, Edge, Firefox, atau Safari, di layar dengan
lebar 360 px ke atas. Portal Ibu dirancang untuk ponsel.

Server: di cloud. Backend berjalan sebagai container, dengan basis data
relasional terkelola. Setiap Posyandu punya instalasi sendiri dengan alamat
HTTPS-nya. Tidak ada server di Posyandu.

Jaringan: kader membutuhkan koneksi internet (Wi-Fi atau data seluler) karena
server ada di cloud.

### 2.4 Batasan

Antarmuka memakai Bahasa Indonesia. Berat badan dicatat dalam kilogram dengan
satu angka desimal dan tinggi badan dalam sentimeter dengan satu angka
desimal. Konfigurasi produk harus memenuhi batasan model fitur (bagian 4.2).
Aplikasi menolak berjalan jika konfigurasinya tidak valid. Menu, layar, dan
endpoint fitur yang tidak dipilih tidak ditampilkan. Pekerjaan harus dapat
diselesaikan Kelompok 7 sebelum 8 Januari 2027, jadi arsitekturnya tetap
monolit sederhana dengan satu basis kode.

### 2.5 Asumsi dan ketergantungan

Satu Posyandu melayani paling banyak 200 balita terdaftar dan mengadakan
kegiatan utama satu kali sebulan, ditambah kegiatan penyuluhan. Kader dan
bidan/admin mempunyai akun login sendiri. Ibu yang memakai Portal Ibu
mempunyai nomor HP yang tercatat dan akun yang dibuatkan kader. Data contoh
pada desain dan demo bersifat fiktif.

## 3. Model domain

Domain ini mempunyai 12 kelas. Kunjungan menjadi pusat pencatatan layanan:
menghubungkan balita dengan satu kegiatan, dapat mempunyai penimbangan, dan
menjadi dasar laporan kehadiran. Lima kelas hanya ada jika fiturnya dipilih;
stereotip di atas setiap kelas menyebut fitur tersebut. Model ini meneruskan
11 entitas Tugas 1 dengan penyesuaian: Kader dan Bidan menjadi peran pada
kelas Pengguna, Puskesmas menjadi tujuan rujukan dan peran pemantau, dan
KonfirmasiKehadiran ditambahkan sebagai kelas tersendiri yang terpisah dari
Kunjungan.

```plantuml
@startuml
class Posyandu { name: String; address: String }
class Pengguna { name: String; username: String; passwordHash: String; roles: Role[]; active: Boolean }
class Ibu { name: String; phone: String }
class Balita { name: String; birthDate: Date; sex: Sex }
class Kegiatan { title: String; date: Date; startTime: Time; endTime: Time; location: String; status: ActivityStatus }
class Kunjungan { checkedInAt: DateTime; recordedBy: String }
class Penimbangan { weightKg: Decimal; heightCm: Decimal; measuredAt: DateTime }
class "«Penyuluhan»\nMateriPenyuluhan" as MateriPenyuluhan { title: String; summary: String }
class "«Imunisasi»\nImunisasi" as Imunisasi { vaccine: String; dose: String; givenAt: Date }
class "«Vitamin dan PMT»\nPemberianVitaminPMT" as PemberianVitaminPMT { type: String; item: String; givenAt: Date }
class "«Rujukan»\nRujukan" as Rujukan { destination: String; reason: String; status: ReferralStatus; referredAt: Date }
class "«Konfirmasi Kehadiran»\nKonfirmasiKehadiran" as KonfirmasiKehadiran { status: ConfirmationStatus; updatedAt: DateTime }
Posyandu "1" -- "*" Pengguna
Pengguna "0..1" -- "0..1" Ibu : akun Portal Ibu
Posyandu "1" -- "*" Kegiatan
Ibu "1" -- "*" Balita
Balita "*" -- "*" Kegiatan
(Balita, Kegiatan) .. Kunjungan
Kunjungan "1" -- "0..1" Penimbangan
Balita "1" -- "*" Imunisasi
Balita "1" -- "*" PemberianVitaminPMT
Balita "1" -- "*" Rujukan
Balita "*" -- "*" Kegiatan
(Balita, Kegiatan) .. KonfirmasiKehadiran
Kegiatan "*" -- "*" MateriPenyuluhan
@enduml
```

Gambar 1. Model domain Sistem Informasi Posyandu · 12 kelas, 5 terkait fitur.
Diagram kelas UML final dirender dari PlantUML di atas pada versi PDF.

### 3.1 Kelas

Nama kelas, atribut, dan enumerasi ditulis dalam bahasa Inggris karena akan
dipakai langsung sebagai nama di kode. Deskripsi tetap Bahasa Indonesia.

| Kelas | Fitur | Deskripsi |
|---|---|---|
| Posyandu | Inti | Identitas Posyandu yang menjalankan instalasi ini: nama dan alamat. Satu catatan per instalasi. |
| Pengguna | Inti | Orang yang login. Memegang satu atau lebih peran: Kader, Bidan/Admin, dan Ibu bila Portal Ibu aktif. |
| Ibu | Inti | Ibu dari satu atau lebih balita. Nomor HP hanya dicatat bila Data Kontak Ibu dipilih. |
| Balita | Inti | Anak yang terdaftar di Posyandu, dengan tanggal lahir dan jenis kelamin. |
| Kegiatan | Inti | Satu jadwal kegiatan Posyandu, misalnya Posyandu Balita atau penyuluhan. |
| Kunjungan | Inti | Kehadiran resmi satu balita pada satu kegiatan, hasil check-in kader. |
| Penimbangan | Inti | Hasil pengukuran berat dan tinggi badan pada satu kunjungan. |
| MateriPenyuluhan | Penyuluhan | Materi edukasi yang disampaikan pada kegiatan penyuluhan dan dapat dibaca ibu. |
| Imunisasi | Imunisasi | Satu pemberian vaksin kepada balita, dengan jenis, dosis, dan tanggal. |
| PemberianVitaminPMT | Vitamin dan PMT | Satu pemberian vitamin atau makanan tambahan kepada balita. |
| Rujukan | Rujukan ke Puskesmas | Catatan rujukan balita ke Puskesmas dan status tindak lanjutnya. |
| KonfirmasiKehadiran | Konfirmasi Kehadiran | Rencana hadir atau batal dari ibu untuk satu balita pada satu kegiatan. Terpisah dari Kunjungan. |

### 3.2 Enumerasi

| Enumerasi | Nilai |
|---|---|
| Role | KADER, BIDAN_ADMIN, IBU (IBU hanya pada produk dengan Portal Ibu) |
| Sex | LAKI_LAKI, PEREMPUAN |
| ActivityStatus | AKAN_DATANG, SELESAI |
| ReferralStatus | MENUNGGU_TINDAK_LANJUT, DITINDAKLANJUTI |
| ConfirmationStatus | BERENCANA_HADIR, BATAL |
| ReminderChannel | WHATSAPP, SMS (hanya kanal yang dipilih yang diizinkan) |

### 3.3 Aturan bisnis

Satu instalasi melayani satu Posyandu. Posyandu mempunyai banyak Pengguna
(kader, bidan/admin, dan ibu bila Portal Ibu aktif) dan menyelenggarakan
banyak Kegiatan.

Satu balita hanya mempunyai satu Kunjungan untuk satu Kegiatan. Kunjungan
hanya dibuat oleh kader saat check-in pada hari kegiatan.

Satu balita hanya mempunyai satu KonfirmasiKehadiran untuk satu Kegiatan.
Ibu dapat mengubahnya menjadi batal sebelum kegiatan dimulai. Konfirmasi
tidak pernah membuat Kunjungan, Penimbangan, Imunisasi, atau laporan
kehadiran. Jumlah kehadiran resmi pada laporan selalu sama dengan jumlah
Kunjungan hasil check-in kader; rencana hadir tidak dihitung.

Penimbangan terhubung ke tepat satu Kunjungan. Berat dan tinggi badan harus
lebih besar dari nol. Grafik pertumbuhan hanya menampilkan hasil pengukuran
tanpa label diagnosis atau status gizi.

Akun Pengguna yang berperan Ibu terhubung ke tepat satu data Ibu, dan satu
data Ibu mempunyai paling banyak satu akun Portal Ibu. Pengguna Kader dan
Bidan/Admin tidak terhubung ke data Ibu. Data Ibu tetap ada tanpa akun bila
Portal Ibu tidak aktif atau akunnya belum dibuat. Ibu hanya dapat melihat
data balita yang terhubung dengan akunnya. Ibu tidak dapat mengubah data
kesehatan.

## 4. Model variabilitas

Model fitur ini punya 19 fitur di bawah akar Sistem Informasi Posyandu. Enam
fitur bersifat inti dan ada di semua produk. Pilihan utama ada di grup OR
Layanan Tambahan, grup XOR Kanal Pengingat, dan fitur opsional yang tersebar
di pohon. Lima batasan lintas-pohon menolak kombinasi yang tidak masuk akal.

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

Gambar 2. Model fitur Sistem Informasi Posyandu, notasi FODA · 19 fitur,
2 grup, 5 batasan. Diagram FODA final dirender dari pohon di atas pada versi
PDF: lingkaran penuh untuk fitur wajib, lingkaran kosong untuk opsional,
busur untuk grup OR, dan busur penuh untuk grup XOR.

### 4.1 Cara membaca model

Fitur inti ada di setiap produk. Fitur opsional boleh tidak dipilih. Layanan
Tambahan adalah grup OR: produk punya minimal satu dari Imunisasi, Vitamin
dan PMT, dan Penyuluhan, dan boleh punya ketiganya. Kanal Pengingat adalah
grup XOR di bawah Pengingat Jadwal: bila pengingat dipilih, kanal yang aktif
tepat satu, WhatsApp atau SMS, tidak boleh dua-duanya dan tidak boleh kosong.
Konfirmasi Kehadiran adalah anak opsional dari Portal Ibu.

### 4.2 Batasan lintas-pohon

Validator konfigurasi (FR-CFG-01) memeriksa lima aturan ini sebagai formula
logika.

| ID | Aturan | Formula | Alasan |
|---|---|---|---|
| C1 | Dashboard Puskesmas membutuhkan Ekspor Laporan | DashboardPuskesmas → EksporLaporan | Ringkasan di dashboard perlu bisa diunduh untuk laporan Puskesmas. |
| C2 | Pengingat Jadwal membutuhkan Data Kontak Ibu | PengingatJadwal → DataKontakIbu | Pengingat tidak bisa disiapkan kalau nomor HP ibu tidak dicatat. |
| C3 | Rujukan ke Puskesmas membutuhkan Dashboard Puskesmas | Rujukan → DashboardPuskesmas | Status rujukan dipantau dari sisi Puskesmas melalui dashboard. |
| C4 | Portal Ibu membutuhkan Data Kontak Ibu | PortalIbu → DataKontakIbu | Akun ibu perlu kontak yang tercatat untuk identifikasi dan penyampaian informasi jadwal. |
| C5 | Konfirmasi Kehadiran membutuhkan Portal Ibu | KonfirmasiKehadiran → PortalIbu | Ibu mengonfirmasi rencana hadir melalui portalnya sendiri, sehingga konfirmasi terikat pada ibu dan balita yang benar. |

### 4.3 Contoh konfigurasi produk

Tiga produk diturunkan dari lini ini. Posyandu Dasar dan Posyandu Lengkap
di-deploy dan live; Posyandu Menengah adalah contoh ketiga di SRS. Fitur inti
selalu aktif di ketiganya dan tidak ditulis ulang pada tabel. Ketiganya
memenuhi grup OR, grup XOR, dan C1 sampai C5.

| Fitur variabel | Posyandu Dasar (live) | Posyandu Menengah (contoh SRS) | Posyandu Lengkap (live) |
|---|---|---|---|
| Data Kontak Ibu | – | Ya | Ya |
| Grafik Pertumbuhan | Ya | Ya | Ya |
| Imunisasi | – | Ya | Ya |
| Vitamin dan PMT | – | – | Ya |
| Penyuluhan | Ya | Ya | Ya |
| Rujukan ke Puskesmas | – | – | Ya |
| Dashboard Puskesmas | – | – | Ya |
| Ekspor Laporan | – | – | Ya |
| Pengingat Jadwal | – | Ya | Ya |
| Kanal Pengingat | – | SMS | WhatsApp |
| Portal Ibu | – | Ya | Ya |
| Konfirmasi Kehadiran | – | Ya | Ya |

Contoh pengguna: Posyandu Dasar untuk Posyandu kecil yang hanya mencatat
kunjungan, penimbangan, grafik, dan penyuluhan oleh kader. Posyandu Menengah
untuk Posyandu yang sudah mencatat imunisasi dan memberi ibu portal serta
pengingat SMS, tetapi belum mengelola rujukan dan dashboard Puskesmas.
Posyandu Lengkap untuk Posyandu yang layanannya penuh dan terpantau
Puskesmas, dengan pengingat WhatsApp dan ekspor laporan.

Latihan singkat untuk mahasiswa: menambahkan Rujukan ke Posyandu Menengah
melanggar C3, karena Menengah tidak memilih Dashboard Puskesmas. Solusinya,
pilih juga Dashboard Puskesmas dan Ekspor Laporan, atau jangan pilih Rujukan.

## 5. Kebutuhan fungsional

Ada 39 kebutuhan fungsional dalam 12 area. Kebutuhan inti ada di semua
produk; sisanya hanya ada jika fiturnya dipilih. Kolom Fitur menghubungkan
setiap kebutuhan ke model variabilitas di bagian 4.

### 5.1 Autentikasi dan peran

| ID | Kebutuhan | Fitur | Prioritas |
|---|---|---|---|
| FR-AUTH-01 | Pengguna login dengan nama pengguna dan kata sandi. Layar dan endpoint hanya bisa diakses peran yang membutuhkannya. | Inti | Must |
| FR-AUTH-02 | Bidan/Admin dapat membuat, menonaktifkan, dan mengubah akun kader dan bidan/admin. | Inti | Must |
| FR-AUTH-03 | Akun demo per peran disediakan untuk penilaian dan ditulis di README. Akun demo Ibu hanya ada pada produk dengan Portal Ibu. | Inti | Must |

### 5.2 Data ibu dan balita

| ID | Kebutuhan | Fitur | Prioritas |
|---|---|---|---|
| FR-DATA-01 | Kader dapat menambah, mengubah, mencari, dan melihat data ibu dan balita. | Inti | Must |
| FR-DATA-02 | Kader dapat melihat detail balita beserta riwayat penimbangan. | Inti | Must |
| FR-DATA-03 | Kader dapat mencatat nomor HP ibu. Nomor ditampilkan tersamar pada daftar pengingat. | Data Kontak Ibu | Must |
| FR-DATA-04 | Kader dapat membuatkan akun Portal Ibu untuk ibu yang nomor HP-nya tercatat. | Portal Ibu | Must |

### 5.3 Jadwal kegiatan

| ID | Kebutuhan | Fitur | Prioritas |
|---|---|---|---|
| FR-JADWAL-01 | Kader dapat membuat, mengubah, dan melihat jadwal kegiatan bulanan. | Inti | Must |
| FR-JADWAL-02 | Dashboard menampilkan kegiatan berikutnya beserta tanggal, waktu, dan tempat. | Inti | Must |
| FR-JADWAL-03 | Kegiatan yang sudah lewat berstatus Selesai dan kegiatan mendatang berstatus Akan datang. | Inti | Should |

### 5.4 Kunjungan dan penimbangan

| ID | Kebutuhan | Fitur | Prioritas |
|---|---|---|---|
| FR-KUNJ-01 | Kader mencatat check-in resmi balita pada kegiatan terpilih. Satu balita hanya satu kunjungan per kegiatan. | Inti | Must |
| FR-KUNJ-02 | Layar kunjungan menampilkan status sudah atau belum check-in untuk setiap balita. | Inti | Must |
| FR-KUNJ-03 | Jumlah berencana hadir ditampilkan terpisah dari jumlah check-in resmi dan tidak menambah laporan kehadiran. | Konfirmasi Kehadiran | Must |
| FR-TIMBANG-01 | Kader mencatat berat badan (kg) dan tinggi badan (cm) pada kunjungan. Nilai harus lebih besar dari nol. | Inti | Must |
| FR-TIMBANG-02 | Layar kunjungan menampilkan status sudah atau belum ditimbang. | Inti | Should |
| FR-GRAFIK-01 | Sistem menampilkan grafik berat dan tinggi badan balita dari waktu ke waktu, tanpa label diagnosis atau status gizi. | Grafik Pertumbuhan | Should |

### 5.5 Layanan tambahan

| ID | Kebutuhan | Fitur | Prioritas |
|---|---|---|---|
| FR-IMUN-01 | Kader mencatat pemberian imunisasi: balita, jenis vaksin, dosis, dan tanggal. | Imunisasi | Must |
| FR-IMUN-02 | Riwayat imunisasi tampil pada detail balita dan Portal Ibu. | Imunisasi | Should |
| FR-VIT-01 | Kader mencatat pemberian vitamin atau PMT: balita, jenis, nama pemberian, dan tanggal. | Vitamin dan PMT | Must |
| FR-VIT-02 | Riwayat pemberian vitamin dan PMT dapat dilihat per kegiatan. | Vitamin dan PMT | Should |
| FR-SULUH-01 | Kader mengelola materi dan jadwal penyuluhan. | Penyuluhan | Must |
| FR-SULUH-02 | Materi penyuluhan dapat dibaca ibu melalui Portal Ibu bila fitur itu aktif. | Penyuluhan | Should |
| FR-RUJUK-01 | Kader mencatat rujukan balita ke Puskesmas beserta alasannya. | Rujukan ke Puskesmas | Must |
| FR-RUJUK-02 | Status rujukan dapat diubah dari Menunggu tindak lanjut menjadi Ditindaklanjuti. | Rujukan ke Puskesmas | Must |

### 5.6 Laporan

| ID | Kebutuhan | Fitur | Prioritas |
|---|---|---|---|
| FR-LAP-01 | Kader melihat laporan dasar per kegiatan: jumlah check-in resmi dan jumlah ditimbang. Rencana hadir tidak dihitung. | Inti | Must |
| FR-LAP-02 | Bidan/Admin melihat dashboard ringkasan kunjungan, imunisasi, dan rujukan per kegiatan. | Dashboard Puskesmas | Must |
| FR-LAP-03 | Pengguna dapat mengunduh rekap laporan sebagai CSV dan mencetak atau menyimpannya sebagai PDF. | Ekspor Laporan | Must |

### 5.7 Pengingat jadwal

| ID | Kebutuhan | Fitur | Prioritas |
|---|---|---|---|
| FR-INGAT-01 | Kader melihat daftar ibu yang perlu diingatkan sebelum kegiatan berikutnya, beserta status rencana hadirnya. | Pengingat Jadwal | Must |
| FR-INGAT-02 | Sistem menyiapkan pesan pengingat siap kirim berisi nama kegiatan, tanggal, waktu, dan tempat. | Pengingat Jadwal | Must |
| FR-INGAT-03 | Tautan pengingat membuka draf WhatsApp atau SMS sesuai kanal yang dipilih. Kader meninjau dan mengirim sendiri; tidak ada pengiriman otomatis. | WhatsApp / SMS | Must |

### 5.8 Portal Ibu dan konfirmasi kehadiran

| ID | Kebutuhan | Fitur | Prioritas |
|---|---|---|---|
| FR-PORTAL-01 | Ibu melihat jadwal kegiatan berikutnya dan kartu anaknya sendiri. | Portal Ibu | Must |
| FR-PORTAL-02 | Ibu melihat grafik pertumbuhan, riwayat imunisasi, dan materi penyuluhan anaknya sendiri, sesuai fitur yang aktif. | Portal Ibu | Must |
| FR-PORTAL-03 | Portal Ibu bersifat lihat saja. Ibu tidak dapat mengubah data kesehatan dan tidak dapat melihat data anak lain. | Portal Ibu | Must |
| FR-KONF-01 | Ibu menyatakan berencana hadir untuk kegiatan berikutnya dengan tombol "Saya berencana hadir". | Konfirmasi Kehadiran | Must |
| FR-KONF-02 | Ibu dapat membatalkan rencana hadir sebelum kegiatan dimulai. Status berubah menjadi Rencana hadir tercatat atau Batal. | Konfirmasi Kehadiran | Must |
| FR-KONF-03 | Konfirmasi tidak membuat Kunjungan dan tidak masuk laporan kehadiran. Kehadiran resmi hanya dari check-in kader. | Konfirmasi Kehadiran | Must |

### 5.9 Konfigurasi

| ID | Kebutuhan | Fitur | Prioritas |
|---|---|---|---|
| FR-CFG-01 | Sistem membaca file konfigurasi produk saat dinyalakan dan memeriksanya terhadap model fitur. Jika ada batasan yang dilanggar, sistem tidak berjalan dan menyebutkan batasan tersebut. | Inti | Must |
| FR-CFG-02 | Layar, menu, dan endpoint API milik fitur yang tidak dipilih disembunyikan. Endpoint-nya menjawab 404. | Inti | Must |
| FR-CFG-03 | Nama konfigurasi produk tampil pada header dan layar login, misalnya Posyandu Dasar atau Posyandu Lengkap. | Inti | Should |

### 5.10 Kriteria penerimaan untuk kebutuhan utama

Skenario berikut menjadi titik awal pengujian otomatis. Gherkin mendukung
kata kunci Bahasa Indonesia lewat baris `# language: id`.

```gherkin
# language: id
Fitur: Rencana hadir bukan kehadiran resmi (FR-KONF-03)
  Skenario: Ibu berencana hadir tetapi tidak datang
    Dengan ibu Dina menyatakan berencana hadir untuk kegiatan 19 Desember 2026
    Dan kader tidak mencatat check-in untuk balita Nara pada kegiatan itu
    Ketika kader membuka laporan kegiatan 19 Desember 2026
    Maka Nara tidak dihitung dalam jumlah kehadiran resmi
    Dan jumlah berencana hadir ditampilkan terpisah dari jumlah check-in
```

```gherkin
# language: id
Fitur: Check-in resmi oleh kader (FR-KUNJ-01)
  Skenario: Ibu datang tanpa konfirmasi
    Dengan balita Bima belum mempunyai rencana hadir
    Ketika kader mencatat check-in Bima pada hari kegiatan
    Maka kunjungan Bima tercatat sebagai kehadiran resmi
```

```gherkin
# language: id
Fitur: Portal Ibu hanya data anak sendiri (FR-PORTAL-03)
  Skenario: Ibu membuka data anak lain
    Dengan ibu Dina login ke Portal Ibu
    Ketika Dina meminta data balita milik ibu lain
    Maka sistem menolak dengan status 403
```

```gherkin
# language: id
Fitur: Konfigurasi tidak valid (FR-CFG-01)
  Skenario: Konfirmasi kehadiran tanpa Portal Ibu
    Dengan konfigurasi yang memilih Konfirmasi Kehadiran tetapi tidak memilih Portal Ibu
    Ketika sistem dinyalakan
    Maka sistem berhenti dengan pesan "Konfirmasi Kehadiran membutuhkan Portal Ibu"
```

```gherkin
# language: id
Fitur: Pengingat manual oleh kader (FR-INGAT-03)
  Skenario: Kader membuka tautan pengingat WhatsApp
    Dengan produk Posyandu Lengkap yang memilih kanal WhatsApp
    Ketika kader menekan tombol Buka WhatsApp untuk ibu Dina
    Maka draf pesan pengingat terbuka di WhatsApp
    Dan sistem tidak mengirim pesan apa pun secara otomatis
```

## 6. Kebutuhan non-fungsional

Kebutuhan non-fungsional berlaku untuk semua produk dalam lini. Setiap
kebutuhan punya target terukur agar bisa diuji.

| ID | Kategori | Kebutuhan | Cara verifikasi |
|---|---|---|---|
| NFR-01 | Kinerja | Membuka dashboard dan menyimpan kunjungan masing-masing butuh kurang dari 2 detik pada koneksi 4G biasa, dengan 200 balita terdaftar. | Uji manual dengan data contoh dan pembatasan jaringan |
| NFR-02 | Kegunaan | Kader baru dapat mencatat check-in dan penimbangan satu balita dalam kurang dari 60 detik setelah pengenalan 10 menit. | Uji kegunaan dengan 3 mahasiswa |
| NFR-03 | Kegunaan | Semua layar kader berfungsi di ponsel selebar 360 px dan laptop 1280 px tanpa gulir ke samping. Portal Ibu dirancang untuk ponsel. | Cek responsif |
| NFR-04 | Keamanan | Kata sandi disimpan dalam bentuk hash bcrypt atau argon2. Semua akses lewat HTTPS. | Tinjauan kode |
| NFR-05 | Keamanan | Ibu hanya dapat membaca data anaknya sendiri. Permintaan data anak lain dijawab 403. | Uji API |
| NFR-06 | Integritas data | Satu balita tidak dapat mempunyai dua kunjungan atau dua konfirmasi pada kegiatan yang sama. Jumlah laporan selalu dihitung dari kunjungan hasil check-in. | Uji unit dan API |
| NFR-07 | Privasi | Nomor HP ibu ditampilkan tersamar pada daftar pengingat dan tidak tampil pada Portal Ibu milik ibu lain. | Cek layar dan uji API |
| NFR-08 | Kemudahan pemeliharaan | Kode fitur opsional berada di modulnya sendiri dan hanya diaktifkan lewat konfigurasi produk, bukan dengan if yang tersebar di mana-mana. | Tinjauan kode |
| NFR-09 | Kemudahan pengujian | Setiap kebutuhan Must punya minimal satu uji otomatis, termasuk validator konfigurasi dan aturan rencana hadir. | Laporan pengujian |
| NFR-10 | Deployment | Posyandu Dasar dan Posyandu Lengkap berjalan live di cloud dari satu basis kode yang sama, masing-masing dengan file konfigurasinya sendiri. Untuk pengembangan, produk juga berjalan lokal dengan satu perintah. | Uji deploy kedua konfigurasi |

## 7. Antarmuka eksternal

Sistem Informasi Posyandu punya 14 jenis layar dan REST API berformat JSON di
bawah /api. Setiap layar dan endpoint dimiliki sebuah fitur, jadi jika fitur
tidak dipilih, layar dan endpoint-nya ikut hilang dari produk. Desain layar
mengikuti prototipe Figma Kelompok 7.

### 7.1 Layar

| Layar | Pengguna | Fitur | Isi utama |
|---|---|---|---|
| Login | Semua pengguna | Inti | Nama konfigurasi produk, nama pengguna, kata sandi, akun demo per peran |
| Dashboard Kader | Kader | Inti | Kegiatan berikutnya, ringkasan angka, kunjungan terakhir, kartu berencana hadir bila Konfirmasi Kehadiran aktif |
| Data Ibu & Balita | Kader | Inti | Pencarian, tambah data, tabel balita, ibu, tanggal lahir, kontak ibu bila aktif |
| Detail Balita | Kader | Inti | Profil singkat, grafik pertumbuhan, riwayat penimbangan dan imunisasi sesuai fitur |
| Jadwal Kegiatan | Kader | Inti | Daftar kegiatan bulanan, tambah jadwal, status kegiatan |
| Kunjungan & Penimbangan | Kader | Inti | Daftar balita pada kegiatan terpilih, check-in kader, berat dan tinggi badan |
| Imunisasi | Kader | Imunisasi | Daftar pemberian vaksin, jenis, dosis, tanggal |
| Vitamin / PMT | Kader | Vitamin dan PMT | Riwayat pemberian vitamin dan makanan tambahan |
| Penyuluhan | Kader | Penyuluhan | Materi edukasi dan jadwal penyuluhan |
| Rujukan | Kader, Bidan/Admin | Rujukan ke Puskesmas | Daftar rujukan ke Puskesmas dan status tindak lanjut |
| Pengingat | Kader | Pengingat Jadwal | Pratinjau pesan, daftar ibu, tombol tautan WhatsApp atau SMS |
| Portal Ibu | Ibu | Portal Ibu | Jadwal berikutnya, kartu anak, grafik, riwayat imunisasi, materi penyuluhan, tombol Saya berencana hadir dan Batal |
| Dashboard Puskesmas | Bidan/Admin | Dashboard Puskesmas | Ringkasan kunjungan, imunisasi, dan rujukan per kegiatan |
| Laporan & Ekspor | Kader, Bidan/Admin | Inti, Ekspor Laporan | Rekap per kegiatan, unduh CSV, cetak/PDF bila Ekspor Laporan aktif |

Navigasi kader memakai sidebar dengan dropdown Data, Pelayanan, Komunikasi,
dan Laporan. Menu fitur yang tidak aktif hilang, bukan dibuat abu-abu. Menu
Portal Ibu pada sidebar kader berlabel Pratinjau Portal Ibu.

### 7.2 REST API

Semua endpoint kecuali /api/auth/login membutuhkan sesi pengguna yang sudah
login. Request dan response memakai JSON. Berat badan ditulis sebagai angka
kilogram dengan satu desimal.

| Metode dan path | Kegunaan | Peran | Fitur |
|---|---|---|---|
| POST /api/auth/login | Login dan memulai sesi | Publik | Inti |
| GET /api/config | Nama produk dan fitur yang dipilih, agar frontend tahu apa yang ditampilkan | Semua pengguna | Inti |
| GET, POST /api/mothers | Melihat atau membuat data ibu | Kader | Inti |
| GET, POST /api/children | Melihat atau membuat data balita | Kader | Inti |
| GET /api/children/{id} | Detail balita beserta riwayat penimbangan | Kader | Inti |
| GET, POST /api/activities | Melihat atau membuat jadwal kegiatan | Kader | Inti |
| GET /api/activities/{id}/visits | Daftar kunjungan dan status check-in pada satu kegiatan | Kader | Inti |
| POST /api/activities/{id}/check-ins | Kader mencatat check-in resmi balita | Kader | Inti |
| POST /api/visits/{id}/measurement | Mencatat berat dan tinggi badan pada kunjungan | Kader | Inti |
| GET /api/children/{id}/growth | Data grafik berat dan tinggi badan | Kader, Ibu pemilik | Grafik Pertumbuhan |
| GET, POST /api/immunizations | Melihat atau mencatat pemberian imunisasi | Kader | Imunisasi |
| GET, POST /api/supplements | Melihat atau mencatat vitamin dan PMT | Kader | Vitamin dan PMT |
| GET, POST /api/counseling-materials | Mengelola materi penyuluhan | Kader; baca: Ibu | Penyuluhan |
| GET, POST /api/referrals | Melihat atau mencatat rujukan | Kader, Bidan/Admin | Rujukan ke Puskesmas |
| PATCH /api/referrals/{id} | Mengubah status tindak lanjut rujukan | Bidan/Admin | Rujukan ke Puskesmas |
| GET /api/reminders?activityId= | Daftar ibu yang perlu diingatkan dan tautan pesannya | Kader | Pengingat Jadwal |
| GET /api/portal/me | Jadwal berikutnya dan data anak milik ibu yang login | Ibu | Portal Ibu |
| PUT /api/portal/activities/{id}/confirmation | Ibu menyatakan berencana hadir atau batal | Ibu | Konfirmasi Kehadiran |
| GET /api/reports/activities | Rekap kunjungan dan penimbangan per kegiatan | Kader, Bidan/Admin | Inti |
| GET /api/dashboard/puskesmas | Ringkasan kunjungan, imunisasi, dan rujukan | Bidan/Admin | Dashboard Puskesmas |
| GET /api/reports/activities.csv | Ekspor rekap laporan ke CSV | Kader, Bidan/Admin | Ekspor Laporan |
| GET, POST /api/users | Mengelola akun pengguna | Bidan/Admin | Inti |

Contoh: ibu menyatakan berencana hadir.

```http
PUT /api/portal/activities/12/confirmation
{"childId": 7, "status": "BERENCANA_HADIR"}
```

```json
201 Created
{"id": 31, "activityId": 12, "childId": 7, "status": "BERENCANA_HADIR"}
```

Semua error memakai satu bentuk:
`{"error": "CONFIRMATION_NOT_VISIT", "message": "Rencana hadir bukan kunjungan resmi"}`
dengan status 400, 401, 403, 404, atau 409.

## 8. Matriks keterlacakan

Setiap fitur di model variabilitas terlacak ke kebutuhan, kelas domain, dan
endpoint API yang mewujudkannya. Gunakan tabel ini untuk menentukan lingkup
pekerjaan saat sebuah fitur ditambahkan atau dihilangkan dari produk, dan
untuk memastikan pengujian sebuah konfigurasi mencakup semua kebutuhannya.

| Fitur | Jenis | Kebutuhan | Kelas domain | Endpoint |
|---|---|---|---|---|
| Autentikasi dan Peran | Inti | FR-AUTH-01 sampai 03 | Pengguna, Posyandu | /api/auth, /api/config, /api/users |
| Data Ibu dan Balita | Inti | FR-DATA-01, 02 | Ibu, Balita | /api/mothers, /api/children |
| Data Kontak Ibu | Opsional | FR-DATA-03 | Ibu.phone | (bagian dari /api/mothers) |
| Jadwal Kegiatan | Inti | FR-JADWAL-01 sampai 03 | Kegiatan | /api/activities |
| Pencatatan Kunjungan | Inti | FR-KUNJ-01, 02 | Kunjungan | /api/activities/{id}/visits, /api/activities/{id}/check-ins |
| Penimbangan dan Pengukuran | Inti | FR-TIMBANG-01, 02 | Penimbangan | /api/visits/{id}/measurement |
| Laporan Dasar | Inti | FR-LAP-01 | (memakai Kunjungan, Penimbangan) | /api/reports/activities |
| Grafik Pertumbuhan | Opsional | FR-GRAFIK-01 | (memakai Penimbangan) | /api/children/{id}/growth |
| Imunisasi | OR | FR-IMUN-01, 02 | Imunisasi | /api/immunizations |
| Vitamin dan PMT | OR | FR-VIT-01, 02 | PemberianVitaminPMT | /api/supplements |
| Penyuluhan | OR | FR-SULUH-01, 02 | MateriPenyuluhan | /api/counseling-materials |
| Rujukan ke Puskesmas | Opsional | FR-RUJUK-01, 02 | Rujukan | /api/referrals |
| Dashboard Puskesmas | Opsional | FR-LAP-02 | (memakai Kunjungan, Imunisasi, Rujukan) | /api/dashboard/puskesmas |
| Ekspor Laporan | Opsional | FR-LAP-03 | (memakai Kunjungan) | /api/reports/activities.csv |
| Pengingat Jadwal | Opsional | FR-INGAT-01, 02 | (memakai Ibu, Kegiatan) | /api/reminders |
| WhatsApp / SMS | XOR | FR-INGAT-03 | Ibu.phone | (tautan wa.me atau sms: dari /api/reminders) |
| Portal Ibu | Opsional | FR-DATA-04, FR-PORTAL-01 sampai 03 | Pengguna peran IBU, Balita | /api/portal/me |
| Konfirmasi Kehadiran | Opsional | FR-KUNJ-03, FR-KONF-01 sampai 03 | KonfirmasiKehadiran | /api/portal/activities/{id}/confirmation |
| Konfigurasi produk | Inti | FR-CFG-01 sampai 03 | (file konfigurasi) | /api/config |

## 9. Lampiran: teknologi dan rencana pengembangan

Teknologi yang dipakai Kelompok 7 adalah Next.js untuk frontend, Go untuk
backend, PostgreSQL untuk basis data, dan Docker untuk menjalankan serta
men-deploy aplikasi.

### 9.1 Teknologi yang dipakai

| Lapisan | Pilihan | Alasan |
|---|---|---|
| Frontend | Next.js | Tampilan kader, bidan/admin, dan Portal Ibu mengikuti prototipe Figma; menu fitur yang tidak aktif tidak ditampilkan |
| Backend | Go | REST API JSON di bawah /api, autentikasi dan peran, validator konfigurasi produk, dan aturan bisnis |
| Basis data | PostgreSQL | Skema mengikuti 12 kelas model domain pada bagian 3 |
| Pengujian | Uji Go untuk backend dan validator konfigurasi, Playwright untuk uji end-to-end | Menjalankan skenario bergaya Gherkin pada bagian 5.10 |
| Deployment | Docker Compose: container frontend Next.js, backend Go, dan PostgreSQL | Satu basis kode di-deploy dua kali dengan berkas konfigurasi berbeda untuk Posyandu Dasar dan Posyandu Lengkap; cara yang sama dipakai untuk menjalankan lokal |
| Pemodelan fitur | Diagram FODA pada dokumen ini dan validator konfigurasi di kode | Memeriksa model fitur dan konfigurasi (FR-CFG-01) |

### 9.2 Cara variabilitas diwujudkan

Setiap fitur opsional adalah modul tersendiri di backend/features dan
frontend/features, misalnya portal-ibu, yang mendaftarkan route API dan
layarnya hanya jika dipilih (NFR-08). Satu berkas konfigurasi per produk di
folder config memilih fitur-fiturnya. Saat backend Go dinyalakan, validator
memeriksanya terhadap batasan di bagian 4.2 (FR-CFG-01). Frontend Next.js
membaca GET /api/config dan hanya menampilkan layar milik fitur yang dipilih
(FR-CFG-02).

Contoh konfigurasi untuk produk Posyandu Dasar, berkas
`config/p1-dasar.json`:

```json
{
  "namaProduk": "Posyandu Dasar",
  "fitur": {
    "dataKontakIbu": false,
    "grafikPertumbuhan": true,
    "imunisasi": false,
    "vitaminDanPmt": false,
    "penyuluhan": true,
    "rujukanKePuskesmas": false,
    "dashboardPuskesmas": false,
    "eksporLaporan": false,
    "pengingatJadwal": false,
    "kanalPengingat": null,
    "portalIbu": false,
    "konfirmasiKehadiran": false
  }
}
```

Contoh konfigurasi untuk produk Posyandu Lengkap, berkas
`config/p3-lengkap.json`:

```json
{
  "namaProduk": "Posyandu Lengkap",
  "fitur": {
    "dataKontakIbu": true,
    "grafikPertumbuhan": true,
    "imunisasi": true,
    "vitaminDanPmt": true,
    "penyuluhan": true,
    "rujukanKePuskesmas": true,
    "dashboardPuskesmas": true,
    "eksporLaporan": true,
    "pengingatJadwal": true,
    "kanalPengingat": "whatsapp",
    "portalIbu": true,
    "konfirmasiKehadiran": true
  }
}
```

### 9.3 Rencana pengembangan

1. Fondasi: repositori GitHub, SRS ini, skema PostgreSQL kelas inti, pemuat
   dan validator konfigurasi di backend Go, serta Docker Compose untuk
   frontend Next.js, backend Go, dan PostgreSQL.
2. Fitur inti: autentikasi dan peran, data ibu dan balita, jadwal, kunjungan,
   penimbangan, laporan dasar, grafik pertumbuhan, dan penyuluhan. Rilis
   Posyandu Dasar dan deploy live.
3. Fitur variabel: data kontak ibu, imunisasi, vitamin dan PMT, rujukan,
   dashboard Puskesmas, ekspor laporan, pengingat WhatsApp, Portal Ibu, dan
   konfirmasi kehadiran. Rilis Posyandu Lengkap dan deploy live.
4. Pengujian lini produk: jalankan pengujian pada konfigurasi Dasar,
   Menengah, dan Lengkap; lengkapi dokumentasi arsitektur, perencanaan, API,
   dan penggunaan AI; demo akhir sebelum 8 Januari 2027 pukul 23.59 WIB.

Fitur yang belum selesai pada saat pengumpulan ditandai jelas pada SRS ini
dan README repositori sebagai belum dikerjakan, beserta kebutuhan FR yang
terpengaruh.
