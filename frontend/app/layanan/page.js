// Halaman Layanan Tambahan: imunisasi, vitamin/PMT, dan penyuluhan
// (FR-IMUN-01, FR-IMUN-02, FR-VIT-01, FR-VIT-02, FR-SULUH-01,
// FR-SULUH-02). Nama produk dan fitur aktif diambil dari GET /api/config
// di sisi server, sama seperti halaman dashboard, kunjungan, dan laporan.
import LayananTambahan from '../../core/layanan/LayananTambahan';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Imunisasi, Vitamin/PMT & Penyuluhan — Sistem Informasi Posyandu' };

async function ambilKonfigurasi() {
  const api = (process.env.API_URL || 'http://localhost:8080').replace(/\/$/, '');
  const res = await fetch(`${api}/api/config`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`backend menjawab ${res.status}`);
  return res.json();
}

export default async function HalamanLayanan() {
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

  return <LayananTambahan namaProduk={konf.namaProduk} fitur={konf.fitur} />;
}
