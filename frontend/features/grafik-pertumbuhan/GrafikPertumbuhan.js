'use client';
import { urlApi } from '../../core/shared/api';

// Grafik Pertumbuhan (FR-GRAFIK-01, FR-PORTAL-02). Menampilkan berat dan
// tinggi badan balita dari waktu ke waktu tanpa label diagnosis atau
// status gizi.
//
// Endpoint backend (docs/api.md):
//   GET /api/children/{id}/growth
//     -> { child, points: [{ date, weightKg, heightCm }] }
// Hanya tersedia bila fitur Grafik Pertumbuhan aktif. Jawaban 404 berarti
// fitur tidak aktif untuk produk ini atau data balita tidak ditemukan.

import { useEffect, useState } from 'react';

const KUNCI_TOKEN = 'posyandu_token';
const LEBAR = 360;
const TINGGI = 190;
const PAD_KIRI = 42;
const PAD_KANAN = 26;
const PAD_ATAS = 16;
const PAD_BAWAH = 30;
const WARNA_GARIS = '#086d5d';
const WARNA_KISI = '#dae8e1';
const WARNA_KABUT = '#526b64';

function tanggalGrafik(iso) {
  if (!iso) return '-';
  const t = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(t.getTime())) return iso;
  return t.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function tanggalSumbu(iso) {
  if (!iso) return '';
  const t = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(t.getTime())) return iso;
  return t.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: '2-digit' });
}

function angkaGrafik(nilai) {
  const n = Number(nilai);
  if (!Number.isFinite(n)) return '-';
  return n.toLocaleString('id-ID', { maximumFractionDigits: 1 });
}

function siapkanDeret(points, kunci) {
  return (points || [])
    .map((p) => ({
      tanggal: p.date,
      waktu: new Date(`${p.date}T00:00:00`).getTime(),
      nilai: Number(p[kunci]),
    }))
    .filter((p) => p.tanggal && Number.isFinite(p.waktu) && Number.isFinite(p.nilai))
    .sort((a, b) => a.waktu - b.waktu);
}

