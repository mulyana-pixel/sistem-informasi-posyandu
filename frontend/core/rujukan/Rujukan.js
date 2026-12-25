'use client';
import { useEffect, useState } from 'react';
import Kerangka from '../shared/Kerangka';
import { ambil, keluar, tanggalIndonesia, useSesi } from '../shared/sesi';

const LABEL_STATUS = { MENUNGGU_TINDAK_LANJUT: 'Menunggu tindak lanjut', DITINDAKLANJUTI: 'Ditindaklanjuti' };

export default function Rujukan({ namaProduk, fitur = {} }) {
  const { status, pengguna, galat, setGalat } = useSesi(['KADER', 'BIDAN_ADMIN'], fitur.rujukanKePuskesmas);
  const [daftar, setDaftar] = useState([]);
  const [balita, setBalita] = useState([]);
  const [form, setForm] = useState({ childId: '', reason: '', destination: 'Puskesmas' });
  const [pesan, setPesan] = useState('');
  const [memproses, setMemproses] = useState(false);
  const bidan = (pengguna?.roles || []).includes('BIDAN_ADMIN');

  async function muat() {
    const [r, b] = await Promise.all([ambil('/api/referrals'), ambil('/api/children')]);
    if (r.ok) setDaftar(r.data.referrals || []);
    if (b.ok) setBalita(b.data.children || []);
  }
  useEffect(() => { if (status === 'diizinkan') muat().catch(() => setGalat('Data rujukan tidak bisa dimuat.')); }, [status]);

  async function simpan(e) {
    e.preventDefault(); setGalat(''); setPesan(''); setMemproses(true);
    try {
      const r = await ambil('/api/referrals', { method: 'POST', body: JSON.stringify({ childId: Number(form.childId), reason: form.reason.trim(), destination: form.destination.trim() || 'Puskesmas' }) });
      if (!r.ok) throw new Error(r.data.error || 'Rujukan tidak bisa disimpan.');
      setForm({ childId: '', reason: '', destination: 'Puskesmas' }); setPesan('Rujukan tersimpan.'); await muat();
    } catch (err) { setGalat(err.message); } finally { setMemproses(false); }
  }
  async function ubahStatus(item) {
    const baru = item.status === 'DITINDAKLANJUTI' ? 'MENUNGGU_TINDAK_LANJUT' : 'DITINDAKLANJUTI';
    const r = await ambil(`/api/referrals/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status: baru }) });
    if (!r.ok) { setGalat(r.data.error || 'Status tidak bisa diubah.'); return; }
    setPesan('Status rujukan diperbarui.'); await muat();
  }

  if (status === 'memeriksa') return <main className="login-page"><section className="login-card"><h1>Rujukan</h1><p className="sub">Memeriksa sesi…</p></section></main>;
  if (status !== 'diizinkan') return (
    <Kerangka namaProduk={namaProduk} fitur={fitur} aktif="/rujukan" pengguna={pengguna} onKeluar={keluar}>
      <header className="dashboard-header"><div><h1>Rujukan</h1></div></header>
      <p className="peringatan">{status === 'tidakAktif' ? 'Fitur rujukan tidak aktif.' : status === 'terlarang' ? 'Akses ditolak.' : galat}</p>
    </Kerangka>);

  return (
    <Kerangka namaProduk={namaProduk} fitur={fitur} aktif="/rujukan" pengguna={pengguna} onKeluar={keluar}>
      <header className="dashboard-header"><div><h1>Rujukan ke Puskesmas</h1></div></header>
      {galat && <p className="galat" role="alert">{galat}</p>}
      {pesan && <p className="pesan-berhasil" role="status">{pesan}</p>}
      <section className="ringkasan-grid">
        <div className="ringkasan-card"><span>Total rujukan</span><strong>{daftar.length}</strong></div>
        <div className="ringkasan-card"><span>Menunggu tindak lanjut</span><strong>{daftar.filter((d) => d.status !== 'DITINDAKLANJUTI').length}</strong></div>
      </section>
      <section className="panel layanan-panel">
        <div className="panel-kepala"><h2>Catat Rujukan</h2></div>
        <form className="layanan-form" onSubmit={simpan}>
          <label>Balita<select value={form.childId} onChange={(e) => setForm({ ...form, childId: e.target.value })} required>
            <option value="">Pilih balita…</option>
            {balita.map((b) => <option key={b.id} value={b.id}>{b.name} (Ibu {b.motherName})</option>)}
          </select></label>
          <label>Alasan<input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="mis. Berat badan tidak naik" required /></label>
          <label>Tujuan<input value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} /></label>
          <button type="submit" className="tombol tombol-utama" disabled={memproses}>{memproses ? 'Menyimpan…' : 'Simpan Rujukan'}</button>
        </form>
      </section>
      <section className="panel layanan-panel">
        <div className="panel-kepala"><h2>Daftar Rujukan</h2></div>
        {daftar.length === 0 ? <div className="kosong"><p>Belum ada rujukan.</p></div> : (
          <div className="tabel-bungkus"><table className="tabel-data"><thead><tr><th>Balita</th><th>Alasan</th><th>Tujuan</th><th>Tanggal</th><th>Status</th>{bidan && <th>Aksi</th>}</tr></thead>
          <tbody>{daftar.map((d) => (
            <tr key={d.id}><td>{d.childName}</td><td>{d.reason}</td><td>{d.destination}</td><td>{tanggalIndonesia(d.referredAt)}</td>
            <td><span className={d.status === 'DITINDAKLANJUTI' ? 'lencana lencana-selesai' : 'lencana lencana-menunggu'}>{LABEL_STATUS[d.status] || d.status}</span></td>
            {bidan && <td><button type="button" className="tombol tombol-kedua jadwal-tombol-kecil" onClick={() => ubahStatus(d)}>{d.status === 'DITINDAKLANJUTI' ? 'Tandai Menunggu' : 'Tandai Ditindaklanjuti'}</button></td>}
            </tr>))}</tbody></table></div>)}
      </section>
    </Kerangka>);
}
