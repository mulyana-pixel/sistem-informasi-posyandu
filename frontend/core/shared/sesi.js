'use client';
import { urlApi, jalur } from './api';
import { useEffect, useState } from 'react';
export const KUNCI_TOKEN = 'posyandu_token';
export async function ambil(path, opsi = {}) {
  const res = await fetch(urlApi(path), { ...opsi, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem(KUNCI_TOKEN)}`, ...(opsi.headers || {}) }, cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}
export function keluar() { localStorage.removeItem(KUNCI_TOKEN); localStorage.removeItem('posyandu_pengguna'); window.location.href = jalur('/login'); }
export function tanggalIndonesia(iso) { if (!iso) return '-'; const t = new Date(`${iso}T00:00:00`); return Number.isNaN(t.getTime()) ? iso : t.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }); }
// status: memeriksa | diizinkan | terlarang | tidakAktif | galat
export function useSesi(peranDiizinkan, fiturAktif) {
  const [status, setStatus] = useState('memeriksa');
  const [pengguna, setPengguna] = useState(null);
  const [galat, setGalat] = useState('');
  useEffect(() => {
    if (!localStorage.getItem(KUNCI_TOKEN)) { window.location.replace(jalur('/login')); return; }
    let batal = false;
    (async () => {
      try {
        const sesi = await ambil('/api/auth/me');
        if (sesi.status === 401) { keluar(); return; }
        if (!sesi.ok) throw new Error(sesi.data.error || 'Sesi tidak bisa diperiksa.');
        if (batal) return;
        const p = sesi.data.pengguna;
        setPengguna(p);
        if (!fiturAktif) { setStatus('tidakAktif'); return; }
        if (!p || !(p.roles || []).some((r) => peranDiizinkan.includes(r))) { setStatus('terlarang'); return; }
        setStatus('diizinkan');
      } catch (e) { if (!batal) { setGalat(e.message || 'Backend tidak bisa dihubungi.'); setStatus('galat'); } }
    })();
    return () => { batal = true; };
  }, []);
  return { status, pengguna, galat, setGalat };
}
