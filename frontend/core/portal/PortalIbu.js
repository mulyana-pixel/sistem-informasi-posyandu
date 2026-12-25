'use client';

// Layar Portal Ibu (FR-PORTAL-01 sampai FR-PORTAL-03) dan Konfirmasi
// Kehadiran (FR-KONF-01 sampai FR-KONF-03). Ibu hanya melihat jadwal
// kegiatan berikutnya dan data anaknya sendiri, bersifat lihat-saja,
// kecuali menyatakan berencana hadir atau batal untuk kegiatan
// berikutnya. Rencana hadir bukan kehadiran resmi: kehadiran resmi
// hanya dari check-in kader (FR-KONF-03).
//
// Endpoint backend (backend/core/portal.go dan ringkasan.go, hanya ada
// bila fiturnya aktif pada konfigurasi produk, hanya peran IBU):
//   GET /api/portal/me
//     -> { portal: { motherName, nextActivity, children,
//                    immunizations?, materials? } }
//        children[]: { id, name, birthDate, sex, lastMeasurement?,
//                      confirmation? } dengan confirmation
//                      BERENCANA_HADIR, BATAL, atau kosong bila ibu
//                      belum menyatakan apa pun untuk kegiatan itu.
//        immunizations hanya ada bila fitur imunisasi aktif dan
//        materials hanya bila fitur penyuluhan aktif (FR-PORTAL-02).
//   PUT /api/portal/activities/{id}/confirmation
//     -> isi { childId, status } dengan status BERENCANA_HADIR atau
//        BATAL; jawaban { activityId, childId, status }.
//   GET /api/children/{id}/growth (dari fitur Grafik Pertumbuhan)
//     -> { child, points: [{ date, weightKg, heightCm }] } untuk anak
//        milik ibu yang login.
//
// Jawaban 404 di sini berarti fiturnya tidak aktif untuk produk ini
// atau datanya tidak ditemukan, bukan backend belum tersedia. Akun
// IBU yang belum terhubung ke data ibu dijawab 403 oleh backend.

import { useEffect, useState } from 'react';
import GrafikPertumbuhan from '../../features/grafik-pertumbuhan/GrafikPertumbuhan';

const KUNCI_TOKEN = 'posyandu_token';
const KUNCI_PENGGUNA = 'posyandu_pengguna';
const LABEL_JENIS_KELAMIN = { LAKI_LAKI: 'Laki-laki', PEREMPUAN: 'Perempuan' };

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

