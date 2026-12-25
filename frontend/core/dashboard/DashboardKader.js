'use client';

// Tampilan Dashboard Kader (fitur inti). Memeriksa sesi lewat
// GET /api/auth/me dengan token Bearer, menampilkan menu sesuai
// konfigurasi produk yang aktif, dan mengambil kegiatan berikutnya
// dari GET /api/activities/next (FR-JADWAL-02).
import { useEffect, useState } from 'react';
import Kerangka from '../shared/Kerangka';

const KUNCI_TOKEN = 'posyandu_token';
const KUNCI_PENGGUNA = 'posyandu_pengguna';

const LABEL_PERAN = {
  KADER: 'Kader',
  BIDAN_ADMIN: 'Bidan/Admin',
  IBU: 'Ibu',
};

function tanggalIndonesia(iso) {
  if (!iso) return '-';
  const t = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(t.getTime())) return iso;
  return t.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

function grupMenu(fitur = {}) {
  const pelayanan = [
    { label: 'Kunjungan & Penimbangan', href: '/kunjungan' },
  ];
  if (fitur.imunisasi) pelayanan.push({ label: 'Imunisasi', href: '/layanan#imunisasi' });
  if (fitur.vitaminDanPmt) pelayanan.push({ label: 'Vitamin / PMT', href: '/layanan#vitamin-pmt' });
  if (fitur.penyuluhan) pelayanan.push({ label: 'Penyuluhan', href: '/layanan#penyuluhan' });
  if (fitur.rujukanKePuskesmas) pelayanan.push({ label: 'Rujukan' });

  const komunikasi = [];
  if (fitur.pengingatJadwal) komunikasi.push({ label: 'Pengingat' });
  if (fitur.portalIbu) komunikasi.push({ label: 'Pratinjau Portal Ibu' });

  return [
    {
      judul: 'Data',
      item: [
        { label: 'Data Ibu & Balita', href: '/data' },
        { label: 'Jadwal Kegiatan', href: '/jadwal' },
      ],
    },
    { judul: 'Pelayanan', item: pelayanan },
    { judul: 'Komunikasi', item: komunikasi },
    {
      judul: 'Laporan',
      item: [{ label: fitur.eksporLaporan ? 'Laporan & Ekspor' : 'Laporan', href: '/laporan' }],
    },
  ].filter((grup) => grup.item.length > 0);
}

