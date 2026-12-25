'use client';
import { jalur } from './api';

import { useEffect, useState } from 'react';

// Kerangka bersama semua halaman (bahasa visual Figma POSYANDU):
// sidebar 240px, logo Posyandu, menu berkelompok yang semuanya tautan
// aktif sesuai fitur konfigurasi produk. Menu fitur nonaktif tidak tampil.
const LABEL_PERAN = { KADER: 'Kader', BIDAN_ADMIN: 'Bidan/Admin', IBU: 'Ibu' };

const IKON = {
  dashboard: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  data: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  jadwal: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  kunjungan: 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 2h6v4H9zM9 12h6M9 16h4',
  imunisasi: 'M18 2l4 4M17 7l3-3M8 21l-4-4 9.5-9.5a2.1 2.1 0 0 1 3 3L7 20l-3 1zM5 11l4 4',
  vitamin: 'M10.5 3.5a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7zM8.5 8.5l7 7',
  penyuluhan: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5',
  rujukan: 'M22 12h-4l-3 9L9 3l-3 9H2',
  pengingat: 'M22 2L11 13M22 2l-7 20-4-9-9-4z',
  portal: 'M5 2h14a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM12 18h.01',
  laporan: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 15l2 2 4-4',
  grafik: 'M3 3v18h18M7 15l4-5 3 3 5-7',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  tas: 'M3 7h18v13H3zM8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M12 11v6M9 14h6',
  panah: 'M6 15l6-6 6 6',
  keluar: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
};

export function Ikon({ nama, ukuran = 18 }) {
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="ikon">
      <path d={IKON[nama] || IKON.dashboard} />
    </svg>
  );
}

export function LogoPosyandu({ terang = false }) {
  return (
    <span className="logo-posyandu">
      <span className="logo-tanda" aria-hidden="true">
        <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4"
          strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 21c-4-3.2-7-6-7-10a7 7 0 0 1 14 0c0 4-3 6.8-7 10z" />
          <path d="M8.5 12h2l1.2-2.4 1.8 4 1.2-1.6h1.8" />
        </svg>
      </span>
      <span className={terang ? 'logo-teks logo-teks-terang' : 'logo-teks'}>
        Posyandu
        <small>Sistem Informasi</small>
      </span>
    </span>
  );
}

export function grupMenu(fitur = {}) {
  const pelayanan = [{ label: 'Kunjungan & Penimbangan', href: '/kunjungan', ikon: 'kunjungan' }];
  if (fitur.imunisasi) pelayanan.push({ label: 'Imunisasi', href: '/layanan#imunisasi', ikon: 'imunisasi' });
  if (fitur.vitaminDanPmt) pelayanan.push({ label: 'Vitamin / PMT', href: '/layanan#vitamin-pmt', ikon: 'vitamin' });
  if (fitur.penyuluhan) pelayanan.push({ label: 'Penyuluhan', href: '/layanan#penyuluhan', ikon: 'penyuluhan' });
  if (fitur.rujukanKePuskesmas) pelayanan.push({ label: 'Rujukan', href: '/rujukan', ikon: 'rujukan' });
  if (fitur.grafikPertumbuhan) pelayanan.push({ label: 'Grafik Pertumbuhan', href: '/grafik', ikon: 'grafik' });

  const komunikasi = [];
  if (fitur.pengingatJadwal) {
    komunikasi.push({
      label: fitur.kanalPengingat === 'sms' ? 'Pengingat SMS' : 'Pengingat WhatsApp',
      href: '/pengingat', ikon: 'pengingat',
    });
  }
  if (fitur.portalIbu) komunikasi.push({ label: 'Pratinjau Portal Ibu', href: '/portal', ikon: 'portal' });

  const laporan = [{ label: 'Laporan Dasar', href: '/laporan', ikon: 'laporan' }];
  if (fitur.dashboardPuskesmas) laporan.push({ label: 'Dashboard Puskesmas', href: '/puskesmas', ikon: 'grafik' });
  if (fitur.eksporLaporan) laporan.push({ label: 'Ekspor Laporan', href: '/laporan', ikon: 'laporan' });

  return [
    { judul: 'Ruang Kerja', item: [{ label: 'Dashboard', href: '/dashboard', ikon: 'dashboard' }] },
    {
      judul: 'Data', ikon: 'folder',
      item: [
        { label: 'Data Ibu & Balita', href: '/data', ikon: 'data' },
        { label: 'Jadwal Kegiatan', href: '/jadwal', ikon: 'jadwal' },
      ],
    },
    { judul: 'Pelayanan', ikon: 'tas', item: pelayanan },
    { judul: 'Komunikasi', ikon: 'pengingat', item: komunikasi },
    { judul: 'Laporan', ikon: 'laporan', item: laporan },
  ].filter((grup) => grup.item.length > 0);
}

