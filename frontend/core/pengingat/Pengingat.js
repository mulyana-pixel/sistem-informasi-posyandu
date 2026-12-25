'use client';
import { useEffect, useState } from 'react';
import Kerangka from '../shared/Kerangka';
import { ambil, keluar, tanggalIndonesia, useSesi } from '../shared/sesi';

export default function Pengingat({ namaProduk, fitur = {} }) {
  const { status, pengguna, galat, setGalat } = useSesi(['KADER', 'BIDAN_ADMIN'], fitur.pengingatJadwal);
  const [kegiatan, setKegiatan] = useState([]);
  const [pilihan, setPilihan] = useState('');
  const [data, setData] = useState(null);

  async function muatPengingat(activityId) {
    const r = await ambil(activityId ? `/api/reminders?activityId=${activityId}` : '/api/reminders');
    if (!r.ok) throw new Error(r.data.error || 'Pengingat tidak bisa dimuat.');
    setData(r.data); if (r.data.activity) setPilihan(String(r.data.activity.id));
  }
  useEffect(() => {
    if (status !== 'diizinkan') return;
    (async () => {
      const k = await ambil('/api/activities');
      if (k.ok) setKegiatan(k.data.activities || []);
      await muatPengingat('');
    })().catch((e) => setGalat(e.message));
  }, [status]);

  if (status === 'memeriksa') return <main className="login-page"><section className="login-card"><h1>Pengingat</h1><p className="sub">Memeriksa sesi…</p></section></main>;
  if (status !== 'diizinkan') return (
    <Kerangka namaProduk={namaProduk} fitur={fitur} aktif="/pengingat" pengguna={pengguna} onKeluar={keluar}>
      <header className="dashboard-header"><div><h1>Pengingat</h1></div></header>
      <p className="peringatan">{status === 'tidakAktif' ? 'Fitur pengingat tidak aktif.' : status === 'terlarang' ? 'Akses ditolak.' : galat}</p>
    </Kerangka>);

  const kanal = data?.channel === 'sms' ? 'SMS' : 'WhatsApp';
  return (
    <Kerangka namaProduk={namaProduk} fitur={fitur} aktif="/pengingat" pengguna={pengguna} onKeluar={keluar}>
      <header className="dashboard-header"><div><h1>Pengingat {kanal}</h1></div></header>
      {galat && <p className="galat" role="alert">{galat}</p>}
      <section className="panel layanan-panel">
        <div className="kunjungan-pilih">
          <label htmlFor="kegiatan">Kegiatan</label>
          <select id="kegiatan" value={pilihan} onChange={(e) => { setPilihan(e.target.value); muatPengingat(e.target.value).catch((err) => setGalat(err.message)); }}>
            {kegiatan.map((k) => <option key={k.id} value={k.id}>{k.title} — {tanggalIndonesia(k.date)}</option>)}
          </select>
        </div>
        {data?.activity && <p className="panel-catatan">{data.activity.title} · {tanggalIndonesia(data.activity.date)} · {data.activity.location}</p>}
      </section>
      <section className="panel layanan-panel">
        <div className="panel-kepala"><h2>Daftar Ibu</h2></div>
        {!data || (data.reminders || []).length === 0 ? <div className="kosong"><p>Tidak ada ibu untuk diingatkan.</p></div> : (
          <ul className="daftar-kunjungan">{data.reminders.map((r) => (
            <li className="baris-kunjungan" key={r.motherId}>
              <div className="baris-kunjungan-info"><strong>Ibu {r.motherName}</strong>
                <span>{r.children} · {r.phone}</span>
                <span className="status-baris"><span className={r.confirmation === 'BERENCANA_HADIR' ? 'lencana lencana-selesai' : 'lencana lencana-belum'}>{r.confirmation === 'BERENCANA_HADIR' ? 'Berencana hadir' : r.confirmation === 'BATAL' ? 'Batal' : 'Belum konfirmasi'}</span></span>
              </div>
              <div className="baris-kunjungan-aksi"><a className="tombol tombol-utama kunjungan-tombol" href={r.link} target="_blank" rel="noreferrer">Kirim {kanal}</a></div>
            </li>))}</ul>)}
      </section>
    </Kerangka>);
}
