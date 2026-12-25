'use client';

// Layar Jadwal Kegiatan untuk kader (FR-JADWAL-01, FR-JADWAL-03).
// Endpoint backend (docs/api.md, peran KADER dan BIDAN_ADMIN):
//   GET  /api/activities?month=YYYY-MM -> { activities: [...] }
//   POST /api/activities               -> { activity: {...} }
//   PUT  /api/activities/{id}          -> { activity: {...} }
// Status Selesai / Akan datang dihitung backend dari tanggal kegiatan.

import { useEffect, useMemo, useRef, useState } from 'react';
import Kerangka from '../shared/Kerangka';

const KUNCI_TOKEN = 'posyandu_token';
const KUNCI_PENGGUNA = 'posyandu_pengguna';
const PERAN_DIIZINKAN = ['KADER'];
const LABEL_PERAN = { KADER: 'Kader' };

const FORM_KOSONG = { title: '', date: '', startTime: '', endTime: '', location: '' };

function tokenTersimpan() {
  return localStorage.getItem(KUNCI_TOKEN);
}

async function ambil(path, opsi = {}) {
  const res = await fetch(path, {
    ...opsi,
    headers: {
      Authorization: `Bearer ${tokenTersimpan()}`,
      ...(opsi.body ? { 'Content-Type': 'application/json' } : {}),
      ...(opsi.headers || {}),
    },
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

export default function JadwalKegiatan({ namaProduk, fitur = {} }) {
  const [status, setStatus] = useState('memeriksa'); // memeriksa | diizinkan | terlarang | galat
  const [pengguna, setPengguna] = useState(null);
  const [galat, setGalat] = useState('');
  const [pesan, setPesan] = useState('');

  const [daftar, setDaftar] = useState([]);
  const [bulan, setBulan] = useState('');
  const [versi, setVersi] = useState(0);
  const [memuat, setMemuat] = useState(true);

  const [form, setForm] = useState(FORM_KOSONG);
  const [idUbah, setIdUbah] = useState(null);
  const [menyimpan, setMenyimpan] = useState(false);
  const formRef = useRef(null);

  useEffect(() => {
    if (!tokenTersimpan()) {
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
      } catch (e) {
        if (!batal) {
          setGalat(e.message || 'Backend tidak bisa dihubungi. Coba muat ulang halaman.');
          setStatus('galat');
        }
      }
    })();
    return () => {
      batal = true;
    };
  }, []);

  // Muat ulang daftar saat pertama diizinkan, bulan diganti, atau setelah menyimpan.
  useEffect(() => {
    if (status !== 'diizinkan') return;
    let batal = false;
    (async () => {
      setMemuat(true);
      try {
        const path = bulan
          ? `/api/activities?month=${encodeURIComponent(bulan)}`
          : '/api/activities';
        const hasil = await ambil(path);
        if (batal) return;
        if (!hasil.ok) throw new Error(hasil.data.error || 'Daftar jadwal kegiatan tidak bisa dimuat.');
        setDaftar(hasil.data.activities || []);
      } catch (e) {
        if (!batal) {
          setGalat(e.message || 'Daftar jadwal kegiatan tidak bisa dimuat.');
          setDaftar([]);
        }
      } finally {
        if (!batal) setMemuat(false);
      }
    })();
    return () => {
      batal = true;
    };
  }, [status, bulan, versi]);

  const ringkasan = useMemo(
    () => ({
      total: daftar.length,
      selesai: daftar.filter((k) => k.status === 'Selesai').length,
      mendatang: daftar.filter((k) => k.status === 'Akan datang').length,
    }),
    [daftar],
  );

  function ubahIsian(kolom, nilai) {
    setForm((f) => ({ ...f, [kolom]: nilai }));
  }

  function mulaiUbah(kegiatan) {
    setGalat('');
    setPesan('');
    setIdUbah(kegiatan.id);
    setForm({
      title: kegiatan.title || '',
      date: kegiatan.date || '',
      startTime: kegiatan.startTime || '',
      endTime: kegiatan.endTime || '',
      location: kegiatan.location || '',
    });
    if (formRef.current) {
      formRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function batalUbah() {
    setIdUbah(null);
    setForm(FORM_KOSONG);
    setGalat('');
  }

  async function simpan(event) {
    event.preventDefault();
    setGalat('');
    setPesan('');

    const isian = {
      title: form.title.trim(),
      date: form.date,
      startTime: form.startTime,
      endTime: form.endTime,
      location: form.location.trim(),
    };
    if (!isian.title || !isian.date || !isian.startTime || !isian.endTime || !isian.location) {
      setGalat('Judul, tanggal, jam mulai, jam selesai, dan tempat wajib diisi.');
      return;
    }
    if (isian.endTime <= isian.startTime) {
      setGalat('Jam selesai harus sesudah jam mulai.');
      return;
    }

    const sedangUbah = idUbah != null;
    setMenyimpan(true);
    try {
      const hasil = sedangUbah
        ? await ambil(`/api/activities/${idUbah}`, {
            method: 'PUT',
            body: JSON.stringify(isian),
          })
        : await ambil('/api/activities', {
            method: 'POST',
            body: JSON.stringify(isian),
          });
      if (!hasil.ok) {
        setGalat(
          hasil.data.error ||
            (sedangUbah ? 'Jadwal kegiatan gagal diubah.' : 'Jadwal kegiatan gagal disimpan.'),
        );
        return;
      }

      const tersimpan = hasil.data.activity || isian;
      setPesan(
        sedangUbah
          ? `Jadwal "${tersimpan.title || isian.title}" sudah diperbarui.`
          : `Jadwal "${tersimpan.title || isian.title}" sudah ditambahkan.`,
      );
      setIdUbah(null);
      setForm(FORM_KOSONG);

      const bulanTersimpan = (tersimpan.date || isian.date || '').slice(0, 7);
      if (bulan && bulanTersimpan && bulanTersimpan !== bulan) {
        // Pindahkan saringan ke bulan kegiatan yang baru disimpan agar langsung terlihat.
        setBulan(bulanTersimpan);
      } else {
        setVersi((v) => v + 1);
      }
    } catch {
      setGalat('Backend tidak bisa dihubungi. Coba lagi.');
    } finally {
      setMenyimpan(false);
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
          <h1>Jadwal Kegiatan</h1>
          <p className="sub">Memeriksa sesi…</p>
        </section>
      </main>
    );
  }

  if (status === 'terlarang' || status === 'galat') {
    return (
      <main className="login-page">
        <section className="login-card">
          <h1>{status === 'terlarang' ? 'Akses ditolak' : 'Jadwal Kegiatan'}</h1>
          <p className="sub">
            {status === 'terlarang'
              ? 'Halaman jadwal kegiatan hanya dapat dibuka oleh pengguna dengan peran Kader.'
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
    <Kerangka namaProduk={namaProduk} fitur={fitur} aktif="/jadwal" pengguna={pengguna} onKeluar={keluar}>
      <header className="dashboard-header">
        <div>
          <h1>Jadwal Kegiatan</h1>
          <p className="sub">
            {namaProduk} · masuk sebagai {pengguna?.name} ({peranTampil})
          </p>
        </div>
        <div className="kunjungan-aksi-kepala">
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

      <section className="ringkasan-grid" aria-label="Ringkasan jadwal kegiatan">
        <div className="ringkasan-card">
          <span>{bulan ? 'Kegiatan pada bulan ini' : 'Total kegiatan'}</span>
          <strong>{ringkasan.total}</strong>
        </div>
        <div className="ringkasan-card">
          <span>Selesai</span>
          <strong>{ringkasan.selesai}</strong>
        </div>
        <div className="ringkasan-card">
          <span>Akan datang</span>
          <strong>{ringkasan.mendatang}</strong>
        </div>
      </section>

      <section className="panel jadwal-panel" ref={formRef}>
        <div className="panel-kepala">
          <h2>{idUbah != null ? 'Ubah Jadwal Kegiatan' : 'Tambah Jadwal Kegiatan'}</h2>
          {idUbah != null && (
            <button
              type="button"
              className="tombol tombol-kedua jadwal-tombol-kecil"
              onClick={batalUbah}
              disabled={menyimpan}
            >
              Batal ubah
            </button>
          )}
        </div>

        <form className="jadwal-form" onSubmit={simpan} noValidate>
          <label className="jadwal-judul-isian">
            Judul kegiatan
            <input
              type="text"
              value={form.title}
              onChange={(e) => ubahIsian('title', e.target.value)}
              placeholder="Posyandu Balita Februari"
              disabled={menyimpan}
              required
            />
          </label>
          <label>
            Tanggal
            <input
              type="date"
              value={form.date}
              onChange={(e) => ubahIsian('date', e.target.value)}
              disabled={menyimpan}
              required
            />
          </label>
          <label>
            Jam mulai
            <input
              type="time"
              value={form.startTime}
              onChange={(e) => ubahIsian('startTime', e.target.value)}
              disabled={menyimpan}
              required
            />
          </label>
          <label>
            Jam selesai
            <input
              type="time"
              value={form.endTime}
              onChange={(e) => ubahIsian('endTime', e.target.value)}
              disabled={menyimpan}
              required
            />
          </label>
          <label>
            Tempat
            <input
              type="text"
              value={form.location}
              onChange={(e) => ubahIsian('location', e.target.value)}
              placeholder="Balai RW 05"
              disabled={menyimpan}
              required
            />
          </label>
          <div className="jadwal-form-aksi">
            <button
              type="submit"
              className="tombol tombol-utama kunjungan-tombol"
              disabled={menyimpan}
            >
              {menyimpan
                ? 'Menyimpan…'
                : idUbah != null
                  ? 'Simpan Perubahan'
                  : 'Tambah Jadwal'}
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="panel-kepala kunjungan-kepala-daftar">
          <h2>Daftar Jadwal Kegiatan</h2>
          <div className="jadwal-saring">
            <label className="laporan-saring">
              Bulan
              <input
                type="month"
                className="kunjungan-cari laporan-bulan"
                value={bulan}
                onChange={(e) => {
                  setGalat('');
                  setPesan('');
                  setBulan(e.target.value);
                }}
              />
            </label>
            {bulan && (
              <button
                type="button"
                className="tombol tombol-kedua jadwal-tombol-kecil"
                onClick={() => {
                  setGalat('');
                  setPesan('');
                  setBulan('');
                }}
              >
                Semua bulan
              </button>
            )}
          </div>
        </div>

        {memuat ? (
          <div className="kosong">
            <p>Memuat jadwal kegiatan…</p>
          </div>
        ) : daftar.length === 0 ? (
          <div className="kosong">
            <p>
              {bulan
                ? 'Tidak ada jadwal kegiatan pada bulan tersebut.'
                : 'Belum ada jadwal kegiatan. Tambahkan jadwal lewat formulir di atas.'}
            </p>
          </div>
        ) : (
          <ul className="daftar-jadwal">
            {daftar.map((kegiatan) => {
              const selesai = kegiatan.status === 'Selesai';
              return (
                <li className="baris-jadwal" key={kegiatan.id}>
                  <div className="baris-jadwal-info">
                    <div className="baris-jadwal-judul">
                      <strong>{kegiatan.title}</strong>
                      <span
                        className={`lencana ${
                          selesai ? 'lencana-jadwal-selesai' : 'lencana-akan-datang'
                        }`}
                      >
                        {kegiatan.status || (selesai ? 'Selesai' : 'Akan datang')}
                      </span>
                    </div>
                    <span>
                      {tanggalIndonesia(kegiatan.date)} · pukul {kegiatan.startTime}–
                      {kegiatan.endTime}
                    </span>
                    <span>{kegiatan.location || 'Tempat belum diisi'}</span>
                  </div>
                  <button
                    type="button"
                    className="tombol tombol-kedua jadwal-tombol-ubah"
                    onClick={() => mulaiUbah(kegiatan)}
                  >
                    Ubah
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <p className="panel-catatan">
          Kegiatan yang sudah lewat berstatus Selesai, sedangkan kegiatan hari ini dan mendatang
          berstatus Akan datang.
        </p>
      </section>
    </Kerangka>
  );
}
