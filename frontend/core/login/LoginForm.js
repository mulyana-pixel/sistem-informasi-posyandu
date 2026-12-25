'use client';

// Form login fitur inti (FR-AUTH-01). Token dari POST /api/auth/login
// disimpan di localStorage dan dikirim sebagai Authorization: Bearer
// pada permintaan berikutnya. Nama produk tampil di layar login (FR-CFG-03).
import { useEffect, useState } from 'react';

const KUNCI_TOKEN = 'posyandu_token';
const KUNCI_PENGGUNA = 'posyandu_pengguna';

const LABEL_PERAN = {
  KADER: 'Kader',
  BIDAN_ADMIN: 'Bidan/Admin',
  IBU: 'Ibu',
};

// Akun demo mengikuti data contoh di backend/migrations/00002_data_contoh.sql.
// Akun Ibu hanya ditampilkan bila Portal Ibu aktif pada konfigurasi produk.
const AKUN_DEMO = [
  { peran: 'Kader', username: 'kader', password: 'posyandu123' },
  { peran: 'Bidan/Admin', username: 'bidan', password: 'posyandu123' },
  { peran: 'Ibu', username: 'ibu', password: 'posyandu123', fitur: 'portalIbu' },
];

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
  // dashboard kader / Portal Ibu tanpa klik tambahan.
  useEffect(() => {
    if (!pengguna) return;
    const peran = pengguna.roles || [];
    if (peran.includes('KADER')) {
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

  function keluar() {
    localStorage.removeItem(KUNCI_TOKEN);
    localStorage.removeItem(KUNCI_PENGGUNA);
    setPengguna(null);
    setUsername('');
    setPassword('');
    setGalat('');
  }

  const akunDemo = AKUN_DEMO.filter((akun) => !akun.fitur || fitur[akun.fitur]);

  if (pengguna) {
    const peranKader = (pengguna.roles || []).includes('KADER');
    // Ibu diarahkan ke Portal Ibu bila fiturnya aktif (FR-PORTAL-01).
    const peranIbu = (pengguna.roles || []).includes('IBU') && fitur.portalIbu;
    const tujuanLanjut = peranKader ? '/dashboard' : peranIbu ? '/portal' : '/data';
    return (
      <section className="login-card">
        <h1>Sistem Informasi Posyandu</h1>
        <span className="produk">{namaProduk}</span>
        <h2 className="judul-bagian">Anda sudah masuk</h2>
        <dl className="info-pengguna">
          <div>
            <dt>Nama</dt>
            <dd>{pengguna.name}</dd>
          </div>
          <div>
            <dt>Nama pengguna</dt>
            <dd>{pengguna.username}</dd>
          </div>
          <div>
            <dt>Peran</dt>
            <dd>
              {(pengguna.roles || []).map((r) => (
                <span className="peran" key={r}>
                  {LABEL_PERAN[r] || r}
                </span>
              ))}
            </dd>
          </div>
        </dl>
        <div className="aksi-login">
          <a className="tombol tombol-utama" href={tujuanLanjut}>
            {peranKader ? 'Buka Dashboard' : peranIbu ? 'Buka Portal Ibu' : 'Buka Data Ibu & Balita'}
          </a>
          <button type="button" className="tombol tombol-kedua" onClick={keluar}>
            Keluar
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="login-card">
      <h1>Sistem Informasi Posyandu</h1>
      <span className="produk">{namaProduk}</span>

      <form className="login-form" onSubmit={kirim} noValidate>
        <label htmlFor="username">Nama pengguna</label>
        <input
          id="username"
          name="username"
          type="text"
          autoComplete="username"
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

      <div className="demo">
        <h2 className="judul-bagian">Akun demo</h2>
        <p className="demo-info">Klik akun untuk mengisi formulir.</p>
        <ul className="daftar-demo">
          {akunDemo.map((akun) => (
            <li key={akun.username}>
              <button
                type="button"
                className="demo-item"
                onClick={() => {
                  setUsername(akun.username);
                  setPassword(akun.password);
                  setGalat('');
                }}
              >
                <span className="demo-peran">{akun.peran}</span>
                <span className="demo-kredensial">
                  <code>{akun.username}</code>
                  <span>{akun.password}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
