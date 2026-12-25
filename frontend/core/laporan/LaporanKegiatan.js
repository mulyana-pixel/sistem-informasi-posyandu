'use client';

// Layar Laporan Dasar per kegiatan untuk kader dan bidan/admin
// (FR-LAP-01). Jumlah kehadiran resmi hanya dihitung dari check-in
// kader; rencana hadir ditampilkan terpisah dan tidak menambah laporan
// (FR-KONF-03). Bila fitur Ekspor Laporan aktif, rekap dapat diunduh
// sebagai CSV dan dicetak/disimpan sebagai PDF (FR-LAP-03).
//
// Endpoint backend (backend/core/laporan.go, fitur inti untuk kader
// dan bidan/admin; CSV mengikuti fitur Ekspor Laporan):
//   GET /api/reports/activities     -> { reports: [...] }
//   GET /api/reports/activities.csv -> berkas CSV (fitur Ekspor Laporan)
// Tiap baris laporan berisi activityId, title, date, location, status,
// checkedInCount, measuredCount, dan plannedCount. Jawaban 404 di sini
// berarti fiturnya tidak aktif untuk produk ini atau datanya tidak
// ditemukan, bukan backend belum tersedia; dalam keadaan itu layar ini
// menampilkan daftar kegiatan dari GET /api/activities dengan angka
// laporan ditandai "—", bukan nol palsu.

import { useEffect, useMemo, useState } from 'react';
import Kerangka from '../shared/Kerangka';

const KUNCI_TOKEN = 'posyandu_token';
const KUNCI_PENGGUNA = 'posyandu_pengguna';
const PERAN_DIIZINKAN = ['KADER', 'BIDAN_ADMIN'];
const LABEL_PERAN = { KADER: 'Kader', BIDAN_ADMIN: 'Bidan/Admin', IBU: 'Ibu' };