function GrafikGaris({ judul, satuan, deret }) {
  const nilaiBawahAwal = Math.min(...deret.map((d) => d.nilai));
  const nilaiAtasAwal = Math.max(...deret.map((d) => d.nilai));
  let nilaiBawah = nilaiBawahAwal;
  let nilaiAtas = nilaiAtasAwal;
  if (nilaiBawah === nilaiAtas) {
    const ruang = Math.max(Math.abs(nilaiBawah) * 0.1, 1);
    nilaiBawah -= ruang;
    nilaiAtas += ruang;
  } else {
    const ruang = (nilaiAtas - nilaiBawah) * 0.12;
    nilaiBawah -= ruang;
    nilaiAtas += ruang;
  }
  if (nilaiBawah < 0) nilaiBawah = 0;

  const waktuMin = deret[0].waktu;
  const waktuMaks = deret[deret.length - 1].waktu;
  const tinggiPlot = TINGGI - PAD_ATAS - PAD_BAWAH;
  const lebarPlot = LEBAR - PAD_KIRI - PAD_KANAN;

  const koordinat = deret.map((d) => {
    const x =
      waktuMaks === waktuMin
        ? PAD_KIRI + lebarPlot / 2
        : PAD_KIRI + ((d.waktu - waktuMin) / (waktuMaks - waktuMin)) * lebarPlot;
    const y = PAD_ATAS + ((nilaiAtas - d.nilai) / (nilaiAtas - nilaiBawah)) * tinggiPlot;
    return { ...d, x, y };
  });

  const garis = koordinat.map((k) => `${k.x.toFixed(1)},${k.y.toFixed(1)}`).join(' ');
  const sumbuY = [0, 1, 2, 3].map((i) => ({
    nilai: nilaiAtas - ((nilaiAtas - nilaiBawah) * i) / 3,
    y: PAD_ATAS + (tinggiPlot * i) / 3,
  }));

  const jumlahLabel = Math.min(deret.length, 4);
  const indeksLabel = [
    ...new Set(
      Array.from({ length: jumlahLabel }, (_, i) =>
        jumlahLabel === 1 ? 0 : Math.round((i * (deret.length - 1)) / (jumlahLabel - 1)),
      ),
    ),
  ];

  return (
    <div className="grafik-kartu">
      <h4>
        {judul} ({satuan})
      </h4>
      <svg
        className="grafik-svg"
        viewBox={`0 0 ${LEBAR} ${TINGGI}`}
        role="img"
        aria-label={`Grafik ${judul.toLowerCase()} dari waktu ke waktu`}
      >
        {sumbuY.map((s) => (
          <g key={s.y}>
            <line
              x1={PAD_KIRI}
              y1={s.y}
              x2={LEBAR - PAD_KANAN}
              y2={s.y}
              stroke={WARNA_KISI}
              strokeWidth="1"
            />
            <text
              x={PAD_KIRI - 8}
              y={s.y + 4}
              textAnchor="end"
              fontSize="12"
              fill={WARNA_KABUT}
            >
              {angkaGrafik(s.nilai)}
            </text>
          </g>
        ))}

        {koordinat.length > 1 && (
          <polyline
            points={garis}
            fill="none"
            stroke={WARNA_GARIS}
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {koordinat.map((k, i) => (
          <circle
            key={`${k.tanggal}-${i}`}
            cx={k.x}
            cy={k.y}
            r={koordinat.length > 1 ? 4 : 5}
            fill="#fff"
            stroke={WARNA_GARIS}
            strokeWidth="2"
          >
            <title>{`${tanggalGrafik(k.tanggal)}: ${angkaGrafik(k.nilai)} ${satuan}`}</title>
          </circle>
        ))}

        {indeksLabel.map((indeks) => {
          const k = koordinat[indeks];
          return (
            <text
              key={`${k.tanggal}-${indeks}`}
              x={k.x}
              y={TINGGI - 8}
              textAnchor="middle"
              fontSize="12"
              fill={WARNA_KABUT}
            >
              {tanggalSumbu(k.tanggal)}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

export default function GrafikPertumbuhan({ childId }) {
  const [status, setStatus] = useState('memuat'); // memuat | siap | kosong | tidakAktif | galat
  const [pesanGalat, setPesanGalat] = useState('');
  const [points, setPoints] = useState([]);
  const [dimuatUntuk, setDimuatUntuk] = useState(null);

  useEffect(() => {
    if (!childId) {
      setDimuatUntuk(null);
      setStatus('kosong');
      return;
    }
    let batal = false;
    setStatus('memuat');
    setPesanGalat('');
    (async () => {
      try {
        const res = await fetch(urlApi(`/api/children/${childId}/growth`), {
          headers: { Authorization: `Bearer ${localStorage.getItem(KUNCI_TOKEN) || ''}` },
          cache: 'no-store',
        });
        const data = await res.json().catch(() => ({}));
        if (batal) return;
        if (res.status === 404) {
          setDimuatUntuk(childId);
          setStatus('tidakAktif');
          return;
        }
        if (!res.ok) {
          setPesanGalat(data.error || 'Grafik pertumbuhan tidak bisa dimuat.');
          setDimuatUntuk(childId);
          setStatus('galat');
          return;
        }
        const daftar = Array.isArray(data.points) ? data.points : [];
        setPoints(daftar);
        setDimuatUntuk(childId);
        setStatus(daftar.length === 0 ? 'kosong' : 'siap');
      } catch {
        if (!batal) {
          setPesanGalat('Backend tidak bisa dihubungi. Coba lagi.');
          setDimuatUntuk(childId);
          setStatus('galat');
        }
      }
    })();
    return () => {
      batal = true;
    };
  }, [childId]);

  if (childId && dimuatUntuk !== childId) {
    return (
      <div className="grafik-pertumbuhan">
        <div className="kosong">
          <p>Memuat grafik pertumbuhan…</p>
        </div>
      </div>
    );
  }

  if (status === 'memuat') {
    return (
      <div className="grafik-pertumbuhan">
        <div className="kosong">
          <p>Memuat grafik pertumbuhan…</p>
        </div>
      </div>
    );
  }

  if (status === 'tidakAktif') {
    return (
      <div className="grafik-pertumbuhan">
        <p className="peringatan" role="status">
          Fitur Grafik Pertumbuhan tidak aktif untuk produk ini atau data balita tidak ditemukan.
        </p>
      </div>
    );
  }

  if (status === 'galat') {
    return (
      <div className="grafik-pertumbuhan">
        <p className="galat" role="alert">
          {pesanGalat}
        </p>
      </div>
    );
  }

  if (status === 'kosong') {
    return (
      <div className="grafik-pertumbuhan">
        <div className="kosong">
          <p>Belum ada hasil penimbangan untuk ditampilkan pada grafik.</p>
        </div>
      </div>
    );
  }

  const deretBerat = siapkanDeret(points, 'weightKg');
  const deretTinggi = siapkanDeret(points, 'heightCm');

  if (deretBerat.length === 0 && deretTinggi.length === 0) {
    return (
      <div className="grafik-pertumbuhan">
        <div className="kosong">
          <p>Belum ada hasil penimbangan untuk ditampilkan pada grafik.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="grafik-pertumbuhan">
      <div className="grafik-grid">
        {deretBerat.length > 0 && (
          <GrafikGaris judul="Berat badan" satuan="kg" deret={deretBerat} />
        )}
        {deretTinggi.length > 0 && (
          <GrafikGaris judul="Tinggi badan" satuan="cm" deret={deretTinggi} />
        )}
      </div>
    </div>
  );
}
