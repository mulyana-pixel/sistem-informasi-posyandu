-- Data contoh untuk pengembangan dan penilaian. Aman dijalankan berulang:
-- baris yang sudah ada tidak diduplikasi.
-- Akun demo: kader / bidan / ibu, kata sandi semuanya posyandu123
-- (tersimpan sebagai hash bcrypt, login-nya dibuat pada tahap 2).

INSERT INTO posyandu (id, name, address) VALUES
    (1, 'Posyandu Melati', 'Balai RW 05')
ON CONFLICT (id) DO NOTHING;

INSERT INTO ibu (id, name, phone) VALUES
    (1, 'Sari',  '081200000001'),
    (2, 'Rina',  '081200000002'),
    (3, 'Dewi',  '081200000003'),
    (4, 'Dina',  '081200000004')
ON CONFLICT (id) DO NOTHING;

INSERT INTO pengguna (id, posyandu_id, ibu_id, name, username, password_hash, roles) VALUES
    (1, 1, NULL, 'Kader Demo', 'kader', '$2a$10$SbJkhder5iMfgGz0ePyvPuN5le6P8rUWziyOrce6NZnEUTsSM2f2K', ARRAY['KADER']),
    (2, 1, NULL, 'Bidan Demo', 'bidan', '$2a$10$SbJkhder5iMfgGz0ePyvPuN5le6P8rUWziyOrce6NZnEUTsSM2f2K', ARRAY['BIDAN_ADMIN']),
    (3, 1, 4,    'Dina',       'ibu',   '$2a$10$SbJkhder5iMfgGz0ePyvPuN5le6P8rUWziyOrce6NZnEUTsSM2f2K', ARRAY['IBU'])
ON CONFLICT (id) DO NOTHING;

INSERT INTO balita (id, ibu_id, name, birth_date, sex) VALUES
    (1, 1, 'Alya',  '2023-03-14', 'PEREMPUAN'),
    (2, 2, 'Bima',  '2022-11-02', 'LAKI_LAKI'),
    (3, 3, 'Citra', '2024-01-25', 'PEREMPUAN'),
    (4, 4, 'Nara',  '2023-08-19', 'PEREMPUAN')
ON CONFLICT (id) DO NOTHING;

INSERT INTO kegiatan (id, posyandu_id, title, date, start_time, end_time, location) VALUES
    (1, 1, 'Posyandu Balita Desember', '2026-12-19', '08:00', '11:00', 'Balai RW 05'),
    (2, 1, 'Posyandu Balita Januari',  '2027-01-16', '08:00', '11:00', 'Balai RW 05')
ON CONFLICT (id) DO NOTHING;

INSERT INTO kunjungan (id, balita_id, kegiatan_id, checked_in_at, recorded_by) VALUES
    (1, 1, 1, '2026-12-19 08:15+07', 'kader'),
    (2, 2, 1, '2026-12-19 08:20+07', 'kader')
ON CONFLICT (id) DO NOTHING;

INSERT INTO penimbangan (id, kunjungan_id, weight_kg, height_cm, measured_at) VALUES
    (1, 1, 9.40, 82.0, '2026-12-19 08:18+07'),
    (2, 2, 10.10, 86.5, '2026-12-19 08:23+07')
ON CONFLICT (id) DO NOTHING;

INSERT INTO materi_penyuluhan (id, kegiatan_id, title, summary) VALUES
    (1, 2, 'MPASI Bergizi', 'Pengenalan makanan pendamping ASI untuk balita usia 6 bulan ke atas.')
ON CONFLICT (id) DO NOTHING;

SELECT setval(pg_get_serial_sequence('posyandu','id'),  (SELECT MAX(id) FROM posyandu));
SELECT setval(pg_get_serial_sequence('ibu','id'),       (SELECT MAX(id) FROM ibu));
SELECT setval(pg_get_serial_sequence('pengguna','id'),  (SELECT MAX(id) FROM pengguna));
SELECT setval(pg_get_serial_sequence('balita','id'),    (SELECT MAX(id) FROM balita));
SELECT setval(pg_get_serial_sequence('kegiatan','id'),  (SELECT MAX(id) FROM kegiatan));
SELECT setval(pg_get_serial_sequence('kunjungan','id'), (SELECT MAX(id) FROM kunjungan));
SELECT setval(pg_get_serial_sequence('penimbangan','id'), (SELECT MAX(id) FROM penimbangan));
SELECT setval(pg_get_serial_sequence('materi_penyuluhan','id'), (SELECT MAX(id) FROM materi_penyuluhan));
