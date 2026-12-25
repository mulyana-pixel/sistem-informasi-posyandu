'use client';

// Layar Kunjungan dan Penimbangan untuk kader (FR-KUNJ-01, FR-KUNJ-02,
// FR-KUNJ-03, FR-TIMBANG-01, FR-TIMBANG-02).
//
// Endpoint backend (backend/core/kunjungan.go, fitur inti untuk kader
// dan bidan/admin):
//   GET  /api/activities/{id}/visits     -> { visits: [...] }
//   POST /api/activities/{id}/check-ins  -> isi { childId }
//   POST /api/visits/{id}/measurement    -> isi { weightKg, heightCm }
// Tiap kunjungan berisi id, childId, checkedIn, dan penimbangan
// (measurement.weightKg/heightCm) bila sudah ditimbang. Jawaban 404 di
// sini berarti kegiatan, balita, atau kunjungan tidak ditemukan, bukan
// backend belum tersedia.
//
// Jumlah berencana hadir tidak ada di data kunjungan; angka aslinya
// diambil dari plannedCount pada GET /api/reports/activities
// (backend/core/laporan.go, boleh diakses kader) untuk kegiatan yang
// dipilih, dan ditampilkan terpisah dari kehadiran resmi (FR-KUNJ-03).

import Kerangka from '../shared/Kerangka';
import { useCallback, useEffect, useMemo, useState } from 'react';

const KUNCI_TOKEN = 'posyandu_token';
const KUNCI_PENGGUNA = 'posyandu_pengguna';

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

// Menyeragamkan bentuk kunjungan dari backend menjadi satu bentuk tetap.
function rapikanKunjungan(mentah) {
  const ukur = mentah.measurement || mentah.penimbangan || null;
  const berat = ukur?.weightKg ?? mentah.weightKg ?? null;
  const tinggi = ukur?.heightCm ?? mentah.heightCm ?? null;
  return {
    id: mentah.visitId ?? mentah.id ?? null,
    childId: mentah.childId ?? mentah.balitaId ?? null,
    // Baris kunjungan yang ada berarti balita sudah check-in, kecuali
    // backend menyatakan sebaliknya secara eksplisit.
    sudahCheckIn: mentah.checkedIn ?? mentah.sudahCheckIn ?? true,
    beratKg: berat,
    tinggiCm: tinggi,
    sudahDitimbang: berat != null && tinggi != null,
  };
}

