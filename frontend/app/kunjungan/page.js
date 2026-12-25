'use client';

// Halaman static GitHub Pages: konfigurasi produk diambil browser
// dari GET /api/config backend (lihat core/shared/konfigurasi.js).
import KunjunganPenimbangan from '../../core/kunjungan/KunjunganPenimbangan';
import { useKonfigurasi, LayarBackendMati } from '../../core/shared/konfigurasi';

export default function Halaman() {
  const { konf, galat } = useKonfigurasi();
  if (galat) return <LayarBackendMati />;
  if (!konf) return null;
  return <KunjunganPenimbangan namaProduk={konf.namaProduk} fitur={konf.fitur} />;
}
