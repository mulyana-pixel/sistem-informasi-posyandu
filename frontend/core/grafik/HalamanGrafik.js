'use client';
import { useEffect, useState } from 'react';
import Kerangka from '../shared/Kerangka';
import { ambil, keluar, tanggalIndonesia, useSesi } from '../shared/sesi';

import GrafikPertumbuhan from '../../features/grafik-pertumbuhan/GrafikPertumbuhan';

export default function HalamanGrafik({ namaProduk, fitur = {} }) {
  const { status, pengguna, galat, setGalat } = useSesi(['KADER', 'BIDAN_ADMIN'], fitur.grafikPertumbuhan);
  const [balita, setBalita] = useState([]);
  const [pilihan, setPilihan] = useState('');
  useEffect(() => {
    if (status !== 'diizinkan') return;
    ambil('/api/children').then((r) => {
      if (!r.ok) throw new Error(r.data.error || 'Data balita tidak bisa dimuat.');
      const daftar = r.data.children || [];
      setBalita(daftar);
      if (daftar.length) setPilihan(String(daftar[0].id));
    }).catch((e) => setGalat(e.message));
  }, [status]);

  if (status === 'memeriksa') return <main className="login-page"><section className="login-card"><h1>Grafik Pertumbuhan</h1><p className="sub">Memeriksa sesi…</p></section></main>;
  if (status !== 'diizinkan') return (
    <Kerangka namaProduk={namaProduk} fitur={fitur} aktif="/grafik" pengguna={pengguna} onKeluar={keluar}>
      <header className="dashboard-header"><div><h1>Grafik Pertumbuhan</h1></div></header>
      <p className="peringatan">{status === 'tidakAktif' ? 'Fitur grafik tidak aktif.' : status === 'terlarang' ? 'Akses ditolak.' : galat}</p>
    </Kerangka>);

  return (
    <Kerangka namaProduk={namaProduk} fitur={fitur} aktif="/grafik" pengguna={pengguna} onKeluar={keluar}>
      <header className="dashboard-header"><div><h1>Grafik Pertumbuhan</h1></div></header>
      {galat && <p className="galat" role="alert">{galat}</p>}
      <section className="panel layanan-panel">
        <div className="kunjungan-pilih">
          <label htmlFor="balita">Balita</label>
          <select id="balita" value={pilihan} onChange={(e) => setPilihan(e.target.value)}>
            {balita.map((b) => <option key={b.id} value={b.id}>{b.name} (Ibu {b.motherName})</option>)}
          </select>
        </div>
        {pilihan ? <GrafikPertumbuhan childId={Number(pilihan)} /> : <div className="kosong"><p>Belum ada balita.</p></div>}
      </section>
    </Kerangka>);
}
