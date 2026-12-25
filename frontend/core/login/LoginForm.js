'use client';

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
  const [pengguna, setPengguna] = useState(null);

  // Kalau masih ada token tersimpan, periksa ke GET /api/auth/me.
  useEffect(() => {
    const token = localStorage.getItem(KUNCI_TOKEN);
    if (!token) return;
    let batal = false;

    (async () => {
      try {
        const res = await fetch('/api/auth/me', {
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
      window.location.replace('/dashboard');
    } else if (peran.includes('IBU') && fitur.portalIbu) {
      window.location.replace('/portal');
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
      const res = await fetch('/api/auth/login', {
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
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Masukkan kata sandi"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={memproses}
        />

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