const KUNCI_GRUP_TERBUKA = 'posyandu_grup_terbuka';

export default function Kerangka({ namaProduk, fitur = {}, aktif = '', pengguna, onKeluar, children }) {
  const grup = grupMenu(fitur);
  // Dropdown kelompok seperti Figma: awal tertutup semua. Kelompok yang
  // diklik tetap terbuka antar halaman (disimpan di sessionStorage),
  // baru tertutup bila kelompok lain dibuka atau headernya diklik lagi.
  const [terbukaGrup, setTerbukaGrup] = useState(null);
  const [hash, setHash] = useState('');
  useEffect(() => {
    const tersimpan = window.sessionStorage.getItem(KUNCI_GRUP_TERBUKA);
    if (tersimpan && grupMenu(fitur).some((g) => g.judul === tersimpan && g.judul !== 'Ruang Kerja')) {
      setTerbukaGrup(tersimpan);
    }
    const bacaHash = () => setHash(window.location.hash);
    bacaHash();
    window.addEventListener('hashchange', bacaHash);
    return () => window.removeEventListener('hashchange', bacaHash);
    // fitur dari konfigurasi produk, tetap selama sesi halaman.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const alihGrup = (judul) => {
    const berikut = terbukaGrup === judul ? null : judul;
    setTerbukaGrup(berikut);
    if (berikut) window.sessionStorage.setItem(KUNCI_GRUP_TERBUKA, berikut);
    else window.sessionStorage.removeItem(KUNCI_GRUP_TERBUKA);
  };
  // Menu aktif: cocokkan hash dulu (mis. /layanan#vitamin-pmt) supaya
  // highlight tidak selalu jatuh ke submenu pertama di halaman yang sama.
  const semuaItem = grup.flatMap((g) => g.item);
  const itemAktif = semuaItem.find((item) => aktif && item.href === `${aktif}${hash}`)
    || semuaItem.find((item) => aktif && item.href.split('#')[0] === aktif);
  const inisial = (pengguna?.name || '?').trim().charAt(0).toUpperCase();
  return (
    <div className="dashboard-shell">
      <aside className="sidebar">
        <div className="sidebar-kepala">
          <LogoPosyandu />
          <div className="sidebar-produk">{namaProduk}</div>
        </div>
        <nav className="sidebar-menu" aria-label="Navigasi kader">
          {grup.map((g) => {
            const adaAktif = g.item.some((item) => aktif && item.href.split('#')[0] === aktif);
            const terbuka = terbukaGrup === g.judul;
            if (g.judul === 'Ruang Kerja') {
              return (
                <div className="menu-grup menu-grup-utama" key={g.judul}>
                  <span className="menu-grup-label">{g.judul}</span>
                  {g.item.map((item) => {
                    const iniAktif = item === itemAktif;
                    return (
                      <a className={iniAktif ? 'menu-item aktif' : 'menu-item'} key={item.label}
                        href={jalur(item.href)} aria-current={iniAktif ? 'page' : undefined}>
                        <Ikon nama={item.ikon} />
                        {item.label}
                      </a>
                    );
                  })}
                </div>
              );
            }
            return (
              <div className="menu-grup" key={g.judul}>
                <button type="button" className={adaAktif ? 'menu-grup-tombol aktif' : 'menu-grup-tombol'} aria-expanded={terbuka}
                  onClick={() => alihGrup(g.judul)}>
                  <Ikon nama={g.ikon} />
                  <span>{g.judul}</span>
                  <span className={terbuka ? 'menu-panah terbuka' : 'menu-panah'}>
                    <Ikon nama="panah" ukuran={15} />
                  </span>
                </button>
                {terbuka && g.item.map((item) => {
                  const iniAktif = item === itemAktif;
                  return (
                    <a className={iniAktif ? 'menu-item menu-sub aktif' : 'menu-item menu-sub'} key={item.label}
                      href={jalur(item.href)} aria-current={iniAktif ? 'page' : undefined}>
                      {item.label}
                    </a>
                  );
                })}
              </div>
            );
          })}
        </nav>
        <div className="sidebar-pengguna">
          <span className="avatar" aria-hidden="true">{inisial}</span>
          <div className="sidebar-pengguna-info">
            <strong>{pengguna?.name}</strong>
            <span>{(pengguna?.roles || []).map((r) => LABEL_PERAN[r] || r).join(', ')}</span>
          </div>
          {onKeluar && (
            <button type="button" className="tombol-keluar" onClick={onKeluar} aria-label="Keluar">
              <Ikon nama="keluar" ukuran={16} /> Keluar
            </button>
          )}
        </div>
      </aside>
      <main className="dashboard-main">{children}</main>
    </div>
  );
}
