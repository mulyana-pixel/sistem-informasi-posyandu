'use client';
import { urlApi, jalur } from '../shared/api';

// Layar Data Ibu & Balita untuk kader dan bidan/admin (FR-DATA-01,
// FR-DATA-02, FR-DATA-03, FR-DATA-04).
//
// Endpoint backend (docs/api.md):
//   GET  /api/mothers                   -> { mothers: [{ id, name, phone? }] }
//   POST /api/mothers                   -> isi { name, phone? }
//   PUT  /api/mothers/{id}              -> isi { name, phone? }
//   GET  /api/children                  -> { children: [{ id, motherId, motherName, name, birthDate, sex }] }
//   POST /api/children                  -> isi { motherId, name, birthDate, sex }
//   PUT  /api/children/{id}             -> isi { motherId, name, birthDate, sex }
//   GET  /api/children/{id}             -> { child, measurements: [...] }
//   GET  /api/children/{id}/growth      -> { child, points: [...] } bila Grafik Pertumbuhan aktif
//   GET  /api/immunizations?childId=    -> { immunizations: [...] } bila Imunisasi aktif
//   POST /api/mothers/{id}/portal-account -> isi { username, password } bila Portal Ibu aktif
//
// Nomor HP hanya dicatat dan ditampilkan bila fitur Data Kontak Ibu aktif
// (FR-DATA-03). Jawaban 404 pada endpoint fitur variabel berarti fiturnya
// tidak aktif untuk produk ini atau datanya tidak ditemukan.

import Kerangka from '../shared/Kerangka';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import GrafikPertumbuhan from '../../features/grafik-pertumbuhan/GrafikPertumbuhan';

const KUNCI_TOKEN = 'posyandu_token';
const KUNCI_PENGGUNA = 'posyandu_pengguna';
const PERAN_DIIZINKAN = ['KADER', 'BIDAN_ADMIN'];
const LABEL_PERAN = { KADER: 'Kader', BIDAN_ADMIN: 'Bidan/Admin', IBU: 'Ibu' };
const LABEL_JENIS_KELAMIN = { LAKI_LAKI: 'Laki-laki', PEREMPUAN: 'Perempuan' };

const FORM_IBU_KOSONG = { name: '', phone: '' };
const FORM_BALITA_KOSONG = { motherId: '', name: '', birthDate: '', sex: '' };
const FORM_AKUN_KOSONG = { username: '', password: '' };

function tokenTersimpan() {
  return localStorage.getItem(KUNCI_TOKEN);
}

