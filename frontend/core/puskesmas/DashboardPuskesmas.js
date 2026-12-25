'use client';
import { useEffect, useState } from 'react';
import Kerangka from '../shared/Kerangka';
import { ambil, keluar, tanggalIndonesia, useSesi } from '../shared/sesi';

export default function DashboardPuskesmas({ namaProduk, fitur = {} }) {
  const { status, pengguna, galat, setGalat } = useSesi(['BIDAN_ADMIN'], fitur.dashboardPuskesmas);
  const [baris, setBaris] = useState([]);
  useEffect(() => {
    if (status !== 'diizinkan') return;
    ambil('/api/dashboard/puskesmas').then((r) => {
      if (!r.ok) throw new Error(r.data.error || 'Dashboard puskesmas tidak bisa dimuat.');
      setBaris(r.data.activities || []);
    }).catch((e) => setGalat(e.message));
  }, [status]);

  if (status === 'memeriksa') return <main className="login-page"><section className="login-card"><h1>Dashboard Puskesmas</h1><p className="sub">Memeriksa sesi…</p></section></main>;
  if (status !== 'diizinkan') return (
    <Kerangka namaProduk={namaProduk} fitur={fitur} aktif="/puskesmas" pengguna={pengguna} onKeluar={keluar}>
      <header className="dashboard-header"><div><h1>Dashboard Puskesmas</h1></div></header>
      <p className="peringatan">{status === 'tidakAktif' ? 'Fitur dashboard puskesmas tidak aktif.' : status === 'terlarang' ? 'Hanya untuk Bidan/Admin.' : galat}</p>
    </Kerangka>);

  const total = (k) => baris.reduce((a, b) => a + (b[k] || 0), 0);
  return (
    <Kerangka namaProduk={namaProduk} fitur={fitur} aktif="/puskesmas" pengguna={pengguna} onKeluar={keluar}>
      <header className="dashboard-header"><div><h1>Dashboard Puskesmas</h1></div></header>
      {galat && <p className="galat" role="alert">{galat}</p>}
      <section className="ringkasan-grid">
        <div className="ringkasan-card"><span>Kunjungan</span><strong>{total('checkedInCount')}</strong></div>
        <div className="ringkasan-card"><span>Imunisasi</span><strong>{total('immunizedCount')}</strong></div>
        <div className="ringkasan-card"><span>Rujukan</span><strong>{total('referralCount')}</strong></div>
        <div className="ringkasan-card"><span>Rujukan menunggu</span><strong>{total('referralWaiting')}</strong></div>
      </section>
      <section className="panel layanan-panel">
        <div className="panel-kepala"><h2>Per Kegiatan</h2></div>
        {baris.length === 0 ? <div className="kosong"><p>Belum ada kegiatan.</p></div> : (
          <div className="tabel-bungkus"><table className="tabel-data"><thead><tr><th>Kegiatan</th><th>Tanggal</th><th>Kunjungan</th><th>Imunisasi</th><th>Rujukan</th><th>Menunggu</th></tr></thead>
          <tbody>{baris.map((b) => <tr key={b.activityId}><td>{b.title}</td><td>{tanggalIndonesia(b.date)}</td><td>{b.checkedInCount}</td><td>{b.immunizedCount}</td><td>{b.referralCount}</td><td>{b.referralWaiting}</td></tr>)}</tbody></table></div>)}
      </section>
    </Kerangka>);
}
