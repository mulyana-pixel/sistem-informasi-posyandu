// Halaman login (FR-AUTH-01, FR-CFG-03). Nama produk diambil dari
// GET /api/config di sisi server memakai API_URL, lalu form login
// dijalankan di browser.
import LoginForm from '../../core/login/LoginForm';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Masuk — Sistem Informasi Posyandu' };

async function ambilKonfigurasi() {
  const api = (process.env.API_URL || 'http://localhost:8080').replace(/\/$/, '');
  const res = await fetch(`${api}/api/config`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`backend menjawab ${res.status}`);
  return res.json();
}

export default async function HalamanLogin() {
  let konf = null;
  try {
    konf = await ambilKonfigurasi();
  } catch {
    return (
      <main className="login-page">
        <section className="login-card">
          <h1>Sistem Informasi Posyandu</h1>
          <p className="sub">
            Backend Go belum bisa dihubungi. Jalankan dengan Docker Compose, lalu muat ulang halaman ini.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="login-page">
      <LoginForm namaProduk={konf.namaProduk} fitur={konf.fitur} />
    </main>
  );
}
