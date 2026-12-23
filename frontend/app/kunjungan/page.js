// Halaman Kunjungan dan Penimbangan (FR-KUNJ-01, FR-KUNJ-02,
// FR-TIMBANG-01, FR-TIMBANG-02). Nama produk dan fitur aktif diambil
// dari GET /api/config di sisi server, sama seperti halaman dashboard.
import KunjunganPenimbangan from '../../core/kunjungan/KunjunganPenimbangan';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Kunjungan & Penimbangan — Sistem Informasi Posyandu' };

async function ambilKonfigurasi() {
  const api = (process.env.API_URL || 'http://localhost:8080').replace(/\/$/, '');
  const res = await fetch(`${api}/api/config`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`backend menjawab ${res.status}`);
  return res.json();
}

export default async function HalamanKunjungan() {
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

  return <KunjunganPenimbangan namaProduk={konf.namaProduk} fitur={konf.fitur} />;
}
