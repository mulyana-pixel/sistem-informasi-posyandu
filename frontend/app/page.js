// Halaman awal: membaca GET /api/config dari backend Go (FR-CFG-02).
// Menu dan kartu fitur yang tidak aktif pada konfigurasi produk
// tidak ditampilkan.
export const dynamic = 'force-dynamic';

const LABEL = {
  autentikasiDanPeran: 'Autentikasi dan Peran',
  dataIbuDanBalita: 'Data Ibu dan Balita',
  jadwalKegiatan: 'Jadwal Kegiatan',
  pencatatanKunjungan: 'Pencatatan Kunjungan',
  penimbanganDanPengukuran: 'Penimbangan dan Pengukuran',
  laporanDasar: 'Laporan Dasar',
  dataKontakIbu: 'Data Kontak Ibu',
  grafikPertumbuhan: 'Grafik Pertumbuhan',
  imunisasi: 'Imunisasi',
  vitaminDanPmt: 'Vitamin dan PMT',
  penyuluhan: 'Penyuluhan',
  rujukanKePuskesmas: 'Rujukan ke Puskesmas',
  dashboardPuskesmas: 'Dashboard Puskesmas',
  eksporLaporan: 'Ekspor Laporan',
  pengingatJadwal: 'Pengingat Jadwal',
  portalIbu: 'Portal Ibu',
  konfirmasiKehadiran: 'Konfirmasi Kehadiran',
};

async function ambilKonfigurasi() {
  const api = process.env.API_URL || 'http://localhost:8080';
  const res = await fetch(`${api}/api/config`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`backend menjawab ${res.status}`);
  return res.json();
}

export default async function Halaman() {
  let konf = null;
  try {
    konf = await ambilKonfigurasi();
  } catch {
    return (
      <main>
        <h1>Sistem Informasi Posyandu</h1>
        <p className="sub">Backend Go belum bisa dihubungi. Jalankan dengan Docker Compose, lalu muat ulang halaman ini.</p>
      </main>
    );
  }

  const aktif = [
    ...konf.fiturInti.map((k) => [k, 'Inti']),
    ...Object.entries(konf.fitur)
      .filter(([k, v]) => k !== 'kanalPengingat' && v === true)
      .map(([k]) => [k, 'Opsional']),
  ];
  const kanal = konf.fitur.kanalPengingat;

  return (
    <main>
      <h1>{konf.namaProduk}</h1>
      <p className="sub">
        {aktif.length + (kanal ? 1 : 0)} fitur aktif
        {kanal ? `, pengingat lewat ${kanal === 'whatsapp' ? 'WhatsApp' : 'SMS'}` : ''}.
        Fitur yang tidak aktif tidak ditampilkan.
      </p>
      <p className="masuk-tautan">
        <a href="/login">Masuk ke aplikasi</a>
      </p>
      <nav>
        <span>Dashboard Kader</span>
        <span>Data Ibu &amp; Balita</span>
        <span>Jadwal Kegiatan</span>
        <span>Kunjungan &amp; Penimbangan</span>
        {konf.fitur.imunisasi && <span>Imunisasi</span>}
        {konf.fitur.vitaminDanPmt && <span>Vitamin / PMT</span>}
        {konf.fitur.penyuluhan && <span>Penyuluhan</span>}
        {konf.fitur.rujukanKePuskesmas && <span>Rujukan</span>}
        {konf.fitur.pengingatJadwal && <span>Pengingat</span>}
        {konf.fitur.portalIbu && <span>Pratinjau Portal Ibu</span>}
        {konf.fitur.dashboardPuskesmas && <span>Dashboard Puskesmas</span>}
        <span>Laporan{konf.fitur.eksporLaporan ? ' & Ekspor' : ''}</span>
      </nav>
      <div className="grid">
        {aktif.map(([kunci, jenis]) => (
          <div className="card" key={kunci}>
            <b>{LABEL[kunci] || kunci}</b>
            <span>Fitur {jenis.toLowerCase()}</span>
          </div>
        ))}
        {kanal && (
          <div className="card">
            <b>Kanal Pengingat: {kanal === 'whatsapp' ? 'WhatsApp' : 'SMS'}</b>
            <span>Grup XOR, dipilih tepat satu</span>
          </div>
        )}
      </div>
    </main>
  );
}
