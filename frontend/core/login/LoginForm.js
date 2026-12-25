'use client';
import { urlApi, jalur } from '../shared/api';

// Form login fitur inti (FR-AUTH-01). Token dari POST /api/auth/login
// disimpan di localStorage dan dikirim sebagai Authorization: Bearer
// pada permintaan berikutnya. Nama produk tampil di layar login (FR-CFG-03).
import { useEffect, useState } from 'react';

const KUNCI_TOKEN = 'posyandu_token';
const KUNCI_PENGGUNA = 'posyandu_pengguna';

export default function LoginForm({ namaProduk, fitur = {} }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [galat, setGalat] = useState('');
  const [memproses, setMemproses] = useState(false);
  const [lihatSandi, setLihatSandi] = useState(false);
  const [pengguna, setPengguna] = useState(null);

  // Kalau masih ada token tersimpan, periksa ke GET /api/auth/me.
  useEffect(() => {
    const token = localStorage.getItem(KUNCI_TOKEN);
    if (!token) return;
    let batal = false;

    (async () => {
      try {
        const res = await fetch(urlApi('/api/auth/me'), {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        if (!res.ok) {
          if (res.status === 401) {
            localStorage.removeItem(KUNCI_TOKEN);
            localStorage.removeItem(KUNCI_PENGGUNA);
          }
          return;
        }
        const data = await res.json();
        if (!batal && data.pengguna) {
          localStorage.setItem(KUNCI_PENGGUNA, JSON.stringify(data.pengguna));
          setPengguna(data.pengguna);
        }
      } catch {
        // biarkan form login tetap tampil bila pemeriksaan sesi gagal
      }
    })();

    return () => {
      batal = true;
    };
  }, []);

  // Sesudah login (atau sesi lama masih berlaku) langsung masuk
  // dashboard / Portal Ibu tanpa klik tambahan.
  useEffect(() => {
    if (!pengguna) return;
    const peran = pengguna.roles || [];
    if (peran.includes('KADER') || peran.includes('BIDAN_ADMIN')) {
      window.location.replace(jalur('/dashboard'));
    } else if (peran.includes('IBU') && fitur.portalIbu) {
      window.location.replace(jalur('/portal'));
    }
  }, [pengguna, fitur.portalIbu]);

  async function kirim(event) {
    event.preventDefault();
    setGalat('');

    const nama = username.trim();
    if (!nama || !password) {
      setGalat('Nama pengguna dan kata sandi wajib diisi.');
      return;
    }

    setMemproses(true);
    try {
      const res = await fetch(urlApi('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: nama, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGalat(data.error || 'Login gagal. Coba lagi.');
        return;
      }
      localStorage.setItem(KUNCI_TOKEN, data.token);
      localStorage.setItem(KUNCI_PENGGUNA, JSON.stringify(data.pengguna));
      setPassword('');
      setPengguna(data.pengguna);
    } catch {
      setGalat('Backend tidak bisa dihubungi. Coba lagi.');
    } finally {
      setMemproses(false);
    }
  }

  // Selama pindah halaman sesudah login, form tidak ditampilkan lagi.
  if (pengguna) {
    const peran = pengguna.roles || [];
    if (peran.includes('KADER') || peran.includes('BIDAN_ADMIN') || (peran.includes('IBU') && fitur.portalIbu)) {
      return (
        <section className="login-card">
          <p className="sub">Masuk…</p>
        </section>
      );
    }
  }

  return (
    <section className="login-card">
      <p className="eyebrow">Akses Akun · {namaProduk}</p>
      <h1>Masuk ke Posyandu</h1>

      <form className="login-form" onSubmit={kirim} noValidate>
        <label htmlFor="username">Nama pengguna</label>
        <input
          id="username"
          name="username"
          type="text"
          autoComplete="username"
          placeholder="Masukkan nama pengguna"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          disabled={memproses}
        />

        <label htmlFor="password">Kata sandi</label>
        <div className="kolom-sandi">
          <input
            id="password"
            name="password"
            type={lihatSandi ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Masukkan kata sandi"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={memproses}
          />
          <button
            type="button"
            className="tombol-mata"
            onClick={() => setLihatSandi((v) => !v)}
            aria-label={lihatSandi ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
            aria-pressed={lihatSandi}
            disabled={memproses}
          >
            {lihatSandi ? (
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                <line x1="2" y1="2" x2="22" y2="22" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        </div>

        {galat && (
          <p className="galat" role="alert">
            {galat}
          </p>
        )}

        <button type="submit" className="tombol tombol-utama" disabled={memproses}>
          {memproses ? 'Memproses…' : 'Masuk'}
        </button>
      </form>

    </section>
  );
}
