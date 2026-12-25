import DashboardPuskesmas from '../../core/puskesmas/DashboardPuskesmas';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Dashboard Puskesmas — Sistem Informasi Posyandu' };
async function ambilKonfigurasi() {
  const api = (process.env.API_URL || 'http://localhost:8080').replace(/\/$/, '');
  const res = await fetch(`${api}/api/config`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`backend menjawab ${res.status}`);
  return res.json();
}
export default async function Halaman() {
  let konf = null;
  try { konf = await ambilKonfigurasi(); } catch {
    return (<main className="login-page"><section className="login-card"><h1>Sistem Informasi Posyandu</h1><p className="sub">Backend belum bisa dihubungi.</p></section></main>);
  }
  return <DashboardPuskesmas namaProduk={konf.namaProduk} fitur={konf.fitur} />;
}
