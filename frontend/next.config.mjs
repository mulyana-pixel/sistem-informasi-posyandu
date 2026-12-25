/** @type {import('next').NextConfig} */
// Static export untuk GitHub Pages. basePath per konfigurasi produk
// ditetapkan saat build lewat NEXT_PUBLIC_BASE_PATH
// (mis. /sistem-informasi-posyandu/lengkap); kosong untuk lokal/Docker.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
export default {
  output: 'export',
  trailingSlash: true,
  basePath,
  assetPrefix: basePath || undefined,
  images: { unoptimized: true },
};
