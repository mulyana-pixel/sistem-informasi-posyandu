// Halaman Laporan Dasar (FR-LAP-01, FR-LAP-03). Nama produk dan fitur
// aktif diambil dari GET /api/config di sisi server, sama seperti
// halaman dashboard dan kunjungan.
import LaporanKegiatan from '../../core/laporan/LaporanKegiatan';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Laporan — Sistem Informasi Posyandu' };

async function ambilKonfigurasi() {
  const api = (process.env.API_URL || 'http://localhost:8080').replace(/\/$/, '');
  const res = await fetch(`${api}/api/config`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`backend menjawab ${res.status}`);
  return res.json();
}

export default async function HalamanLaporan() {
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

  return <LaporanKegiatan namaProduk={konf.namaProduk} fitur={konf.fitur} />;
}
