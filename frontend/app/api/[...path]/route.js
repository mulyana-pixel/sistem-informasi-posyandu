// Meneruskan permintaan /api/... dari browser ke backend Go memakai API_URL
// di sisi server. Alamat backend di Docker (http://backend:8080) tidak bisa
// dijangkau langsung oleh browser, jadi route ini menjadi jembatan tanpa
// menulis alamat tetap di komponen klien.
export const dynamic = 'force-dynamic';

function alamatBackend() {
  return (process.env.API_URL || 'http://localhost:8080').replace(/\/$/, '');
}

async function teruskan(request, { params }) {
  const { path } = await params;
  const tujuan = `${alamatBackend()}/api/${path.join('/')}${request.nextUrl.search}`;

  const headers = new Headers();
  for (const nama of ['authorization', 'content-type', 'accept']) {
    const nilai = request.headers.get(nama);
    if (nilai) headers.set(nama, nilai);
  }

  const opsi = { method: request.method, headers, cache: 'no-store' };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    opsi.body = await request.arrayBuffer();
  }

  try {
    const jawaban = await fetch(tujuan, opsi);
    const isi = await jawaban.arrayBuffer();
    return new Response(isi, {
      status: jawaban.status,
      headers: {
        'content-type': jawaban.headers.get('content-type') || 'application/json',
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'backend tidak bisa dihubungi' }), {
      status: 502,
      headers: { 'content-type': 'application/json' },
    });
  }
}

export {
  teruskan as GET,
  teruskan as POST,
  teruskan as PUT,
  teruskan as PATCH,
  teruskan as DELETE,
};
