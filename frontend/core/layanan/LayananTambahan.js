'use client';

// Layar Layanan Tambahan untuk kader dan bidan/admin: pencatatan dan
// riwayat imunisasi (FR-IMUN-01, FR-IMUN-02), vitamin/PMT (FR-VIT-01,
// FR-VIT-02), serta materi penyuluhan (FR-SULUH-01, FR-SULUH-02).
//
// Endpoint backend (backend/core/layanan.go, hanya ada bila fiturnya
// aktif pada konfigurasi produk):
//   GET  /api/immunizations[?childId=]  -> { immunizations: [...] }
//   POST /api/immunizations             -> isi { childId, vaccine, dose, givenAt }
//   GET  /api/supplements[?childId=]    -> { supplements: [...] }
//   POST /api/supplements               -> isi { childId, type, item, givenAt }
//   GET  /api/counseling-materials      -> { materials: [...] }
//   POST /api/counseling-materials      -> isi { activityId?, title, summary }
//
// Respons POST imunisasi/vitamin tidak membawa childName, jadi daftar
// selalu dimuat ulang (GET) setelah simpan berhasil. Jawaban 404 di sini
// berarti fiturnya tidak aktif untuk produk ini atau datanya tidak
// ditemukan, bukan backend belum tersedia.

import Kerangka from '../shared/Kerangka';
import { useCallback, useEffect, useState } from 'react';

const KUNCI_TOKEN = 'posyandu_token';
const KUNCI_PENGGUNA = 'posyandu_pengguna';
const PERAN_DIIZINKAN = ['KADER', 'BIDAN_ADMIN'];
const LABEL_PERAN = { KADER: 'Kader', BIDAN_ADMIN: 'Bidan/Admin', IBU: 'Ibu' };

