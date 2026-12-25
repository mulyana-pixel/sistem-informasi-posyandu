'use client';

import { useEffect, useState } from 'react';
import { urlApi } from './api';

// Konfigurasi produk diambil browser dari GET /api/config karena
// frontend static tidak punya server. Dashboard sekalian mengambil
// ringkasan jumlah dari GET /health.
export function useKonfigurasi(denganRingkasan = false) {
  const [konf, setKonf] = useState(null);
  const [ringkasan, setRingkasan] = useState({});
  const [galat, setGalat] = useState(false);

  useEffect(() => {
    let batal = false;
    (async () => {
      try {
        const res = await fetch(urlApi('/api/config'), { cache: 'no-store' });
        if (!res.ok) throw new Error(`backend menjawab ${res.status}`);
        const data = await res.json();
        if (!batal) setKonf(data);
      } catch {
        if (!batal) setGalat(true);
        return;
      }
      if (denganRingkasan) {
        try {
          const res = await fetch(urlApi('/health'), { cache: 'no-store' });
          const sehat = res.ok ? await res.json() : null;
          if (!batal) {
            setRingkasan({
              jumlahBalita: typeof sehat?.jumlahBalita === 'number' ? sehat.jumlahBalita : null,
              jumlahKegiatan: typeof sehat?.jumlahKegiatan === 'number' ? sehat.jumlahKegiatan : null,
            });
          }
        } catch {
          // Ringkasan kosong, dashboard tetap tampil.
        }
      }
    })();
    return () => { batal = true; };
  }, [denganRingkasan]);

  return { konf, ringkasan, galat };
}

export function LayarBackendMati() {
  return (
    <main className="login-page">
      <section className="login-card">
        <h1>Sistem Informasi Posyandu</h1>
        <p className="sub">Backend belum bisa dihubungi. Muat ulang halaman ini sebentar lagi.</p>
      </section>
    </main>
  );
}
