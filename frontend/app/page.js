// Halaman awal langsung diarahkan ke login (FR-AUTH-01). Nama produk
// dan fitur aktif tampil di halaman login dari GET /api/config.
import { redirect } from 'next/navigation';

export default function Halaman() {
  redirect('/login');
}