async function ambil(path, opsi = {}) {
  const res = await fetch(path, {
    ...opsi,
    headers: {
      Authorization: `Bearer ${localStorage.getItem(KUNCI_TOKEN)}`,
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

export default function LayananTambahan({ namaProduk, fitur = {} }) {
  const [status, setStatus] = useState('memeriksa'); // memeriksa | diizinkan | terlarang | galat
  const [pengguna, setPengguna] = useState(null);
  const [galat, setGalat] = useState('');
  const [pesan, setPesan] = useState('');
  const [memuat, setMemuat] = useState(false);
  const [memproses, setMemproses] = useState('');

  const [daftarBalita, setDaftarBalita] = useState([]);
  const [daftarKegiatan, setDaftarKegiatan] = useState([]);

  const [daftarImunisasi, setDaftarImunisasi] = useState([]);
  const [imunisasiTidakAktif, setImunisasiTidakAktif] = useState(false);
  const [saringImunisasi, setSaringImunisasi] = useState('');
  const [formImunisasi, setFormImunisasi] = useState({
    childId: '',
    vaccine: '',
    dose: '',
    givenAt: hariIni(),
  });

  const [daftarVitamin, setDaftarVitamin] = useState([]);
  const [vitaminTidakAktif, setVitaminTidakAktif] = useState(false);
  const [saringVitamin, setSaringVitamin] = useState('');
  const [formVitamin, setFormVitamin] = useState({
    childId: '',
    type: '',
    item: '',
    givenAt: hariIni(),
  });

  const [daftarMateri, setDaftarMateri] = useState([]);
  const [penyuluhanTidakAktif, setPenyuluhanTidakAktif] = useState(false);
  const [formMateri, setFormMateri] = useState({ activityId: '', title: '', summary: '' });

  const muatImunisasi = useCallback(async (childId = '') => {
    const hasil = await ambil(`/api/immunizations${childId ? `?childId=${childId}` : ''}`);
    if (hasil.status === 404) {
      setImunisasiTidakAktif(true);
      setDaftarImunisasi([]);
      return;
    }
    if (!hasil.ok) throw new Error(hasil.data.error || 'Riwayat imunisasi tidak bisa dimuat.');
    setImunisasiTidakAktif(false);
    setDaftarImunisasi(hasil.data.immunizations || []);
  }, []);

  const muatVitamin = useCallback(async (childId = '') => {
    const hasil = await ambil(`/api/supplements${childId ? `?childId=${childId}` : ''}`);
    if (hasil.status === 404) {
      setVitaminTidakAktif(true);
      setDaftarVitamin([]);
      return;
    }
    if (!hasil.ok) throw new Error(hasil.data.error || 'Riwayat vitamin/PMT tidak bisa dimuat.');
    setVitaminTidakAktif(false);
    setDaftarVitamin(hasil.data.supplements || []);
  }, []);

  const muatMateri = useCallback(async () => {
    const hasil = await ambil('/api/counseling-materials');
    if (hasil.status === 404) {
      setPenyuluhanTidakAktif(true);
      setDaftarMateri([]);
      return;
    }
    if (!hasil.ok) throw new Error(hasil.data.error || 'Materi penyuluhan tidak bisa dimuat.');
    setPenyuluhanTidakAktif(false);
    setDaftarMateri(hasil.data.materials || []);
  }, []);

  // Periksa sesi, lalu muat balita, kegiatan, dan riwayat tiap fitur aktif.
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

        const tugas = [ambil('/api/children'), ambil('/api/activities')];
        if (fitur.imunisasi) tugas.push(muatImunisasi());
        if (fitur.vitaminDanPmt) tugas.push(muatVitamin());
        if (fitur.penyuluhan) tugas.push(muatMateri());
        const [balita, kegiatan] = await Promise.all(tugas);
        if (batal) return;
        if (!balita.ok) throw new Error(balita.data.error || 'Daftar balita tidak bisa dimuat.');
        if (!kegiatan.ok) throw new Error(kegiatan.data.error || 'Daftar kegiatan tidak bisa dimuat.');
        setDaftarBalita(balita.data.children || balita.data.balita || []);
        setDaftarKegiatan(kegiatan.data.activities || []);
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
    // fitur berasal dari konfigurasi server dan tidak berubah selama halaman dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [muatImunisasi, muatVitamin, muatMateri]);

  function namaBalita(childId) {
    return daftarBalita.find((b) => String(b.id) === String(childId))?.name || 'Balita';
  }

  function judulKegiatan(activityId) {
    if (!activityId) return '';
    const k = daftarKegiatan.find((item) => String(item.id) === String(activityId));
    return k ? `${k.title} — ${tanggalIndonesia(k.date)}` : '';
  }

  async function simpanImunisasi(e) {
    e.preventDefault();
    setGalat('');
    setPesan('');
    if (!formImunisasi.childId || !formImunisasi.vaccine.trim() || !formImunisasi.givenAt) {
      setGalat('Balita, nama vaksin, dan tanggal pemberian imunisasi wajib diisi.');
      return;
    }
    setMemproses('imunisasi');
    try {
      const hasil = await ambil('/api/immunizations', {
        method: 'POST',
        body: JSON.stringify({
          childId: Number(formImunisasi.childId),
          vaccine: formImunisasi.vaccine.trim(),
          dose: formImunisasi.dose.trim(),
          givenAt: formImunisasi.givenAt,
        }),
      });
      if (hasil.status === 404) {
        setGalat('Imunisasi tidak bisa dicatat: fitur imunisasi tidak aktif atau balita tidak ditemukan.');
        return;
      }
      if (!hasil.ok) {
        setGalat(hasil.data.error || 'Imunisasi gagal dicatat. Coba lagi.');
        return;
      }
      setPesan(`Imunisasi ${formImunisasi.vaccine.trim()} untuk ${namaBalita(formImunisasi.childId)} tercatat.`);
      setFormImunisasi({ childId: '', vaccine: '', dose: '', givenAt: hariIni() });
      // Respons POST tidak membawa childName: muat ulang daftarnya.
      await muatImunisasi(saringImunisasi);
    } catch {
      setGalat('Backend tidak bisa dihubungi. Coba lagi.');
    } finally {
      setMemproses('');
    }
  }

  async function simpanVitamin(e) {
    e.preventDefault();
    setGalat('');
    setPesan('');
    if (
      !formVitamin.childId ||
      !formVitamin.type.trim() ||
      !formVitamin.item.trim() ||
      !formVitamin.givenAt
    ) {
      setGalat('Balita, jenis, nama pemberian, dan tanggal vitamin/PMT wajib diisi.');
      return;
    }
    setMemproses('vitamin');
    try {
      const hasil = await ambil('/api/supplements', {
        method: 'POST',
        body: JSON.stringify({
          childId: Number(formVitamin.childId),
          type: formVitamin.type.trim(),
          item: formVitamin.item.trim(),
          givenAt: formVitamin.givenAt,
        }),
      });
      if (hasil.status === 404) {
        setGalat('Vitamin/PMT tidak bisa dicatat: fitur vitamin/PMT tidak aktif atau balita tidak ditemukan.');
        return;
      }
      if (!hasil.ok) {
        setGalat(hasil.data.error || 'Vitamin/PMT gagal dicatat. Coba lagi.');
        return;
      }
      setPesan(`Pemberian ${formVitamin.item.trim()} untuk ${namaBalita(formVitamin.childId)} tercatat.`);
      setFormVitamin({ childId: '', type: '', item: '', givenAt: hariIni() });
      // Respons POST tidak membawa childName: muat ulang daftarnya.
      await muatVitamin(saringVitamin);
    } catch {
      setGalat('Backend tidak bisa dihubungi. Coba lagi.');
    } finally {
      setMemproses('');
    }
  }

  async function simpanMateri(e) {
    e.preventDefault();
    setGalat('');
    setPesan('');
    if (!formMateri.title.trim()) {
      setGalat('Judul materi penyuluhan wajib diisi.');
      return;
    }
    setMemproses('penyuluhan');
    try {
      const isi = { title: formMateri.title.trim(), summary: formMateri.summary.trim() };
      if (formMateri.activityId) isi.activityId = Number(formMateri.activityId);
      const hasil = await ambil('/api/counseling-materials', {
        method: 'POST',
        body: JSON.stringify(isi),
      });
      if (hasil.status === 404) {
        setGalat('Materi tidak bisa ditambah: fitur penyuluhan tidak aktif atau data tidak ditemukan.');
        return;
      }
      if (!hasil.ok) {
        setGalat(hasil.data.error || 'Materi penyuluhan gagal ditambah. Coba lagi.');
        return;
      }
      setPesan(`Materi penyuluhan “${formMateri.title.trim()}” ditambahkan.`);
      setFormMateri({ activityId: '', title: '', summary: '' });
      await muatMateri();
    } catch {
      setGalat('Backend tidak bisa dihubungi. Coba lagi.');
    } finally {
      setMemproses('');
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
          <h1>Imunisasi, Vitamin/PMT &amp; Penyuluhan</h1>
          <p className="sub">Memeriksa sesi…</p>
        </section>
      </main>
    );
  }

  if (status === 'terlarang' || status === 'galat') {
    return (
      <main className="login-page">
        <section className="login-card">
          <h1>{status === 'terlarang' ? 'Akses ditolak' : 'Imunisasi, Vitamin/PMT & Penyuluhan'}</h1>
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
  const adaFiturAktif = fitur.imunisasi || fitur.vitaminDanPmt || fitur.penyuluhan;

  const pilihanBalita = (
    <>
      <option value="">Pilih balita…</option>
      {daftarBalita.map((b) => (
        <option key={b.id} value={b.id}>
          {b.name} (Ibu {b.motherName})
        </option>
      ))}
    </>
  );

  return (
    <Kerangka namaProduk={namaProduk} fitur={fitur} aktif="/layanan" pengguna={pengguna} onKeluar={keluar}>
      <header className="dashboard-header">
        <div>
          <h1>Imunisasi, Vitamin/PMT &amp; Penyuluhan</h1>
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
      {!adaFiturAktif && (
        <p className="peringatan" role="status">
          Fitur imunisasi, vitamin/PMT, dan penyuluhan tidak aktif untuk produk ini, jadi belum
          ada yang bisa dicatat di halaman ini.
        </p>
      )}

      <section className="ringkasan-grid" aria-label="Ringkasan layanan tambahan">
        {fitur.imunisasi && (
          <div className="ringkasan-card">
            <span>Catatan imunisasi{saringImunisasi ? ' (tersaring)' : ''}</span>
            <strong>{imunisasiTidakAktif ? '—' : daftarImunisasi.length}</strong>
          </div>
        )}
        {fitur.vitaminDanPmt && (
          <div className="ringkasan-card">
            <span>Catatan vitamin/PMT{saringVitamin ? ' (tersaring)' : ''}</span>
            <strong>{vitaminTidakAktif ? '—' : daftarVitamin.length}</strong>
          </div>
        )}
        {fitur.penyuluhan && (
          <div className="ringkasan-card">
            <span>Materi penyuluhan</span>
            <strong>{penyuluhanTidakAktif ? '—' : daftarMateri.length}</strong>
          </div>
        )}
      </section>

      {fitur.imunisasi && (
        <section className="panel layanan-panel" id="imunisasi">
          <div className="panel-kepala kunjungan-kepala-daftar">
            <h2>Imunisasi</h2>
            <label className="laporan-saring">
              Riwayat balita
              <select
                className="kunjungan-cari layanan-saring"
                value={saringImunisasi}
                onChange={(e) => {
                  setSaringImunisasi(e.target.value);
                  muatImunisasi(e.target.value).catch(() =>
                    setGalat('Riwayat imunisasi tidak bisa dimuat. Coba lagi.'),
                  );
                }}
              >
                <option value="">Semua balita</option>
                {daftarBalita.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {imunisasiTidakAktif ? (
            <p className="peringatan" role="status">
              Fitur imunisasi tidak aktif atau data tidak ditemukan, jadi pencatatan imunisasi
              belum bisa dilakukan.
            </p>
          ) : (
            <>
              <form className="layanan-form" onSubmit={simpanImunisasi}>
                <label>
                  Balita
                  <select
                    value={formImunisasi.childId}
                    onChange={(e) => setFormImunisasi({ ...formImunisasi, childId: e.target.value })}
                    required
                  >
                    {pilihanBalita}
                  </select>
                </label>
                <label>
                  Nama vaksin
                  <input
                    type="text"
                    placeholder="mis. Campak"
                    value={formImunisasi.vaccine}
                    onChange={(e) => setFormImunisasi({ ...formImunisasi, vaccine: e.target.value })}
                    required
                  />
                </label>
                <label>
                  Dosis (boleh kosong)
                  <input
                    type="text"
                    placeholder="mis. Dosis 1"
                    value={formImunisasi.dose}
                    onChange={(e) => setFormImunisasi({ ...formImunisasi, dose: e.target.value })}
                  />
                </label>
                <label>
                  Tanggal pemberian
                  <input
                    type="date"
                    value={formImunisasi.givenAt}
                    onChange={(e) => setFormImunisasi({ ...formImunisasi, givenAt: e.target.value })}
                    required
                  />
                </label>
                <button
                  type="submit"
                  className="tombol tombol-utama kunjungan-tombol"
                  disabled={memproses !== ''}
                >
                  {memproses === 'imunisasi' ? 'Menyimpan…' : 'Catat imunisasi'}
                </button>
              </form>

              {memuat ? (
                <div className="kosong">
                  <p>Memuat riwayat imunisasi…</p>
                </div>
              ) : daftarImunisasi.length === 0 ? (
                <div className="kosong">
                  <p>
                    {saringImunisasi
                      ? 'Belum ada catatan imunisasi untuk balita tersebut.'
                      : 'Belum ada catatan imunisasi.'}
                  </p>
                </div>
              ) : (
                <ul className="daftar-kunjungan">
                  {daftarImunisasi.map((i) => (
                    <li className="baris-kunjungan" key={i.id}>
                      <div className="baris-kunjungan-info">
                        <strong>
                          {i.vaccine}
                          {i.dose ? ` — ${i.dose}` : ''}
                        </strong>
                        <span>
                          {i.childName || namaBalita(i.childId)} · {tanggalIndonesia(i.givenAt)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      )}

      {fitur.vitaminDanPmt && (
        <section className="panel layanan-panel" id="vitamin-pmt">
          <div className="panel-kepala kunjungan-kepala-daftar">
            <h2>Vitamin / PMT</h2>
            <label className="laporan-saring">
              Riwayat balita
              <select
                className="kunjungan-cari layanan-saring"
                value={saringVitamin}
                onChange={(e) => {
                  setSaringVitamin(e.target.value);
                  muatVitamin(e.target.value).catch(() =>
                    setGalat('Riwayat vitamin/PMT tidak bisa dimuat. Coba lagi.'),
                  );
                }}
              >
                <option value="">Semua balita</option>
                {daftarBalita.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {vitaminTidakAktif ? (
            <p className="peringatan" role="status">
              Fitur vitamin/PMT tidak aktif atau data tidak ditemukan, jadi pencatatan vitamin/PMT
              belum bisa dilakukan.
            </p>
          ) : (
            <>
              <form className="layanan-form" onSubmit={simpanVitamin}>
                <label>
                  Balita
                  <select
                    value={formVitamin.childId}
                    onChange={(e) => setFormVitamin({ ...formVitamin, childId: e.target.value })}
                    required
                  >
                    {pilihanBalita}
                  </select>
                </label>
                <label>
                  Jenis
                  <input
                    type="text"
                    placeholder="mis. Vitamin A atau PMT"
                    value={formVitamin.type}
                    onChange={(e) => setFormVitamin({ ...formVitamin, type: e.target.value })}
                    required
                  />
                </label>
                <label>
                  Nama pemberian
                  <input
                    type="text"
                    placeholder="mis. Kapsul biru 100.000 IU"
                    value={formVitamin.item}
                    onChange={(e) => setFormVitamin({ ...formVitamin, item: e.target.value })}
                    required
                  />
                </label>
                <label>
                  Tanggal pemberian
                  <input
                    type="date"
                    value={formVitamin.givenAt}
                    onChange={(e) => setFormVitamin({ ...formVitamin, givenAt: e.target.value })}
                    required
                  />
                </label>
                <button
                  type="submit"
                  className="tombol tombol-utama kunjungan-tombol"
                  disabled={memproses !== ''}
                >
                  {memproses === 'vitamin' ? 'Menyimpan…' : 'Catat vitamin/PMT'}
                </button>
              </form>

              {memuat ? (
                <div className="kosong">
                  <p>Memuat riwayat vitamin/PMT…</p>
                </div>
              ) : daftarVitamin.length === 0 ? (
                <div className="kosong">
                  <p>
                    {saringVitamin
                      ? 'Belum ada catatan vitamin/PMT untuk balita tersebut.'
                      : 'Belum ada catatan vitamin/PMT.'}
                  </p>
                </div>
              ) : (
                <ul className="daftar-kunjungan">
                  {daftarVitamin.map((v) => (
                    <li className="baris-kunjungan" key={v.id}>
                      <div className="baris-kunjungan-info">
                        <strong>
                          {v.type} — {v.item}
                        </strong>
                        <span>
                          {v.childName || namaBalita(v.childId)} · {tanggalIndonesia(v.givenAt)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      )}

      {fitur.penyuluhan && (
        <section className="panel layanan-panel" id="penyuluhan">
          <div className="panel-kepala">
            <h2>Materi Penyuluhan</h2>
          </div>

          {penyuluhanTidakAktif ? (
            <p className="peringatan" role="status">
              Fitur penyuluhan tidak aktif atau data tidak ditemukan, jadi materi penyuluhan belum
              bisa ditambah atau ditampilkan.
            </p>
          ) : (
            <>
              <form className="layanan-form" onSubmit={simpanMateri}>
                <label>
                  Judul materi
                  <input
                    type="text"
                    placeholder="mis. Gizi seimbang untuk balita"
                    value={formMateri.title}
                    onChange={(e) => setFormMateri({ ...formMateri, title: e.target.value })}
                    required
                  />
                </label>
                <label>
                  Ringkasan (boleh kosong)
                  <input
                    type="text"
                    placeholder="Ringkasan singkat materi"
                    value={formMateri.summary}
                    onChange={(e) => setFormMateri({ ...formMateri, summary: e.target.value })}
                  />
                </label>
                <label>
                  Kegiatan terkait (boleh kosong)
                  <select
                    value={formMateri.activityId}
                    onChange={(e) => setFormMateri({ ...formMateri, activityId: e.target.value })}
                  >
                    <option value="">Tidak terkait kegiatan</option>
                    {daftarKegiatan.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.title} — {tanggalIndonesia(k.date)}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="submit"
                  className="tombol tombol-utama kunjungan-tombol"
                  disabled={memproses !== ''}
                >
                  {memproses === 'penyuluhan' ? 'Menyimpan…' : 'Tambah materi'}
                </button>
              </form>

              {memuat ? (
                <div className="kosong">
                  <p>Memuat materi penyuluhan…</p>
                </div>
              ) : daftarMateri.length === 0 ? (
                <div className="kosong">
                  <p>Belum ada materi penyuluhan.</p>
                </div>
              ) : (
                <ul className="daftar-kunjungan">
                  {daftarMateri.map((m) => (
                    <li className="baris-kunjungan" key={m.id}>
                      <div className="baris-kunjungan-info">
                        <strong>{m.title}</strong>
                        {m.summary && <span>{m.summary}</span>}
                        {judulKegiatan(m.activityId) && (
                          <span>Kegiatan: {judulKegiatan(m.activityId)}</span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      )}
    </Kerangka>
  );
}