async function ambil(path, opsi = {}) {
  const res = await fetch(urlApi(path), {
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

function hariIni() {
  const t = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
}

// Umur balita dari tanggal lahir, mis. "2 tahun 3 bulan" atau "8 bulan".
function usiaBalita(iso) {
  if (!iso) return '';
  const lahir = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(lahir.getTime())) return '';
  const kini = new Date();
  let bulan =
    (kini.getFullYear() - lahir.getFullYear()) * 12 + (kini.getMonth() - lahir.getMonth());
  if (kini.getDate() < lahir.getDate()) bulan -= 1;
  if (bulan < 0) return '';
  const tahun = Math.floor(bulan / 12);
  const sisaBulan = bulan % 12;
  if (tahun === 0) return `${sisaBulan} bulan`;
  return sisaBulan === 0 ? `${tahun} tahun` : `${tahun} tahun ${sisaBulan} bulan`;
}

function formatAngka(nilai) {
  if (nilai == null || nilai === '') return '-';
  const n = Number(nilai);
  if (!Number.isFinite(n)) return String(nilai);
  return n.toLocaleString('id-ID', { maximumFractionDigits: 2 });
}

export default function DataIbuBalita({ namaProduk, fitur = {} }) {
  const [status, setStatus] = useState('memeriksa'); // memeriksa | diizinkan | terlarang | galat
  const [pengguna, setPengguna] = useState(null);
  const [galat, setGalat] = useState('');
  const [pesan, setPesan] = useState('');
  const [memuat, setMemuat] = useState(false);
  const [menyimpan, setMenyimpan] = useState(''); // '' | 'ibu' | 'balita' | 'akun'

  const [daftarIbu, setDaftarIbu] = useState([]);
  const [daftarBalita, setDaftarBalita] = useState([]);
  const [cariIbu, setCariIbu] = useState('');
  const [cariBalita, setCariBalita] = useState('');

  const [formIbu, setFormIbu] = useState(FORM_IBU_KOSONG);
  const [idUbahIbu, setIdUbahIbu] = useState(null);
  const [formBalita, setFormBalita] = useState(FORM_BALITA_KOSONG);
  const [idUbahBalita, setIdUbahBalita] = useState(null);
  const [formIbuTerbuka, setFormIbuTerbuka] = useState(false);
  const [formBalitaTerbuka, setFormBalitaTerbuka] = useState(false);

  const [detail, setDetail] = useState(null);
  const [ibuAkun, setIbuAkun] = useState(null);
  const [formAkun, setFormAkun] = useState(FORM_AKUN_KOSONG);

  const formIbuRef = useRef(null);
  const formBalitaRef = useRef(null);
  const akunRef = useRef(null);
  const detailRef = useRef(null);

  const muatIbu = useCallback(async () => {
    const hasil = await ambil('/api/mothers');
    if (!hasil.ok) throw new Error(hasil.data.error || 'Data ibu tidak bisa dimuat.');
    setDaftarIbu(hasil.data.mothers || []);
  }, []);

  const muatBalita = useCallback(async () => {
    const hasil = await ambil('/api/children');
    if (!hasil.ok) throw new Error(hasil.data.error || 'Data balita tidak bisa dimuat.');
    setDaftarBalita(hasil.data.children || []);
  }, []);

  // Periksa sesi, lalu muat data ibu dan balita.
  useEffect(() => {
    if (!tokenTersimpan()) {
      window.location.replace(jalur('/login'));
      return;
    }
    let batal = false;
    (async () => {
      try {
        const sesi = await ambil('/api/auth/me');
        if (sesi.status === 401) {
          localStorage.removeItem(KUNCI_TOKEN);
          localStorage.removeItem(KUNCI_PENGGUNA);
          window.location.replace(jalur('/login'));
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
        await Promise.all([muatIbu(), muatBalita()]);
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
  }, [muatIbu, muatBalita]);

  useEffect(() => {
    if (detail?.id && detailRef.current) {
      detailRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [detail?.id]);

  useEffect(() => {
    if (ibuAkun?.id && akunRef.current) {
      akunRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [ibuAkun?.id]);

  const balitaTampil = useMemo(() => {
    const kata = cariBalita.trim().toLowerCase();
    if (!kata) return daftarBalita;
    return daftarBalita.filter((b) => {
      const jenis = LABEL_JENIS_KELAMIN[b.sex] || b.sex || '';
      return [b.name, b.motherName, b.birthDate, jenis].some((nilai) =>
        String(nilai || '').toLowerCase().includes(kata),
      );
    });
  }, [daftarBalita, cariBalita]);

  const ibuTampil = useMemo(() => {
    const kata = cariIbu.trim().toLowerCase();
    if (!kata) return daftarIbu;
    return daftarIbu.filter((i) =>
      [i.name, i.phone].some((nilai) => String(nilai || '').toLowerCase().includes(kata)),
    );
  }, [daftarIbu, cariIbu]);

  const jumlahBalitaPerIbu = useMemo(() => {
    const peta = {};
    for (const b of daftarBalita) {
      const kunci = String(b.motherId);
      peta[kunci] = (peta[kunci] || 0) + 1;
    }
    return peta;
  }, [daftarBalita]);

  const ringkasan = useMemo(
    () => ({
      ibu: daftarIbu.length,
      balita: daftarBalita.length,
      lakiLaki: daftarBalita.filter((b) => b.sex === 'LAKI_LAKI').length,
      perempuan: daftarBalita.filter((b) => b.sex === 'PEREMPUAN').length,
    }),
    [daftarIbu, daftarBalita],
  );

  function mulaiUbahIbu(ibu) {
    setGalat('');
    setPesan('');
    setIdUbahIbu(ibu.id);
    setFormIbu({
      name: ibu.name || '',
      phone: fitur.dataKontakIbu ? ibu.phone || '' : '',
    });
    setFormIbuTerbuka(true);
    if (formIbuRef.current) {
      formIbuRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function batalIbu() {
    setIdUbahIbu(null);
    setFormIbu(FORM_IBU_KOSONG);
    setFormIbuTerbuka(false);
    setGalat('');
  }

  async function simpanIbu(event) {
    event.preventDefault();
    setGalat('');
    setPesan('');
    const nama = formIbu.name.trim();
    if (!nama) {
      setGalat('Nama ibu wajib diisi.');
      return;
    }
    const isian = fitur.dataKontakIbu
      ? { name: nama, phone: formIbu.phone.trim() }
      : { name: nama };
    const sedangUbah = idUbahIbu != null;
    setMenyimpan('ibu');
    try {
      const hasil = sedangUbah
        ? await ambil(`/api/mothers/${idUbahIbu}`, {
            method: 'PUT',
            body: JSON.stringify(isian),
          })
        : await ambil('/api/mothers', {
            method: 'POST',
            body: JSON.stringify(isian),
          });
      if (!hasil.ok) {
        setGalat(
          hasil.data.error ||
            (sedangUbah ? 'Data ibu gagal diubah.' : 'Data ibu gagal ditambahkan.'),
        );
        return;
      }
      const tersimpan = hasil.data.mother || isian;
      setPesan(
        sedangUbah
          ? `Data ibu "${tersimpan.name || nama}" sudah diperbarui.`
          : `Data ibu "${tersimpan.name || nama}" sudah ditambahkan.`,
      );
      setIdUbahIbu(null);
      setFormIbu(FORM_IBU_KOSONG);
      setFormIbuTerbuka(false);
      await muatIbu();
    } catch {
      setGalat('Backend tidak bisa dihubungi. Coba lagi.');
    } finally {
      setMenyimpan('');
    }
  }

  function mulaiUbahBalita(balita) {
    setGalat('');
    setPesan('');
    setIdUbahBalita(balita.id);
    setFormBalita({
      motherId: balita.motherId != null ? String(balita.motherId) : '',
      name: balita.name || '',
      birthDate: balita.birthDate || '',
      sex: balita.sex || '',
    });
    setFormBalitaTerbuka(true);
    if (formBalitaRef.current) {
      formBalitaRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function batalBalita() {
    setIdUbahBalita(null);
    setFormBalita(FORM_BALITA_KOSONG);
    setFormBalitaTerbuka(false);
    setGalat('');
  }

  async function simpanBalita(event) {
    event.preventDefault();
    setGalat('');
    setPesan('');
    const isian = {
      motherId: formBalita.motherId ? Number(formBalita.motherId) : 0,
      name: formBalita.name.trim(),
      birthDate: formBalita.birthDate,
      sex: formBalita.sex,
    };
    if (!isian.motherId || !isian.name || !isian.birthDate || !isian.sex) {
      setGalat('Ibu, nama balita, tanggal lahir, dan jenis kelamin wajib diisi.');
      return;
    }
    if (isian.birthDate > hariIni()) {
      setGalat('Tanggal lahir tidak boleh di masa depan.');
      return;
    }
    const sedangUbah = idUbahBalita != null;
    setMenyimpan('balita');
    try {
      const hasil = sedangUbah
        ? await ambil(`/api/children/${idUbahBalita}`, {
            method: 'PUT',
            body: JSON.stringify(isian),
          })
        : await ambil('/api/children', {
            method: 'POST',
            body: JSON.stringify(isian),
          });
      if (!hasil.ok) {
        setGalat(
          hasil.data.error ||
            (sedangUbah ? 'Data balita gagal diubah.' : 'Data balita gagal ditambahkan.'),
        );
        return;
      }
      const tersimpan = hasil.data.child || isian;
      setPesan(
        sedangUbah
          ? `Data balita "${tersimpan.name || isian.name}" sudah diperbarui.`
          : `Data balita "${tersimpan.name || isian.name}" sudah ditambahkan.`,
      );
      if (sedangUbah) {
        setDetail((sebelum) =>
          sebelum && sebelum.id === idUbahBalita
            ? { ...sebelum, child: { ...sebelum.child, ...tersimpan } }
            : sebelum,
        );
      }
      setIdUbahBalita(null);
      setFormBalita(FORM_BALITA_KOSONG);
      setFormBalitaTerbuka(false);
      await muatBalita();
    } catch {
      setGalat('Backend tidak bisa dihubungi. Coba lagi.');
    } finally {
      setMenyimpan('');
    }
  }

  function bukaFormAkun(ibu) {
    setGalat('');
    setPesan('');
    setFormAkun(FORM_AKUN_KOSONG);
    setIbuAkun(ibu);
  }

  async function simpanAkunPortal(event) {
    event.preventDefault();
    if (!ibuAkun) return;
    setGalat('');
    setPesan('');
    const username = formAkun.username.trim();
    const password = formAkun.password;
    if (!username || !password) {
      setGalat('Nama pengguna dan kata sandi awal wajib diisi.');
      return;
    }
    if (password.length < 6) {
      setGalat('Kata sandi minimal 6 karakter.');
      return;
    }
    setMenyimpan('akun');
    try {
      const hasil = await ambil(`/api/mothers/${ibuAkun.id}/portal-account`, {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      if (hasil.status === 404) {
        setGalat('Fitur Portal Ibu tidak aktif atau data ibu tidak ditemukan.');
        return;
      }
      if (!hasil.ok) {
        setGalat(hasil.data.error || 'Akun Portal Ibu gagal dibuat. Coba lagi.');
        return;
      }
      const akun = hasil.data.user || {};
      setPesan(
        `Akun Portal Ibu untuk ${ibuAkun.name} sudah dibuat dengan nama pengguna "${
          akun.username || username
        }".`,
      );
      setIbuAkun(null);
      setFormAkun(FORM_AKUN_KOSONG);
    } catch {
      setGalat('Backend tidak bisa dihubungi. Coba lagi.');
    } finally {
      setMenyimpan('');
    }
  }

  async function bukaDetail(balita) {
    setGalat('');
    setPesan('');
    const id = balita.id;
    setDetail({
      id,
      memuat: true,
      child: balita,
      measurements: [],
      galat: '',
      immunizations: [],
      imunisasiMemuat: Boolean(fitur.imunisasi),
      imunisasiTidakAktif: false,
      imunisasiGalat: '',
    });
    try {
      const hasil = await ambil(`/api/children/${id}`);
      if (!hasil.ok) {
        setDetail((sebelum) =>
          sebelum?.id === id
            ? {
                ...sebelum,
                memuat: false,
                galat: hasil.data.error || 'Detail balita tidak bisa dimuat.',
              }
            : sebelum,
        );
        return;
      }
      setDetail((sebelum) =>
        sebelum?.id === id
          ? {
              ...sebelum,
              memuat: false,
              child: hasil.data.child || balita,
              measurements: hasil.data.measurements || [],
              imunisasiMemuat: Boolean(fitur.imunisasi),
            }
          : sebelum,
      );

      if (!fitur.imunisasi) return;
      try {
        const im = await ambil(`/api/immunizations?childId=${id}`);
        setDetail((sebelum) => {
          if (sebelum?.id !== id) return sebelum;
          if (im.status === 404) {
            return { ...sebelum, imunisasiMemuat: false, imunisasiTidakAktif: true };
          }
          if (!im.ok) {
            return {
              ...sebelum,
              imunisasiMemuat: false,
              imunisasiGalat: im.data.error || 'Riwayat imunisasi tidak bisa dimuat.',
            };
          }
          return {
            ...sebelum,
            imunisasiMemuat: false,
            immunizations: im.data.immunizations || [],
          };
        });
      } catch {
        setDetail((sebelum) =>
          sebelum?.id === id
            ? {
                ...sebelum,
                imunisasiMemuat: false,
                imunisasiGalat: 'Riwayat imunisasi tidak bisa dimuat. Coba lagi.',
              }
            : sebelum,
        );
      }
    } catch {
      setDetail((sebelum) =>
        sebelum?.id === id
          ? {
              ...sebelum,
              memuat: false,
              galat: 'Backend tidak bisa dihubungi. Coba lagi.',
            }
          : sebelum,
      );
    }
  }

  function keluar() {
    localStorage.removeItem(KUNCI_TOKEN);
    localStorage.removeItem(KUNCI_PENGGUNA);
    window.location.href = jalur('/login');
  }

  if (status === 'memeriksa') {
    return (
      <main className="login-page">
        <section className="login-card">
          <h1>Data Ibu &amp; Balita</h1>
          <p className="sub">Memeriksa sesi…</p>
        </section>
      </main>
    );
  }

  if (status === 'terlarang' || status === 'galat') {
    return (
      <main className="login-page">
        <section className="login-card">
          <h1>{status === 'terlarang' ? 'Akses ditolak' : 'Data Ibu & Balita'}</h1>
          <p className="sub">
            {status === 'terlarang'
              ? 'Halaman ini hanya dapat dibuka oleh Kader dan Bidan/Admin.'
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
    <Kerangka namaProduk={namaProduk} fitur={fitur} aktif="/data" pengguna={pengguna} onKeluar={keluar}>
      <header className="dashboard-header">
        <div>
          <h1>Data Ibu &amp; Balita</h1>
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

      <section className="ringkasan-grid" aria-label="Ringkasan data ibu dan balita">
        <div className="ringkasan-card">
          <span>Data ibu</span>
          <strong>{memuat ? '—' : ringkasan.ibu}</strong>
        </div>
        <div className="ringkasan-card">
          <span>Balita terdaftar</span>
          <strong>{memuat ? '—' : ringkasan.balita}</strong>
        </div>
        <div className="ringkasan-card">
          <span>Balita laki-laki</span>
          <strong>{memuat ? '—' : ringkasan.lakiLaki}</strong>
        </div>
        <div className="ringkasan-card">
          <span>Balita perempuan</span>
          <strong>{memuat ? '—' : ringkasan.perempuan}</strong>
        </div>
      </section>

      <div className="data-form-grid">
        <section className="panel data-form-panel" ref={formIbuRef}>
          <div className="panel-kepala">
            <h2>{idUbahIbu != null ? 'Ubah Data Ibu' : 'Tambah Data Ibu'}</h2>
            {!formIbuTerbuka && (
              <button
                type="button"
                className="tombol tombol-utama data-tombol-kecil"
                onClick={() => setFormIbuTerbuka(true)}
              >
                Tambah Ibu
              </button>
            )}
          </div>
          {formIbuTerbuka && (
          <form className="layanan-form data-form" onSubmit={simpanIbu} noValidate>
            <label>
              Nama ibu
              <input
                type="text"
                value={formIbu.name}
                onChange={(e) => setFormIbu({ ...formIbu, name: e.target.value })}
                placeholder="mis. Sari"
                disabled={menyimpan !== ''}
                required
              />
            </label>
            {fitur.dataKontakIbu && (
              <label>
                Nomor HP (boleh kosong)
                <input
                  type="tel"
                  inputMode="tel"
                  value={formIbu.phone}
                  onChange={(e) => setFormIbu({ ...formIbu, phone: e.target.value })}
                  placeholder="mis. 0812…"
                  disabled={menyimpan !== ''}
                />
              </label>
            )}
            <div className="data-form-aksi">
              <button
                type="submit"
                className="tombol tombol-utama kunjungan-tombol"
                disabled={menyimpan !== ''}
              >
                {menyimpan === 'ibu'
                  ? 'Menyimpan…'
                  : idUbahIbu != null
                    ? 'Simpan Perubahan'
                    : 'Tambah Ibu'}
              </button>
              <button
                type="button"
                className="tombol tombol-kedua kunjungan-tombol"
                onClick={batalIbu}
                disabled={menyimpan !== ''}
              >
                Batal
              </button>
            </div>
          </form>
          )}
        </section>

        <section className="panel data-form-panel" ref={formBalitaRef}>
          <div className="panel-kepala">
            <h2>{idUbahBalita != null ? 'Ubah Data Balita' : 'Tambah Data Balita'}</h2>
            {!formBalitaTerbuka && (
              <button
                type="button"
                className="tombol tombol-utama data-tombol-kecil"
                onClick={() => setFormBalitaTerbuka(true)}
              >
                Tambah Balita
              </button>
            )}
          </div>
          {formBalitaTerbuka && (
          <form className="layanan-form data-form" onSubmit={simpanBalita} noValidate>
            <label>
              Ibu
              <select
                value={formBalita.motherId}
                onChange={(e) => setFormBalita({ ...formBalita, motherId: e.target.value })}
                disabled={menyimpan !== '' || daftarIbu.length === 0}
                required
              >
                <option value="">
                  {daftarIbu.length === 0 ? 'Belum ada data ibu' : 'Pilih ibu…'}
                </option>
                {daftarIbu.map((ibu) => (
                  <option key={ibu.id} value={ibu.id}>
                    {ibu.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Nama balita
              <input
                type="text"
                value={formBalita.name}
                onChange={(e) => setFormBalita({ ...formBalita, name: e.target.value })}
                placeholder="mis. Alya"
                disabled={menyimpan !== ''}
                required
              />
            </label>
            <label>
              Tanggal lahir
              <input
                type="date"
                value={formBalita.birthDate}
                max={hariIni()}
                onChange={(e) => setFormBalita({ ...formBalita, birthDate: e.target.value })}
                disabled={menyimpan !== ''}
                required
              />
            </label>
            <label>
              Jenis kelamin
              <select
                value={formBalita.sex}
                onChange={(e) => setFormBalita({ ...formBalita, sex: e.target.value })}
                disabled={menyimpan !== ''}
                required
              >
                <option value="">Pilih…</option>
                <option value="LAKI_LAKI">Laki-laki</option>
                <option value="PEREMPUAN">Perempuan</option>
              </select>
            </label>
            <div className="data-form-aksi">
              <button
                type="submit"
                className="tombol tombol-utama kunjungan-tombol"
                disabled={menyimpan !== '' || daftarIbu.length === 0}
              >
                {menyimpan === 'balita'
                  ? 'Menyimpan…'
                  : idUbahBalita != null
                    ? 'Simpan Perubahan'
                    : 'Tambah Balita'}
              </button>
              <button
                type="button"
                className="tombol tombol-kedua kunjungan-tombol"
                onClick={batalBalita}
                disabled={menyimpan !== ''}
              >
                Batal
              </button>
            </div>
          </form>
          )}
          {formBalitaTerbuka && daftarIbu.length === 0 && (
            <p className="panel-catatan">Tambahkan data ibu terlebih dahulu sebelum menambah balita.</p>
          )}
        </section>
      </div>

      {fitur.portalIbu && ibuAkun && (
        <section className="panel data-panel data-akun-panel" ref={akunRef}>
          <div className="panel-kepala">
            <h2>Buat Akun Portal Ibu: {ibuAkun.name}</h2>
            <button
              type="button"
              className="tombol tombol-kedua data-tombol-kecil"
              onClick={() => {
                setIbuAkun(null);
                setFormAkun(FORM_AKUN_KOSONG);
              }}
              disabled={menyimpan !== ''}
            >
              Batal
            </button>
          </div>
          <form className="layanan-form data-form" onSubmit={simpanAkunPortal} noValidate>
            <label>
              Nama pengguna
              <input
                type="text"
                autoComplete="off"
                value={formAkun.username}
                onChange={(e) => setFormAkun({ ...formAkun, username: e.target.value })}
                placeholder="mis. ibu.sari"
                disabled={menyimpan !== ''}
                required
              />
            </label>
            <label>
              Kata sandi awal (minimal 6 karakter)
              <input
                type="password"
                autoComplete="new-password"
                value={formAkun.password}
                onChange={(e) => setFormAkun({ ...formAkun, password: e.target.value })}
                disabled={menyimpan !== ''}
                required
              />
            </label>
            <div className="data-form-aksi">
              <button
                type="submit"
                className="tombol tombol-utama kunjungan-tombol"
                disabled={menyimpan !== ''}
              >
                {menyimpan === 'akun' ? 'Menyimpan…' : 'Buat Akun Portal'}
              </button>
            </div>
          </form>
        </section>
      )}

      {detail && (
        <section
          className="panel data-panel data-detail-panel"
          ref={detailRef}
          aria-label="Detail balita"
        >
          <div className="panel-kepala">
            <h2>Detail Balita: {detail.child?.name || '-'}</h2>
            <button
              type="button"
              className="tombol tombol-kedua data-tombol-kecil"
              onClick={() => setDetail(null)}
            >
              Tutup
            </button>
          </div>

          {detail.memuat ? (
            <div className="kosong">
              <p>Memuat detail balita…</p>
            </div>
          ) : detail.galat ? (
            <p className="galat" role="alert">
              {detail.galat}
            </p>
          ) : (
            <>
              <dl className="detail-profil">
                <div>
                  <dt>Nama</dt>
                  <dd>{detail.child?.name || '-'}</dd>
                </div>
                <div>
                  <dt>Ibu</dt>
                  <dd>{detail.child?.motherName || '-'}</dd>
                </div>
                <div>
                  <dt>Tanggal lahir</dt>
                  <dd>
                    {tanggalIndonesia(detail.child?.birthDate)}
                    {usiaBalita(detail.child?.birthDate)
                      ? ` (${usiaBalita(detail.child?.birthDate)})`
                      : ''}
                  </dd>
                </div>
                <div>
                  <dt>Jenis kelamin</dt>
                  <dd>
                    {LABEL_JENIS_KELAMIN[detail.child?.sex] || detail.child?.sex || '-'}
                  </dd>
                </div>
              </dl>

              {fitur.grafikPertumbuhan && (
                <>
                  <h3 className="data-subjudul">Grafik Pertumbuhan</h3>
                  <GrafikPertumbuhan childId={detail.id} />
                </>
              )}

              <h3 className="data-subjudul">Riwayat Penimbangan</h3>
              {(!detail.measurements || detail.measurements.length === 0) ? (
                <div className="kosong">
                  <p>Belum ada riwayat penimbangan.</p>
                </div>
              ) : (
                <div className="tabel-bungkus">
                  <table className="tabel-data">
                    <thead>
                      <tr>
                        <th>Tanggal</th>
                        <th>Berat (kg)</th>
                        <th>Tinggi (cm)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.measurements.map((m) => (
                        <tr key={m.id}>
                          <td>{tanggalIndonesia(m.date)}</td>
                          <td>{formatAngka(m.weightKg)}</td>
                          <td>{formatAngka(m.heightCm)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {fitur.imunisasi && (
                <>
                  <h3 className="data-subjudul">Riwayat Imunisasi</h3>
                  {detail.imunisasiMemuat ? (
                    <div className="kosong">
                      <p>Memuat riwayat imunisasi…</p>
                    </div>
                  ) : detail.imunisasiTidakAktif ? (
                    <p className="peringatan" role="status">
Riwayat imunisasi tidak tersedia.
                    </p>
                  ) : detail.imunisasiGalat ? (
                    <p className="galat" role="alert">
                      {detail.imunisasiGalat}
                    </p>
                  ) : (detail.immunizations || []).length === 0 ? (
                    <div className="kosong">
                      <p>Belum ada riwayat imunisasi.</p>
                    </div>
                  ) : (
                    <div className="tabel-bungkus">
                      <table className="tabel-data">
                        <thead>
                          <tr>
                            <th>Vaksin</th>
                            <th>Dosis</th>
                            <th>Tanggal</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.immunizations.map((im) => (
                            <tr key={im.id}>
                              <td>{im.vaccine}</td>
                              <td>{im.dose || '-'}</td>
                              <td>{tanggalIndonesia(im.givenAt)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </section>
      )}

      <section className="panel data-panel">
        <div className="panel-kepala kunjungan-kepala-daftar">
          <h2>Daftar Balita</h2>
          <input
            type="search"
            className="kunjungan-cari"
            placeholder="Cari nama balita, ibu, atau jenis kelamin…"
            value={cariBalita}
            onChange={(e) => setCariBalita(e.target.value)}
            aria-label="Cari data balita"
          />
        </div>

        {memuat ? (
          <div className="kosong">
            <p>Memuat data balita…</p>
          </div>
        ) : daftarBalita.length === 0 ? (
          <div className="kosong">
            <p>Belum ada data balita. Tambahkan lewat formulir di atas.</p>
          </div>
        ) : balitaTampil.length === 0 ? (
          <div className="kosong">
            <p>Tidak ada data balita yang cocok dengan pencarian.</p>
          </div>
        ) : (
          <div className="tabel-bungkus">
            <table className="tabel-data">
              <thead>
                <tr>
                  <th>Nama balita</th>
                  <th>Ibu</th>
                  <th>Tanggal lahir</th>
                  <th>Jenis kelamin</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {balitaTampil.map((balita) => {
                  const usia = usiaBalita(balita.birthDate);
                  return (
                    <tr key={balita.id}>
                      <td>
                        <strong>{balita.name}</strong>
                        {usia && <span className="laporan-sub">Usia {usia}</span>}
                      </td>
                      <td>{balita.motherName || '-'}</td>
                      <td>{tanggalIndonesia(balita.birthDate)}</td>
                      <td>{LABEL_JENIS_KELAMIN[balita.sex] || balita.sex || '-'}</td>
                      <td>
                        <div className="data-aksi">
                          <button
                            type="button"
                            className="tombol tombol-utama data-tombol-kecil"
                            onClick={() => bukaDetail(balita)}
                          >
                            Detail
                          </button>
                          <button
                            type="button"
                            className="tombol tombol-kedua data-tombol-kecil"
                            onClick={() => mulaiUbahBalita(balita)}
                          >
                            Ubah
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel data-panel">
        <div className="panel-kepala kunjungan-kepala-daftar">
          <h2>Data Ibu</h2>
          <span className="laporan-sub data-jumlah-tampil">
            Menampilkan {ibuTampil.length} dari {daftarIbu.length} ibu
          </span>
          <input
            type="search"
            className="kunjungan-cari"
            placeholder={
              fitur.dataKontakIbu ? 'Cari nama atau nomor HP ibu…' : 'Cari nama ibu…'
            }
            value={cariIbu}
            onChange={(e) => setCariIbu(e.target.value)}
            aria-label="Cari data ibu"
          />
        </div>

        {memuat ? (
          <div className="kosong">
            <p>Memuat data ibu…</p>
          </div>
        ) : daftarIbu.length === 0 ? (
          <div className="kosong">
            <p>Belum ada data ibu. Tambahkan lewat formulir di atas.</p>
          </div>
        ) : ibuTampil.length === 0 ? (
          <div className="kosong">
            <p>Tidak ada data ibu yang cocok dengan pencarian.</p>
          </div>
        ) : (
          <div className="tabel-bungkus">
            <table className="tabel-data">
              <thead>
                <tr>
                  <th>Nama ibu</th>
                  {fitur.dataKontakIbu && <th>Nomor HP</th>}
                  <th>Jumlah balita</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {ibuTampil.map((ibu) => (
                  <tr key={ibu.id}>
                    <td>
                      <strong>{ibu.name}</strong>
                    </td>
                    {fitur.dataKontakIbu && (
                      <td>{ibu.phone || 'Belum dicatat'}</td>
                    )}
                    <td>{jumlahBalitaPerIbu[String(ibu.id)] || 0}</td>
                    <td>
                      <div className="data-aksi">
                        <button
                          type="button"
                          className="tombol tombol-kedua data-tombol-kecil"
                          onClick={() => mulaiUbahIbu(ibu)}
                        >
                          Ubah
                        </button>
                        {fitur.portalIbu && (
                          <button
                            type="button"
                            className="tombol tombol-utama data-tombol-kecil"
                            onClick={() => bukaFormAkun(ibu)}
                            disabled={!ibu.phone}
                            title={
                              ibu.phone
                                ? 'Buatkan akun Portal Ibu'
                                : 'Nomor HP ibu belum tercatat'
                            }
                          >
                            Buat Akun Portal
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </Kerangka>
  );
}
