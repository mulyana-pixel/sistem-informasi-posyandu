'use client';

// Halaman static GitHub Pages: konfigurasi produk diambil browser
// dari GET /api/config backend (lihat core/shared/konfigurasi.js).
import DashboardKader from '../../core/dashboard/DashboardKader';
import { useKonfigurasi, LayarBackendMati } from '../../core/shared/konfigurasi';

export default function Halaman() {
  const { konf, ringkasan, galat } = useKonfigurasi(true);
  if (galat) return <LayarBackendMati />;
  if (!konf) return null;
  return <DashboardKader namaProduk={konf.namaProduk} fitur={konf.fitur} ringkasan={ringkasan} />;
}
