// Halaman Jadwal Kegiatan (FR-JADWAL-01, FR-JADWAL-03). Nama produk dan
// fitur aktif diambil dari GET /api/config di sisi server, sama seperti
// halaman kunjungan dan laporan.
import JadwalKegiatan from '../../core/jadwal/JadwalKegiatan';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Jadwal Kegiatan — Sistem Informasi Posyandu' };

async function ambilKonfigurasi() {
  const api = (process.env.API_URL || 'http://localhost:8080').replace(/\/$/, '');
  const res = await fetch(`${api}/api/config`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`backend menjawab ${res.status}`);
  return res.json();
}

export default async function HalamanJadwal() {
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

  return <JadwalKegiatan namaProduk={konf.namaProduk} fitur={konf.fitur} />;
}
