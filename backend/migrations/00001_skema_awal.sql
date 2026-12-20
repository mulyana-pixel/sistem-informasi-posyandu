-- Skema awal Sistem Informasi Posyandu: 12 kelas model domain SRS bagian 3.
-- Aturan bisnis yang dijaga database:
--   satu balita hanya satu Kunjungan per Kegiatan,
--   satu balita hanya satu KonfirmasiKehadiran per Kegiatan,
--   satu Kunjungan paling banyak satu Penimbangan,
--   satu data Ibu paling banyak satu akun Portal Ibu (Pengguna.ibu_id unik),
--   berat dan tinggi badan harus lebih besar dari nol.

CREATE TABLE IF NOT EXISTS posyandu (
    id      BIGSERIAL PRIMARY KEY,
    name    TEXT NOT NULL,
    address TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS ibu (
    id    BIGSERIAL PRIMARY KEY,
    name  TEXT NOT NULL,
    phone TEXT
);

CREATE TABLE IF NOT EXISTS pengguna (
    id            BIGSERIAL PRIMARY KEY,
    posyandu_id   BIGINT NOT NULL REFERENCES posyandu(id),
    ibu_id        BIGINT UNIQUE REFERENCES ibu(id),
    name          TEXT NOT NULL,
    username      TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    roles         TEXT[] NOT NULL,
    active        BOOLEAN NOT NULL DEFAULT TRUE,
    CHECK (roles <@ ARRAY['KADER','BIDAN_ADMIN','IBU']::TEXT[]),
    CHECK (cardinality(roles) >= 1)
);

CREATE TABLE IF NOT EXISTS balita (
    id         BIGSERIAL PRIMARY KEY,
    ibu_id     BIGINT NOT NULL REFERENCES ibu(id),
    name       TEXT NOT NULL,
    birth_date DATE NOT NULL,
    sex        TEXT NOT NULL CHECK (sex IN ('LAKI_LAKI','PEREMPUAN'))
);

CREATE TABLE IF NOT EXISTS kegiatan (
    id          BIGSERIAL PRIMARY KEY,
    posyandu_id BIGINT NOT NULL REFERENCES posyandu(id),
    title       TEXT NOT NULL,
    date        DATE NOT NULL,
    start_time  TIME NOT NULL,
    end_time    TIME NOT NULL,
    location    TEXT NOT NULL DEFAULT '',
    CHECK (end_time > start_time)
);

CREATE TABLE IF NOT EXISTS kunjungan (
    id            BIGSERIAL PRIMARY KEY,
    balita_id     BIGINT NOT NULL REFERENCES balita(id),
    kegiatan_id   BIGINT NOT NULL REFERENCES kegiatan(id),
    checked_in_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    recorded_by   TEXT NOT NULL,
    UNIQUE (balita_id, kegiatan_id)
);

CREATE TABLE IF NOT EXISTS penimbangan (
    id           BIGSERIAL PRIMARY KEY,
    kunjungan_id BIGINT NOT NULL UNIQUE REFERENCES kunjungan(id),
    weight_kg    NUMERIC(5,2) NOT NULL CHECK (weight_kg > 0),
    height_cm    NUMERIC(5,2) NOT NULL CHECK (height_cm > 0),
    measured_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS materi_penyuluhan (
    id          BIGSERIAL PRIMARY KEY,
    kegiatan_id BIGINT REFERENCES kegiatan(id),
    title       TEXT NOT NULL,
    summary     TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS imunisasi (
    id        BIGSERIAL PRIMARY KEY,
    balita_id BIGINT NOT NULL REFERENCES balita(id),
    vaccine   TEXT NOT NULL,
    dose      TEXT NOT NULL DEFAULT '',
    given_at  DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS pemberian_vitamin_pmt (
    id        BIGSERIAL PRIMARY KEY,
    balita_id BIGINT NOT NULL REFERENCES balita(id),
    type      TEXT NOT NULL,
    item      TEXT NOT NULL,
    given_at  DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS rujukan (
    id          BIGSERIAL PRIMARY KEY,
    balita_id   BIGINT NOT NULL REFERENCES balita(id),
    destination TEXT NOT NULL,
    reason      TEXT NOT NULL,
    status      TEXT NOT NULL DEFAULT 'MENUNGGU_TINDAK_LANJUT'
                CHECK (status IN ('MENUNGGU_TINDAK_LANJUT','DITINDAKLANJUTI')),
    referred_at DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS konfirmasi_kehadiran (
    id          BIGSERIAL PRIMARY KEY,
    balita_id   BIGINT NOT NULL REFERENCES balita(id),
    kegiatan_id BIGINT NOT NULL REFERENCES kegiatan(id),
    status      TEXT NOT NULL CHECK (status IN ('BERENCANA_HADIR','BATAL')),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (balita_id, kegiatan_id)
);
