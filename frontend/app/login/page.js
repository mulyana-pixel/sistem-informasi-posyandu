'use client';

// Halaman static GitHub Pages: konfigurasi produk diambil browser
// dari GET /api/config backend (lihat core/shared/konfigurasi.js).
import LoginForm from '../../core/login/LoginForm';
import { useKonfigurasi, LayarBackendMati } from '../../core/shared/konfigurasi';

export default function Halaman() {
  const { konf, galat } = useKonfigurasi();
  if (galat) return <LayarBackendMati />;
  if (!konf) return null;
  return (
    <main className="login-page">
      <LoginForm namaProduk={konf.namaProduk} fitur={konf.fitur} />
    </main>
  );
}
