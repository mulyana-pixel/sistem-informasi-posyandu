# Penggunaan AI

Dokumen ini mencatat penggunaan AI dalam pengerjaan Tugas 2 RPLSD
Kelompok 7, sesuai ketentuan mata kuliah.

## Alat yang dipakai

Setiap anggota memakai asisten AI (Muse) dari akunnya masing-masing
sebagai alat bantu pengerjaan, dengan keputusan akhir tetap di anggota
kelompok: pilihan domain dan model fitur, teknologi, pembagian tugas,
dan persetujuan setiap hasil sebelum masuk repo.

## Bagian yang dibantu AI

- Penyusunan dan perapihan SRS: model domain, model variabilitas,
  kebutuhan fungsional dan non-fungsional, matriks keterlacakan.
- Implementasi backend Go dan frontend Next.js mengikuti SRS, termasuk
  validator konfigurasi, penjaga login/peran/fitur, dan halaman tiap fitur.
- Penulisan uji otomatis Go dan pengujian manual pada produk live.
- Deploy dua konfigurasi produk dan perapihan dokumentasi repo.

## Cara hasil diperiksa

- Setiap tahap dijelaskan dulu ke anggota yang bertanggung jawab dan baru
  dikerjakan sesudah ia menyatakan paham.
- Kode diuji sebelum masuk repo: `go test ./...` untuk backend, build
  frontend, dan uji tambah data pada konfigurasi Dasar dan Lengkap.
- Hasil live diverifikasi langsung di tautan produk, bukan hanya dari
  kode: login tiap peran, menu sesuai fitur konfigurasi, dan tambah data
  pada semua fitur yang aktif.
- Koreksi anggota diterapkan ke semua bagian yang terkait dan dicek ulang
  sebelum dinyatakan selesai.

## Refleksi

AI mempercepat penulisan kode dan dokumen, tetapi keputusan rancangan
tetap harus dipahami kelompok: model fitur, batasan lintas-pohon, dan
perbedaan tiap konfigurasi produk adalah bagian yang dinilai dan harus
bisa dijelaskan anggota tanpa AI.
