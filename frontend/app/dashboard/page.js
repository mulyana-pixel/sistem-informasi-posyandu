// Halaman Dashboard Kader. Konfigurasi produk diambil dari GET /api/config
// dan ringkasan jumlah dari GET /health (keduanya sudah ada di docs/api.md).
// Data kegiatan dan kunjungan menunggu endpoint backend berikutnya.
import DashboardKader from '../../core/dashboard/DashboardKader';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Dashboard Kader — Sistem Informasi Posyandu' };

function alamatBackend() {
  return (process.env.API_URL || 'http://localhost:8080').replace(/\/$/, '');
}

async function ambilKonfigurasi() {
  const res = await fetch(`${alamatBackend()}/api/config`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`backend menjawab ${res.status}`);
  return res.json();
}

async function ambilKesehatan() {
  try {
    const res = await fetch(`${alamatBackend()}/health`, { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export default async function HalamanDashboard() {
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

  const kesehatan = await ambilKesehatan();
  const ringkasan = {
    jumlahBalita: typeof kesehatan?.jumlahBalita === 'number' ? kesehatan.jumlahBalita : null,
    jumlahKegiatan: typeof kesehatan?.jumlahKegiatan === 'number' ? kesehatan.jumlahKegiatan : null,
  };

  return (
    <DashboardKader
      namaProduk={konf.namaProduk}
      fitur={konf.fitur}
      ringkasan={ringkasan}
    />
  );
}