export default function KunjunganPenimbangan({ namaProduk, fitur = {} }) {
  const [status, setStatus] = useState('memeriksa'); // memeriksa | diizinkan | terlarang | galat
  const [pengguna, setPengguna] = useState(null);
  const [galat, setGalat] = useState('');
  const [pesan, setPesan] = useState('');

  const [daftarKegiatan, setDaftarKegiatan] = useState([]);
  const [kegiatanId, setKegiatanId] = useState('');
  const [daftarBalita, setDaftarBalita] = useState([]);
  const [kunjunganPerBalita, setKunjunganPerBalita] = useState({});
  // null = belum diketahui, false = data kunjungan menjawab 404
  // (kegiatan tidak ditemukan).
  const [dataKunjunganAda, setDataKunjunganAda] = useState(null);
  // Jumlah berencana hadir kegiatan terpilih dari plannedCount laporan;
  // null = belum diketahui, ditampilkan sebagai "—", bukan nol palsu.
  const [jumlahBerencanaHadir, setJumlahBerencanaHadir] = useState(null);
  const [memuat, setMemuat] = useState(false);
  const [cari, setCari] = useState('');
  const [formTimbang, setFormTimbang] = useState({});
  const [memproses, setMemproses] = useState('');

  const muatKunjungan = useCallback(
    async (idKegiatan) => {
      if (!idKegiatan) return;
      // Rencana hadir diambil dari laporan kegiatan yang sama; gagalnya
      // laporan tidak menghalangi daftar kunjungan, angkanya jadi "—".
      const [hasil, laporan] = await Promise.all([
        ambil(`/api/activities/${idKegiatan}/visits`),
        fitur.konfirmasiKehadiran
          ? ambil('/api/reports/activities').catch(() => null)
          : Promise.resolve(null),
      ]);
      if (laporan?.ok) {
        const baris = (laporan.data.reports || []).find(
          (r) => String(r.activityId) === String(idKegiatan),
        );
        setJumlahBerencanaHadir(
          typeof baris?.plannedCount === 'number' ? baris.plannedCount : null,
        );
      } else {
        setJumlahBerencanaHadir(null);
      }
      if (hasil.status === 404) {
        setDataKunjunganAda(false);
        setKunjunganPerBalita({});
        return;
      }
      if (!hasil.ok) {
        setGalat(hasil.data.error || 'Daftar kunjungan tidak bisa dimuat.');
        return;
      }
      setDataKunjunganAda(true);
      const peta = {};
      for (const mentah of hasil.data.visits || hasil.data.kunjungan || []) {
        const k = rapikanKunjungan(mentah);
        if (k.childId != null) peta[k.childId] = k;
      }
      setKunjunganPerBalita(peta);
    },
    [fitur.konfirmasiKehadiran],
  );

  // Periksa sesi, lalu muat kegiatan dan balita dari endpoint yang sudah ada.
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
        if (!p || !(p.roles || []).includes('KADER')) {
          setStatus('terlarang');
          return;
        }
        localStorage.setItem(KUNCI_PENGGUNA, JSON.stringify(p));
        setStatus('diizinkan');
        setMemuat(true);

        const [kegiatan, balita] = await Promise.all([
          ambil('/api/activities'),
          ambil('/api/children'),
        ]);
        if (batal) return;
        if (!kegiatan.ok) throw new Error(kegiatan.data.error || 'Daftar kegiatan tidak bisa dimuat.');
        if (!balita.ok) throw new Error(balita.data.error || 'Daftar balita tidak bisa dimuat.');

        const daftar = kegiatan.data.activities || [];
        setDaftarKegiatan(daftar);
        setDaftarBalita(balita.data.children || balita.data.balita || []);
        // Pilihan awal: kegiatan mendatang terdekat, atau kegiatan terakhir.
        const awal = daftar.find((k) => k.status === 'Akan datang') || daftar[daftar.length - 1];
        if (awal) setKegiatanId(String(awal.id));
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

  useEffect(() => {
    if (status === 'diizinkan' && kegiatanId) {
      setPesan('');
      muatKunjungan(kegiatanId).catch(() =>
        setGalat('Daftar kunjungan tidak bisa dimuat. Coba lagi.'),
      );
    }
  }, [status, kegiatanId, muatKunjungan]);

  const kegiatanTerpilih = daftarKegiatan.find((k) => String(k.id) === String(kegiatanId));

  const balitaTampil = useMemo(() => {
    const kata = cari.trim().toLowerCase();
    if (!kata) return daftarBalita;
    return daftarBalita.filter(
      (b) =>
        b.name.toLowerCase().includes(kata) ||
        (b.motherName || '').toLowerCase().includes(kata),
    );
  }, [daftarBalita, cari]);

  const ringkasan = useMemo(() => {
    const kunjungan = Object.values(kunjunganPerBalita);
    return {
      totalBalita: daftarBalita.length,
      sudahCheckIn: kunjungan.filter((k) => k.sudahCheckIn).length,
      sudahDitimbang: kunjungan.filter((k) => k.sudahDitimbang).length,
    };
  }, [daftarBalita, kunjunganPerBalita]);

  async function checkIn(balita) {
    setGalat('');
    setPesan('');
    setMemproses(`checkin-${balita.id}`);
    try {
      const hasil = await ambil(`/api/activities/${kegiatanId}/check-ins`, {
        method: 'POST',
        body: JSON.stringify({ childId: balita.id }),
      });
      if (hasil.status === 404) {
        setDataKunjunganAda(false);
        setGalat('Check-in belum bisa dicatat: kegiatan atau balita tidak ditemukan.');
        return;
      }
      if (!hasil.ok) {
        setGalat(hasil.data.error || `Check-in ${balita.name} gagal. Coba lagi.`);
        return;
      }
      setPesan(`${balita.name} sudah check-in.`);
      await muatKunjungan(kegiatanId);
    } catch {
      setGalat('Backend tidak bisa dihubungi. Coba lagi.');
    } finally {
      setMemproses('');
    }
  }

  async function simpanPenimbangan(balita, kunjungan) {
    const isian = formTimbang[balita.id] || {};
    const berat = Number(String(isian.berat || '').replace(',', '.'));
    const tinggi = Number(String(isian.tinggi || '').replace(',', '.'));
    setGalat('');
    setPesan('');
    // FR-TIMBANG-01: berat dan tinggi harus lebih besar dari nol.
    if (!berat || berat <= 0 || !tinggi || tinggi <= 0) {
      setGalat(`Berat dan tinggi badan ${balita.name} harus diisi angka lebih besar dari nol.`);
      return;
    }
    if (!kunjungan?.id) {
      setGalat(`Kunjungan ${balita.name} belum mempunyai nomor kunjungan.`);
      return;
    }
    setMemproses(`timbang-${balita.id}`);
    try {
      const hasil = await ambil(`/api/visits/${kunjungan.id}/measurement`, {
        method: 'POST',
        body: JSON.stringify({ weightKg: berat, heightCm: tinggi }),
      });
      if (hasil.status === 404) {
        setDataKunjunganAda(false);
        setGalat('Hasil timbang belum bisa dicatat: kunjungan tidak ditemukan.');
        return;
      }
      if (!hasil.ok) {
        setGalat(hasil.data.error || `Penimbangan ${balita.name} gagal disimpan. Coba lagi.`);
        return;
      }
      setPesan(`Penimbangan ${balita.name} tersimpan: ${berat} kg, ${tinggi} cm.`);
      setFormTimbang((f) => ({ ...f, [balita.id]: { berat: '', tinggi: '' } }));
      await muatKunjungan(kegiatanId);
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
          <h1>Kunjungan &amp; Penimbangan</h1>
          <p className="sub">Memeriksa sesi…</p>
        </section>
      </main>
    );
  }

  if (status === 'terlarang' || status === 'galat') {
    return (
      <main className="login-page">
        <section className="login-card">
          <h1>{status === 'terlarang' ? 'Akses ditolak' : 'Kunjungan & Penimbangan'}</h1>
          <p className="sub">
            {status === 'terlarang'
              ? 'Halaman ini hanya dapat dibuka oleh pengguna dengan peran Kader.'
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

  return (
    <Kerangka namaProduk={namaProduk} fitur={fitur} aktif="/kunjungan" pengguna={pengguna} onKeluar={keluar}>
      <header className="dashboard-header">
        <div>
          <h1>Kunjungan &amp; Penimbangan</h1>
          <p className="sub">
            {namaProduk} · masuk sebagai {pengguna?.name} (Kader)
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
      {dataKunjunganAda === false && (
        <p className="peringatan" role="status">
          Data kunjungan kegiatan ini tidak ditemukan, jadi status check-in dan penimbangan
          belum bisa ditampilkan atau dicatat. Coba pilih kegiatan lain; daftar kegiatan dan
          balita di bawah ini sudah diambil langsung dari backend.
        </p>
      )}

      <section className="panel kunjungan-pilih">
        <label htmlFor="kegiatan">Kegiatan</label>
        {daftarKegiatan.length === 0 ? (
          <p className="sub kunjungan-kosong">
            {memuat ? 'Memuat daftar kegiatan…' : 'Belum ada jadwal kegiatan. Buat jadwal terlebih dahulu.'}
          </p>
        ) : (
          <>
            <select
              id="kegiatan"
              value={kegiatanId}
              onChange={(e) => setKegiatanId(e.target.value)}
            >
              {daftarKegiatan.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.title} — {tanggalIndonesia(k.date)} ({k.status})
                </option>
              ))}
            </select>
            {kegiatanTerpilih && (
              <p className="sub kunjungan-detail">
                {tanggalIndonesia(kegiatanTerpilih.date)}, pukul {kegiatanTerpilih.startTime}–
                {kegiatanTerpilih.endTime}
                {kegiatanTerpilih.location ? `, di ${kegiatanTerpilih.location}` : ''} ·{' '}
                {kegiatanTerpilih.status}
              </p>
            )}
          </>
        )}
      </section>

      <section className="ringkasan-grid" aria-label="Ringkasan kunjungan">
        <div className="ringkasan-card">
          <span>Balita terdaftar</span>
          <strong>{ringkasan.totalBalita}</strong>
        </div>
        <div className="ringkasan-card">
          <span>Sudah check-in resmi</span>
          <strong>{dataKunjunganAda ? ringkasan.sudahCheckIn : '—'}</strong>
        </div>
        <div className="ringkasan-card">
          <span>Sudah ditimbang</span>
          <strong>{dataKunjunganAda ? ringkasan.sudahDitimbang : '—'}</strong>
        </div>
        {fitur.konfirmasiKehadiran && (
          <div className="ringkasan-card">
            <span>Berencana hadir (bukan kehadiran resmi)</span>
            <strong>{jumlahBerencanaHadir ?? '—'}</strong>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-kepala kunjungan-kepala-daftar">
          <h2>Daftar balita</h2>
          <input
            type="search"
            className="kunjungan-cari"
            placeholder="Cari nama balita atau ibu…"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            aria-label="Cari nama balita atau ibu"
          />
        </div>

        {memuat ? (
          <div className="kosong">
            <p>Memuat daftar balita…</p>
          </div>
        ) : balitaTampil.length === 0 ? (
          <div className="kosong">
            <p>
              {daftarBalita.length === 0
                ? 'Belum ada data balita.'
                : 'Tidak ada balita yang cocok dengan pencarian.'}
            </p>
          </div>
        ) : (
          <ul className="daftar-kunjungan">
            {balitaTampil.map((balita) => {
              const kunjungan = kunjunganPerBalita[balita.id];
              const isian = formTimbang[balita.id] || { berat: '', tinggi: '' };
              return (
                <li className="baris-kunjungan" key={balita.id}>
                  <div className="baris-kunjungan-info">
                    <strong>{balita.name}</strong>
                    <span>
                      Ibu {balita.motherName} · lahir {tanggalIndonesia(balita.birthDate)} ·{' '}
                      {balita.sex === 'PEREMPUAN' ? 'Perempuan' : 'Laki-laki'}
                    </span>
                    <span className="status-baris">
                      {dataKunjunganAda === false ? (
                        <span className="lencana lencana-menunggu">Data kunjungan tidak ditemukan</span>
                      ) : (
                        <>
                          <span
                            className={`lencana ${kunjungan?.sudahCheckIn ? 'lencana-selesai' : 'lencana-belum'}`}
                          >
                            {kunjungan?.sudahCheckIn ? 'Sudah check-in' : 'Belum check-in'}
                          </span>
                          <span
                            className={`lencana ${kunjungan?.sudahDitimbang ? 'lencana-selesai' : 'lencana-belum'}`}
                          >
                            {kunjungan?.sudahDitimbang
                              ? `Sudah ditimbang: ${kunjungan.beratKg} kg, ${kunjungan.tinggiCm} cm`
                              : 'Belum ditimbang'}
                          </span>
                        </>
                      )}
                    </span>
                  </div>

                  <div className="baris-kunjungan-aksi">
                    {!kunjungan?.sudahCheckIn && (
                      <button
                        type="button"
                        className="tombol tombol-utama kunjungan-tombol"
                        disabled={!dataKunjunganAda || !kegiatanId || memproses !== ''}
                        onClick={() => checkIn(balita)}
                      >
                        {memproses === `checkin-${balita.id}` ? 'Memproses…' : 'Check-in'}
                      </button>
                    )}
                    {kunjungan?.sudahCheckIn && !kunjungan?.sudahDitimbang && (
                      <form
                        className="form-timbang"
                        onSubmit={(e) => {
                          e.preventDefault();
                          simpanPenimbangan(balita, kunjungan);
                        }}
                      >
                        <label>
                          Berat (kg)
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.1"
                            min="0"
                            value={isian.berat}
                            onChange={(e) =>
                              setFormTimbang((f) => ({
                                ...f,
                                [balita.id]: { ...isian, berat: e.target.value },
                              }))
                            }
                          />
                        </label>
                        <label>
                          Tinggi (cm)
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.1"
                            min="0"
                            value={isian.tinggi}
                            onChange={(e) =>
                              setFormTimbang((f) => ({
                                ...f,
                                [balita.id]: { ...isian, tinggi: e.target.value },
                              }))
                            }
                          />
                        </label>
                        <button
                          type="submit"
                          className="tombol tombol-utama kunjungan-tombol"
                          disabled={memproses !== ''}
                        >
                          {memproses === `timbang-${balita.id}` ? 'Menyimpan…' : 'Simpan timbangan'}
                        </button>
                      </form>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </Kerangka>
  );
}
