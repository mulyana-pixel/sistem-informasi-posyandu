// Alamat backend dan awalan jalur halaman, ditetapkan saat build.
// GitHub Pages hanya menyajikan berkas static, jadi browser memanggil
// backend Railway langsung (NEXT_PUBLIC_API_URL) dan semua tautan
// internal memakai awalan subpath konfigurasi (NEXT_PUBLIC_BASE_PATH,
// mis. /sistem-informasi-posyandu/lengkap).
export const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'
).replace(/\/$/, '');

export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/$/, '');

// urlApi('/api/config') -> alamat backend penuh.
export function urlApi(path) {
  return path.startsWith('http') ? path : `${API_BASE}${path}`;
}

// jalur('/data') -> '/sistem-informasi-posyandu/lengkap/data/'
// Garis miring akhir supaya GitHub Pages menyajikan index.html folder
// halaman tanpa redirect tambahan; hash dipertahankan.
export function jalur(path) {
  const [utama, hash] = path.split('#');
  const bersih = utama.endsWith('/') ? utama : `${utama}/`;
  return `${BASE_PATH}${bersih}${hash ? `#${hash}` : ''}`;
}
