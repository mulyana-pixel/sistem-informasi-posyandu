'use client';

// Halaman awal langsung diarahkan ke login (FR-AUTH-01). Static export
// tidak punya redirect server, jadi browser yang mengalihkan.
import { useEffect } from 'react';
import { jalur } from '../core/shared/api';

export default function Halaman() {
  useEffect(() => {
    window.location.replace(jalur('/login'));
  }, []);
  return (
    <main className="login-page">
      <section className="login-card">
        <h1>Sistem Informasi Posyandu</h1>
        <p className="sub"><a href={jalur('/login')}>Masuk</a></p>
      </section>
    </main>
  );
}