export default function DashboardKader({ namaProduk, fitur = {}, ringkasan = {} }) {
  const [status, setStatus] = useState('memeriksa');
  const [pengguna, setPengguna] = useState(null);
  const [galat, setGalat] = useState('');
  const [kegiatanBerikutnya, setKegiatanBerikutnya] = useState(null);
  const [memuatKegiatan, setMemuatKegiatan] = useState(false);
  const [galatKegiatan, setGalatKegiatan] = useState('');

  function keluar() {
    localStorage.removeItem(KUNCI_TOKEN);
    localStorage.removeItem(KUNCI_PENGGUNA);
    window.location.href = '/login';
  }

  useEffect(() => {
    const token = localStorage.getItem(KUNCI_TOKEN);
    if (!token) {
      window.location.replace('/login');
      return;
    }

    let batal = false;
    (async () => {
      try {
        const res = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        if (res.status === 401) {
          localStorage.removeItem(KUNCI_TOKEN);
          localStorage.removeItem(KUNCI_PENGGUNA);
          window.location.replace('/login');
          return;
        }
        const data = await res.json().catch(() => ({}));
        if (batal) return;
        if (!res.ok) {
          setGalat(data.error || 'Sesi tidak bisa diperiksa.');
          setStatus('galat');
          return;
        }
        const p = data.pengguna;
        setPengguna(p);
        if (!p || !(p.roles || []).includes('KADER')) {
          setStatus('terlarang');
          return;
        }
        localStorage.setItem(KUNCI_PENGGUNA, JSON.stringify(p));
        setStatus('diizinkan');
      } catch {
        if (!batal) {
          setGalat('Backend tidak bisa dihubungi. Coba muat ulang halaman.');
          setStatus('galat');
        }
      }
    })();

    return () => {
      batal = true;
    };
  }, []);

  // Kegiatan berikutnya untuk kartu dashboard (FR-JADWAL-02).
  useEffect(() => {
    if (status !== 'diizinkan') return;
    const token = localStorage.getItem(KUNCI_TOKEN);
    if (!token) return;
    let batal = false;
    (async () => {
      setMemuatKegiatan(true);
      setGalatKegiatan('');
      try {
        const res = await fetch('/api/activities/next', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        const data = await res.json().catch(() => ({}));
        if (batal) return;
        if (!res.ok) {
          setGalatKegiatan(data.error || 'Kegiatan berikutnya tidak bisa dimuat.');
          setKegiatanBerikutnya(null);
          return;
        }
        setKegiatanBerikutnya(data.activity || null);
      } catch {
        if (!batal) {
          setGalatKegiatan('Kegiatan berikutnya tidak bisa dimuat.');
          setKegiatanBerikutnya(null);
        }
      } finally {
        if (!batal) setMemuatKegiatan(false);
      }
    })();
    return () => {
      batal = true;
    };
  }, [status]);

  if (status === 'memeriksa') {
    return (
      <main className="login-page">
        <section className="login-card">
          <h1>Sistem Informasi Posyandu</h1>
          <p className="sub">Memeriksa sesi…</p>
        </section>
      </main>
    );
  }

  if (status === 'galat') {
    return (
      <main className="login-page">
        <section className="login-card">
          <h1>Dashboard Kader</h1>
          <p className="sub">{galat}</p>
          <button type="button" className="tombol tombol-utama" onClick={() => window.location.reload()}>
            Muat Ulang
          </button>
        </section>
      </main>
    );
  }

  if (status === 'terlarang') {
    return (
      <main className="login-page">
        <section className="login-card">
          <h1>Akses ditolak</h1>
          <p className="sub">Dashboard Kader hanya dapat dibuka oleh pengguna dengan peran Kader.</p>
          <button type="button" className="tombol tombol-utama" onClick={keluar}>
            Keluar
          </button>
        </section>
      </main>
    );
  }


  return (
    <Kerangka namaProduk={namaProduk} fitur={fitur} aktif="/dashboard" pengguna={pengguna} onKeluar={keluar}>

        <header className="dashboard-header">
          <div>
            <p className="eyebrow">Ruang Kerja / Dashboard</p>
            <h1>Selamat datang, {pengguna?.name}</h1>
            <p className="sub">Pantau kegiatan, kunjungan, dan layanan Posyandu Melati.</p>
          </div>
        </header>

        <section className="ringkasan-grid" aria-label="Ringkasan angka">
          <a className="ringkasan-card" href="/data">
            <span>Balita terdaftar</span>
            <strong>{ringkasan.jumlahBalita ?? '—'}</strong>
            <small>Lihat data ibu &amp; balita →</small>
          </a>
          <a className="ringkasan-card" href="/jadwal">
            <span>Kegiatan terjadwal</span>
            <strong>{ringkasan.jumlahKegiatan ?? '—'}</strong>
            <small>Lihat jadwal kegiatan →</small>
          </a>
          <a className="ringkasan-card" href="/kunjungan">
            <span>Kunjungan &amp; penimbangan</span>
            <strong>Check-in</strong>
            <small>Catat kunjungan balita →</small>
          </a>
          <a className="ringkasan-card" href="/laporan">
            <span>Laporan</span>
            <strong>Rekap</strong>
            <small>{fitur.eksporLaporan ? 'Laporan & ekspor →' : 'Laporan dasar →'}</small>
          </a>
        </section>

        <div className="dashboard-grid">
          <article className="panel panel-lebar">
            <div className="panel-kepala">
              <h2>Kegiatan berikutnya</h2>
            </div>
            {memuatKegiatan ? (
              <div className="kosong">
                <p>Memuat kegiatan berikutnya…</p>
              </div>
            ) : galatKegiatan ? (
              <div className="kosong">
                <p>{galatKegiatan}</p>
              </div>
            ) : kegiatanBerikutnya ? (
              <div className="kegiatan-berikutnya">
                <strong>{kegiatanBerikutnya.title}</strong>
                <span>{tanggalIndonesia(kegiatanBerikutnya.date)}</span>
                <span>
                  Pukul {kegiatanBerikutnya.startTime}–{kegiatanBerikutnya.endTime}
                </span>
                <span>{kegiatanBerikutnya.location || 'Tempat belum diisi'}</span>
                <a className="tombol tombol-kedua" href="/jadwal">
                  Lihat Jadwal Kegiatan
                </a>
              </div>
            ) : (
              <div className="kosong">
                <p>Belum ada kegiatan mendatang.</p>
              </div>
            )}
          </article>

          {fitur.konfirmasiKehadiran && (
            <article className="panel panel-rencana">
              <div className="panel-kepala">
                <h2>Berencana Hadir</h2>
              </div>
              <div className="kosong">
                <p>Belum ada data rencana hadir.</p>
              </div>
              <p className="panel-catatan">
                Rencana hadir ditampilkan terpisah dan tidak dihitung sebagai kehadiran resmi.
              </p>
            </article>
          )}
        </div>

        <article className="panel">
          <div className="panel-kepala">
            <h2>Kunjungan terakhir</h2>
          </div>
          <div className="kosong">
            <p>Data kunjungan belum tersedia dari backend.</p>
          </div>
        </article>

        <section className="pintasan-grid" aria-label="Pintasan fitur">
          <a className="pintasan" href="/data">Data Ibu &amp; Balita</a>
          <a className="pintasan" href="/jadwal">Jadwal Kegiatan</a>
          <a className="pintasan" href="/kunjungan">Kunjungan &amp; Penimbangan</a>
          {fitur.imunisasi && <a className="pintasan" href="/layanan#imunisasi">Imunisasi</a>}
          {fitur.vitaminDanPmt && <a className="pintasan" href="/layanan#vitamin-pmt">Vitamin / PMT</a>}
          {fitur.penyuluhan && <a className="pintasan" href="/layanan#penyuluhan">Penyuluhan</a>}
          {fitur.rujukanKePuskesmas && <a className="pintasan" href="/layanan">Rujukan</a>}
          {fitur.grafikPertumbuhan && <a className="pintasan" href="/data">Grafik Pertumbuhan</a>}
          {fitur.pengingatJadwal && (
            <a className="pintasan" href="/jadwal">
              {fitur.kanalPengingat === 'sms' ? 'Pengingat SMS' : 'Pengingat WhatsApp'}
            </a>
          )}
          {fitur.portalIbu && <a className="pintasan" href="/portal">Pratinjau Portal Ibu</a>}
          <a className="pintasan" href="/laporan">{fitur.eksporLaporan ? 'Laporan & Ekspor' : 'Laporan Dasar'}</a>
        </section>
    </Kerangka>
  );
}