// Umur balita dari tanggal lahir, mis. "2 tahun 3 bulan" atau "8 bulan".
function umurBalita(iso) {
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

export default function PortalIbu({ namaProduk, fitur = {} }) {
  const [status, setStatus] = useState('memeriksa'); // memeriksa | diizinkan | terlarang | galat
  const [pengguna, setPengguna] = useState(null);
  const [portal, setPortal] = useState(null);
  const [portalTidakAktif, setPortalTidakAktif] = useState(false);
  const [galat, setGalat] = useState('');
  const [pesan, setPesan] = useState('');
  const [memuat, setMemuat] = useState(false);
  const [memproses, setMemproses] = useState('');
  const [anakGrafikId, setAnakGrafikId] = useState(null);

  // Periksa sesi, lalu muat data portal ibu yang login.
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
        if (!p || !(p.roles || []).includes('IBU')) {
          setStatus('terlarang');
          return;
        }
        localStorage.setItem(KUNCI_PENGGUNA, JSON.stringify(p));
        setStatus('diizinkan');
        if (!fitur.portalIbu) return;
        setMemuat(true);

        const hasil = await ambil('/api/portal/me');
        if (batal) return;
        if (hasil.status === 404) {
          setPortalTidakAktif(true);
          return;
        }
        if (hasil.status === 403) {
          throw new Error(
            hasil.data.error ||
              'Akun ini tidak terhubung ke data ibu. Hubungi kader Posyandu.',
          );
        }
        if (!hasil.ok) throw new Error(hasil.data.error || 'Data Portal Ibu tidak bisa dimuat.');
        setPortal(hasil.data.portal || null);
      } catch (e) {
        if (!batal) {
          setGalat(e.message || 'Backend tidak bisa dihubungi. Coba muat ulang halaman.');
          setStatus((s) => (s === 'diizinkan' && portal ? s : 'galat'));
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
  }, []);

  async function konfirmasi(anak, statusBaru) {
    const kegiatan = portal?.nextActivity;
    if (!kegiatan) return;
    setGalat('');
    setPesan('');
    setMemproses(String(anak.id));
    try {
      const hasil = await ambil(`/api/portal/activities/${kegiatan.id}/confirmation`, {
        method: 'PUT',
        body: JSON.stringify({ childId: anak.id, status: statusBaru }),
      });
      if (hasil.status === 404) {
        setGalat(
          'Konfirmasi tidak bisa disimpan: fitur konfirmasi kehadiran tidak aktif atau kegiatan/anak tidak ditemukan.',
        );
        return;
      }
      if (!hasil.ok) {
        setGalat(hasil.data.error || 'Konfirmasi gagal disimpan. Coba lagi.');
        return;
      }
      // Jawaban PUT membawa status tersimpan; perbarui kartu anak itu.
      setPortal((sebelum) => ({
        ...sebelum,
        children: (sebelum.children || []).map((a) =>
          a.id === anak.id ? { ...a, confirmation: hasil.data.status || statusBaru } : a,
        ),
      }));
      setPesan(
        statusBaru === 'BERENCANA_HADIR'
          ? `Rencana hadir ${anak.name} untuk ${kegiatan.title} tercatat. Sampai jumpa di Posyandu!`
          : `Rencana hadir ${anak.name} untuk ${kegiatan.title} dibatalkan.`,
      );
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
          <p className="eyebrow">{namaProduk}</p>
          <h1>Portal Ibu</h1>
          <p className="sub">Memeriksa sesi…</p>
        </section>
      </main>
    );
  }

  if (status === 'terlarang' || status === 'galat') {
    return (
      <main className="login-page">
        <section className="login-card">
          <h1>{status === 'terlarang' ? 'Akses ditolak' : 'Portal Ibu'}</h1>
          <p className="sub">
            {status === 'terlarang' ? 'Halaman ini hanya dapat dibuka oleh Ibu.' : galat}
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

  const kegiatan = portal?.nextActivity || null;
  const daftarAnak = portal?.children || [];
  const bisaKonfirmasi = Boolean(fitur.konfirmasiKehadiran && kegiatan);
  const anakGrafik =
    daftarAnak.find((a) => String(a.id) === String(anakGrafikId)) || daftarAnak[0] || null;

  return (
    <main className="portal-main">
      <header className="dashboard-header">
        <div>
          <h1>Portal Ibu</h1>
          <p className="sub">
            {namaProduk} · masuk sebagai {portal?.motherName || pengguna?.name} (Ibu)
          </p>
        </div>
        <div className="kunjungan-aksi-kepala">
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

      {!fitur.portalIbu || portalTidakAktif ? (
        <p className="peringatan" role="status">
          Fitur Portal Ibu tidak aktif untuk produk ini atau data ibu tidak ditemukan, jadi
          jadwal dan data anak belum bisa ditampilkan.
        </p>
      ) : memuat ? (
        <div className="kosong">
          <p>Memuat data Portal Ibu…</p>
        </div>
      ) : (
        <>
          <section className="panel portal-panel" aria-label="Kegiatan berikutnya">
            <div className="panel-kepala">
              <h2>Kegiatan Berikutnya</h2>
            </div>
            {kegiatan ? (
              <div className="baris-kunjungan-info">
                <strong>{kegiatan.title}</strong>
                <span>
                  {tanggalIndonesia(kegiatan.date)}
                  {kegiatan.startTime
                    ? ` · ${kegiatan.startTime}${kegiatan.endTime ? `–${kegiatan.endTime}` : ''}`
                    : ''}
                  {kegiatan.location ? ` · ${kegiatan.location}` : ''}
                </span>
                {kegiatan.status && (
                  <span className="status-baris">
                    <span className="lencana lencana-selesai">{kegiatan.status}</span>
                  </span>
                )}
              </div>
            ) : (
              <div className="kosong">
                <p>Belum ada kegiatan berikutnya yang terjadwal.</p>
              </div>
            )}
            {kegiatan && !fitur.konfirmasiKehadiran && (
              <p className="panel-catatan">
                Fitur konfirmasi kehadiran tidak aktif untuk produk ini, jadi rencana hadir belum
                bisa dinyatakan dari halaman ini.
              </p>
            )}
            {bisaKonfirmasi && (
              <p className="panel-catatan">
                Rencana hadir membantu kader menyiapkan kegiatan, tetapi bukan kehadiran resmi.
                Kehadiran resmi dicatat kader saat check-in di Posyandu.
              </p>
            )}
          </section>

          <section className="panel portal-panel" aria-label="Anak saya">
            <div className="panel-kepala">
              <h2>Anak Saya</h2>
            </div>
            {daftarAnak.length === 0 ? (
              <div className="kosong">
                <p>Belum ada data balita yang terhubung ke akun Ibu ini. Hubungi kader Posyandu.</p>
              </div>
            ) : (
              <ul className="daftar-kunjungan">
                {daftarAnak.map((anak) => {
                  const umur = umurBalita(anak.birthDate);
                  const berencana = anak.confirmation === 'BERENCANA_HADIR';
                  const batalHadir = anak.confirmation === 'BATAL';
                  return (
                    <li className="baris-kunjungan" key={anak.id}>
                      <div className="baris-kunjungan-info">
                        <strong>{anak.name}</strong>
                        <span>
                          {LABEL_JENIS_KELAMIN[anak.sex] || anak.sex} · lahir{' '}
                          {tanggalIndonesia(anak.birthDate)}
                          {umur ? ` · umur ${umur}` : ''}
                        </span>
                        <span>
                          {anak.lastMeasurement
                            ? `Penimbangan terakhir: ${anak.lastMeasurement.weightKg} kg · ${anak.lastMeasurement.heightCm} cm`
                            : 'Belum ada hasil penimbangan.'}
                        </span>
                        {kegiatan && (
                          <span className="status-baris">
                            {berencana ? (
                              <span className="lencana lencana-rencana">
                                Rencana hadir tercatat
                              </span>
                            ) : batalHadir ? (
                              <span className="lencana lencana-belum">Batal</span>
                            ) : (
                              <span className="lencana lencana-belum">
                                Belum menyatakan rencana hadir
                              </span>
                            )}
                          </span>
                        )}
                      </div>
                      {bisaKonfirmasi && (
                        <div className="baris-kunjungan-aksi portal-aksi">
                          {berencana ? (
                            <button
                              type="button"
                              className="tombol tombol-kedua kunjungan-tombol"
                              disabled={memproses !== ''}
                              onClick={() => konfirmasi(anak, 'BATAL')}
                            >
                              {memproses === String(anak.id)
                                ? 'Menyimpan…'
                                : 'Batalkan rencana hadir'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="tombol tombol-utama kunjungan-tombol"
                              disabled={memproses !== ''}
                              onClick={() => konfirmasi(anak, 'BERENCANA_HADIR')}
                            >
                              {memproses === String(anak.id)
                                ? 'Menyimpan…'
                                : 'Saya berencana hadir'}
                            </button>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {fitur.grafikPertumbuhan && anakGrafik && (
            <section className="panel portal-panel" aria-label="Grafik pertumbuhan">
              <div className="panel-kepala">
                <h2>Grafik Pertumbuhan</h2>
                {daftarAnak.length > 1 ? (
                  <select
                    className="grafik-pilih-anak"
                    value={anakGrafik.id}
                    onChange={(e) => setAnakGrafikId(e.target.value)}
                    aria-label="Pilih anak untuk grafik pertumbuhan"
                  >
                    {daftarAnak.map((anak) => (
                      <option key={anak.id} value={anak.id}>
                        {anak.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="grafik-nama-anak">{anakGrafik.name}</span>
                )}
              </div>
              <GrafikPertumbuhan childId={anakGrafik.id} />
            </section>
          )}

          {portal?.immunizations && (
            <section className="panel portal-panel" aria-label="Riwayat imunisasi anak">
              <div className="panel-kepala">
                <h2>Riwayat Imunisasi</h2>
              </div>
              {portal.immunizations.length === 0 ? (
                <div className="kosong">
                  <p>Belum ada catatan imunisasi untuk anak Ibu.</p>
                </div>
              ) : (
                <ul className="daftar-kunjungan">
                  {portal.immunizations.map((i) => (
                    <li className="baris-kunjungan" key={i.id}>
                      <div className="baris-kunjungan-info">
                        <strong>
                          {i.vaccine}
                          {i.dose ? ` — ${i.dose}` : ''}
                        </strong>
                        <span>
                          {i.childName} · {tanggalIndonesia(i.givenAt)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {portal?.materials && (
            <section className="panel portal-panel" aria-label="Materi penyuluhan">
              <div className="panel-kepala">
                <h2>Materi Penyuluhan</h2>
              </div>
              {portal.materials.length === 0 ? (
                <div className="kosong">
                  <p>Belum ada materi penyuluhan.</p>
                </div>
              ) : (
                <ul className="daftar-kunjungan">
                  {portal.materials.map((m) => (
                    <li className="baris-kunjungan" key={m.id}>
                      <div className="baris-kunjungan-info">
                        <strong>{m.title}</strong>
                        {m.summary && <span>{m.summary}</span>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      )}
    </main>
  );
}