async function ambil(path) {
  const res = await fetch(path, {
    headers: { Authorization: `Bearer ${localStorage.getItem(KUNCI_TOKEN)}` },
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

function tanggalIndonesia(iso) {
  if (!iso) return '-';
  const t = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(t.getTime())) return iso;
  return t.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

// Menyeragamkan baris laporan dari backend menjadi satu bentuk tetap.
function rapikanBaris(mentah) {
  return {
    id: mentah.activityId ?? mentah.id,
    judul: mentah.title ?? mentah.activityTitle ?? mentah.judul ?? '-',
    tanggal: mentah.date ?? mentah.tanggal ?? '',
    lokasi: mentah.location ?? mentah.lokasi ?? '',
    status: mentah.status ?? '',
    checkIn: mentah.checkedInCount ?? mentah.checkInCount ?? mentah.attendanceCount ?? null,
    ditimbang: mentah.measuredCount ?? mentah.weighedCount ?? mentah.measurementCount ?? null,
    berencanaHadir: mentah.plannedCount ?? mentah.plannedAttendanceCount ?? null,
  };
}

export default function LaporanKegiatan({ namaProduk, fitur = {} }) {
  const [status, setStatus] = useState('memeriksa');
  const [pengguna, setPengguna] = useState(null);
  const [galat, setGalat] = useState('');
  const [pesan, setPesan] = useState('');
  const [baris, setBaris] = useState([]);
  // null = belum diketahui, false = data laporan menjawab 404 (fitur
  // tidak aktif atau data tidak ditemukan).
  const [dataLaporanAda, setDataLaporanAda] = useState(null);
  const [memuat, setMemuat] = useState(false);
  const [bulan, setBulan] = useState('');
  const [mengunduh, setMengunduh] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem(KUNCI_TOKEN)) {
      window.location.replace('/login');
      return;
    }
    let batal = false;
    (async () => {
      try {
        const sesi = await ambil('/api/auth/me');
        if (sesi.status === 401) {
          localStorage.removeItem(KUNCI_TOKEN);
          localStorage.removeItem(KUNCI_PENGGUNA);
          window.location.replace('/login');
          return;
        }
        if (!sesi.ok) throw new Error(sesi.data.error || 'Sesi tidak bisa diperiksa.');
        const p = sesi.data.pengguna;
        if (batal) return;
        setPengguna(p);
        if (!p || !(p.roles || []).some((r) => PERAN_DIIZINKAN.includes(r))) {
          setStatus('terlarang');
          return;
        }
        localStorage.setItem(KUNCI_PENGGUNA, JSON.stringify(p));
        setStatus('diizinkan');
        setMemuat(true);

        const laporan = await ambil('/api/reports/activities');
        if (batal) return;
        if (laporan.ok) {
          setDataLaporanAda(true);
          const daftar = laporan.data.reports || laporan.data.activities || laporan.data.laporan || [];
          setBaris(daftar.map(rapikanBaris));
          return;
        }
        if (laporan.status !== 404) {
          throw new Error(laporan.data.error || 'Laporan tidak bisa dimuat.');
        }

        // Data laporan tidak ditemukan: tampilkan kegiatan yang sudah
        // tercatat, tanpa mengarang angka kehadiran.
        setDataLaporanAda(false);
        const kegiatan = await ambil('/api/activities');
        if (batal) return;
        if (!kegiatan.ok) {
          throw new Error(kegiatan.data.error || 'Daftar kegiatan tidak bisa dimuat.');
        }
        setBaris((kegiatan.data.activities || []).map(rapikanBaris));
      } catch (e) {
        if (!batal) {
          setGalat(e.message || 'Backend tidak bisa dihubungi. Coba muat ulang halaman.');
          setStatus((s) => (s === 'diizinkan' ? s : 'galat'));
        }
      } finally {
        if (!batal) setMemuat(false);
      }
    })();
    return () => {
      batal = true;
    };
  }, []);

  const barisTampil = useMemo(
    () => (bulan ? baris.filter((b) => (b.tanggal || '').startsWith(bulan)) : baris),
    [baris, bulan],
  );

  const ringkasan = useMemo(() => {
    const jumlah = (kunci) =>
      barisTampil.reduce((total, b) => total + (typeof b[kunci] === 'number' ? b[kunci] : 0), 0);
    return {
      kegiatan: barisTampil.length,
      checkIn: jumlah('checkIn'),
      ditimbang: jumlah('ditimbang'),
      berencanaHadir: jumlah('berencanaHadir'),
    };
  }, [barisTampil]);

  async function unduhCsv() {
    setGalat('');
    setPesan('');
    setMengunduh(true);
    try {
      const res = await fetch('/api/reports/activities.csv', {
        headers: { Authorization: `Bearer ${localStorage.getItem(KUNCI_TOKEN)}` },
        cache: 'no-store',
      });
      if (!res.ok) {
        setGalat(
          res.status === 404
            ? 'Ekspor CSV tidak bisa diunduh: fitur Ekspor Laporan tidak aktif atau data tidak ditemukan.'
            : 'Ekspor CSV gagal. Coba lagi.',
        );
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const tautan = document.createElement('a');
      tautan.href = url;
      tautan.download = 'laporan-kegiatan-posyandu.csv';
      tautan.click();
      URL.revokeObjectURL(url);
      setPesan('Berkas CSV laporan diunduh.');
    } catch {
      setGalat('Backend tidak bisa dihubungi. Coba lagi.');
    } finally {
      setMengunduh(false);
    }
  }

  function keluar() {
    localStorage.removeItem(KUNCI_TOKEN);
    localStorage.removeItem(KUNCI_PENGGUNA);
    window.location.href = '/login';
  }

  if (status === 'memeriksa') {
    return (
      <main className="login-page">
        <section className="login-card">
          <h1>Laporan</h1>
          <p className="sub">Memeriksa sesi…</p>
        </section>
      </main>
    );
  }

  if (status === 'terlarang' || status === 'galat') {
    return (
      <main className="login-page">
        <section className="login-card">
          <h1>{status === 'terlarang' ? 'Akses ditolak' : 'Laporan'}</h1>
          <p className="sub">
            {status === 'terlarang'
              ? 'Halaman laporan hanya dapat dibuka oleh Kader dan Bidan/Admin.'
              : galat}
          </p>
          <button
            type="button"
            className="tombol tombol-utama"
            onClick={status === 'terlarang' ? keluar : () => window.location.reload()}
          >
            {status === 'terlarang' ? 'Keluar' : 'Muat Ulang'}
          </button>
        </section>
      </main>
    );
  }

  const peranTampil = (pengguna?.roles || [])
    .filter((r) => PERAN_DIIZINKAN.includes(r))
    .map((r) => LABEL_PERAN[r] || r)
    .join(', ');

  return (
    <Kerangka namaProduk={namaProduk} fitur={fitur} aktif="/laporan" pengguna={pengguna} onKeluar={keluar}>
      <header className="dashboard-header">
        <div>
          <h1>Laporan Dasar per Kegiatan</h1>
          <p className="sub">
            {namaProduk} · masuk sebagai {pengguna?.name} ({peranTampil})
          </p>
        </div>
        <div className="kunjungan-aksi-kepala laporan-aksi-kepala">
          {fitur.eksporLaporan && (
            <>
              <button
                type="button"
                className="tombol tombol-utama kunjungan-tombol"
                onClick={unduhCsv}
                disabled={mengunduh}
              >
                {mengunduh ? 'Mengunduh…' : 'Unduh CSV'}
              </button>
              <button
                type="button"
                className="tombol tombol-kedua"
                onClick={() => window.print()}
              >
                Cetak / PDF
              </button>
            </>
          )}
          <a className="tombol tombol-kedua" href="/dashboard">
            Dashboard
          </a>
          <button type="button" className="tombol tombol-kedua" onClick={keluar}>
            Keluar
          </button>
        </div>
      </header>

      {galat && (
        <p className="galat" role="alert">
          {galat}
        </p>
      )}
      {pesan && (
        <p className="pesan-berhasil" role="status">
          {pesan}
        </p>
      )}
      {dataLaporanAda === false && (
        <p className="peringatan" role="status">
          Fitur laporan tidak aktif atau data laporan tidak ditemukan, jadi jumlah check-in
          resmi dan jumlah ditimbang belum bisa ditampilkan. Daftar kegiatan di bawah ini
          sudah diambil langsung dari backend.
        </p>
      )}

      <section className="ringkasan-grid" aria-label="Ringkasan laporan">
        <div className="ringkasan-card">
          <span>Kegiatan</span>
          <strong>{ringkasan.kegiatan}</strong>
        </div>
        <div className="ringkasan-card">
          <span>Total check-in resmi</span>
          <strong>{dataLaporanAda ? ringkasan.checkIn : '—'}</strong>
        </div>
        <div className="ringkasan-card">
          <span>Total ditimbang</span>
          <strong>{dataLaporanAda ? ringkasan.ditimbang : '—'}</strong>
        </div>
        {fitur.konfirmasiKehadiran && (
          <div className="ringkasan-card">
            <span>Berencana hadir (tidak masuk laporan kehadiran)</span>
            <strong>{dataLaporanAda ? ringkasan.berencanaHadir : '—'}</strong>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-kepala kunjungan-kepala-daftar">
          <h2>Rekap per kegiatan</h2>
          <label className="laporan-saring">
            Bulan
            <input
              type="month"
              className="kunjungan-cari laporan-bulan"
              value={bulan}
              onChange={(e) => setBulan(e.target.value)}
            />
          </label>
        </div>

        {memuat ? (
          <div className="kosong">
            <p>Memuat laporan…</p>
          </div>
        ) : barisTampil.length === 0 ? (
          <div className="kosong">
            <p>{bulan ? 'Tidak ada kegiatan pada bulan tersebut.' : 'Belum ada kegiatan tercatat.'}</p>
          </div>
        ) : (
          <div className="tabel-bungkus">
            <table className="tabel-laporan">
              <thead>
                <tr>
                  <th scope="col">Kegiatan</th>
                  <th scope="col">Tanggal</th>
                  <th scope="col">Check-in resmi</th>
                  <th scope="col">Ditimbang</th>
                  <th scope="col">Ditimbang dari check-in</th>
                  {fitur.konfirmasiKehadiran && <th scope="col">Berencana hadir</th>}
                </tr>
              </thead>
              <tbody>
                {barisTampil.map((b) => (
                  <tr key={b.id ?? `${b.judul}-${b.tanggal}`}>
                    <td>
                      <strong>{b.judul}</strong>
                      {(b.lokasi || b.status) && (
                        <span className="laporan-sub">
                          {[b.lokasi, b.status].filter(Boolean).join(' · ')}
                        </span>
                      )}
                    </td>
                    <td>{tanggalIndonesia(b.tanggal)}</td>
                    <td>{b.checkIn ?? '—'}</td>
                    <td>{b.ditimbang ?? '—'}</td>
                    <td>
                      {typeof b.checkIn === 'number' && b.checkIn > 0 && typeof b.ditimbang === 'number'
                        ? `${Math.round((b.ditimbang / b.checkIn) * 100)}%`
                        : '—'}
                    </td>
                    {fitur.konfirmasiKehadiran && <td>{b.berencanaHadir ?? '—'}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="panel-catatan">
          Kehadiran resmi hanya berasal dari check-in kader pada hari kegiatan. Rencana hadir
          dari Portal Ibu tidak dihitung dalam laporan ini.
        </p>
      </section>
    </Kerangka>
  );
}
