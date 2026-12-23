// Berkas ini menangani jadwal kegiatan Posyandu (FR-JADWAL-01 sampai
// FR-JADWAL-03): daftar per bulan, buat, ubah, dan kegiatan berikutnya
// untuk dashboard. Status Selesai atau Akan datang dihitung dari
// tanggalnya, tidak disimpan di database.
package core

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Kegiatan struct {
	ID        int64  `json:"id"`
	Title     string `json:"title"`
	Date      string `json:"date"`
	StartTime string `json:"startTime"`
	EndTime   string `json:"endTime"`
	Location  string `json:"location"`
	Status    string `json:"status"`
}

// StatusKegiatan menghitung status dari tanggal: sudah lewat berarti
// Selesai, hari ini atau mendatang berarti Akan datang (FR-JADWAL-03).
func StatusKegiatan(tanggal string, hariIni time.Time) string {
	if tanggal < hariIni.Format("2006-01-02") {
		return "Selesai"
	}
	return "Akan datang"
}

// PenyimpanJadwal memisahkan handler dari database supaya bisa diuji
// tanpa PostgreSQL.
type PenyimpanJadwal interface {
	DaftarKegiatan(ctx context.Context, posyanduID int64, bulan string) ([]Kegiatan, error)
	BuatKegiatan(ctx context.Context, posyanduID int64, k Kegiatan) (Kegiatan, error)
	UbahKegiatan(ctx context.Context, posyanduID int64, k Kegiatan) (Kegiatan, error)
	KegiatanBerikutnya(ctx context.Context, posyanduID int64, mulai string) (Kegiatan, error)
}

type penyimpanJadwalDB struct{ pool *pgxpool.Pool }

// PenyimpanJadwalDB membuat penyimpan jadwal dari pool PostgreSQL.
func PenyimpanJadwalDB(pool *pgxpool.Pool) PenyimpanJadwal {
	return penyimpanJadwalDB{pool: pool}
}

const kolomKegiatan = `id, title, date::text, to_char(start_time, 'HH24:MI'), to_char(end_time, 'HH24:MI'), location`

func pindaiKegiatan(rows pgx.Rows) ([]Kegiatan, error) {
	daftar := []Kegiatan{}
	for rows.Next() {
		var k Kegiatan
		if err := rows.Scan(&k.ID, &k.Title, &k.Date, &k.StartTime, &k.EndTime, &k.Location); err != nil {
			return nil, err
		}
		daftar = append(daftar, k)
	}
	return daftar, rows.Err()
}

func (d penyimpanJadwalDB) DaftarKegiatan(ctx context.Context, posyanduID int64, bulan string) ([]Kegiatan, error) {
	rows, err := d.pool.Query(ctx, `
		SELECT `+kolomKegiatan+` FROM kegiatan
		WHERE posyandu_id = $1 AND ($2 = '' OR to_char(date, 'YYYY-MM') = $2)
		ORDER BY date, start_time`, posyanduID, bulan)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return pindaiKegiatan(rows)
}

func (d penyimpanJadwalDB) BuatKegiatan(ctx context.Context, posyanduID int64, k Kegiatan) (Kegiatan, error) {
	err := d.pool.QueryRow(ctx, `
		INSERT INTO kegiatan (posyandu_id, title, date, start_time, end_time, location)
		VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
		posyanduID, k.Title, k.Date, k.StartTime, k.EndTime, k.Location).Scan(&k.ID)
	return k, err
}

func (d penyimpanJadwalDB) UbahKegiatan(ctx context.Context, posyanduID int64, k Kegiatan) (Kegiatan, error) {
	tag, err := d.pool.Exec(ctx, `
		UPDATE kegiatan SET title = $3, date = $4, start_time = $5,
			end_time = $6, location = $7
		WHERE id = $1 AND posyandu_id = $2`,
		k.ID, posyanduID, k.Title, k.Date, k.StartTime, k.EndTime, k.Location)
	if err == nil && tag.RowsAffected() == 0 {
		return k, ErrTidakDitemukan
	}
	return k, err
}

func (d penyimpanJadwalDB) KegiatanBerikutnya(ctx context.Context, posyanduID int64, mulai string) (Kegiatan, error) {
	var k Kegiatan
	err := d.pool.QueryRow(ctx, `
		SELECT `+kolomKegiatan+` FROM kegiatan
		WHERE posyandu_id = $1 AND date >= $2
		ORDER BY date, start_time LIMIT 1`, posyanduID, mulai).
		Scan(&k.ID, &k.Title, &k.Date, &k.StartTime, &k.EndTime, &k.Location)
	if errors.Is(err, pgx.ErrNoRows) {
		return k, ErrTidakDitemukan
	}
	return k, err
}

// HandlerJadwal memegang penyimpan jadwal. HariIni bisa diganti saat
// pengujian supaya status kegiatan bisa diperiksa dengan tanggal tetap.
type HandlerJadwal struct {
	Simpan  PenyimpanJadwal
	HariIni func() time.Time
}

func (h HandlerJadwal) hariIni() time.Time {
	if h.HariIni != nil {
		return h.HariIni()
	}
	return time.Now()
}

func (h HandlerJadwal) denganStatus(k Kegiatan) Kegiatan {
	k.Status = StatusKegiatan(k.Date, h.hariIni())
	return k
}

func (h HandlerJadwal) galatSimpan(w http.ResponseWriter, err error) {
	if errors.Is(err, ErrTidakDitemukan) {
		tulisGalat(w, http.StatusNotFound, "kegiatan tidak ditemukan")
		return
	}
	tulisGalat(w, http.StatusInternalServerError, "database tidak bisa dihubungi")
}

type permintaanKegiatan struct {
	Title     string `json:"title"`
	Date      string `json:"date"`
	StartTime string `json:"startTime"`
	EndTime   string `json:"endTime"`
	Location  string `json:"location"`
}

func bacaKegiatan(w http.ResponseWriter, r *http.Request) (Kegiatan, bool) {
	var req permintaanKegiatan
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		tulisGalat(w, http.StatusBadRequest, "isi permintaan tidak valid")
		return Kegiatan{}, false
	}
	req.Title = strings.TrimSpace(req.Title)
	if req.Title == "" {
		tulisGalat(w, http.StatusBadRequest, "judul kegiatan wajib diisi")
		return Kegiatan{}, false
	}
	if _, err := time.Parse("2006-01-02", req.Date); err != nil {
		tulisGalat(w, http.StatusBadRequest, "tanggal harus format YYYY-MM-DD")
		return Kegiatan{}, false
	}
	mulai, errMulai := time.Parse("15:04", req.StartTime)
	selesai, errSelesai := time.Parse("15:04", req.EndTime)
	if errMulai != nil || errSelesai != nil {
		tulisGalat(w, http.StatusBadRequest, "jam harus format HH:MM")
		return Kegiatan{}, false
	}
	if !selesai.After(mulai) {
		tulisGalat(w, http.StatusBadRequest, "jam selesai harus sesudah jam mulai")
		return Kegiatan{}, false
	}
	return Kegiatan{
		Title: req.Title, Date: req.Date, StartTime: req.StartTime,
		EndTime: req.EndTime, Location: strings.TrimSpace(req.Location),
	}, true
}

// DaftarKegiatan menangani GET /api/activities, saring per bulan
// dengan ?month=YYYY-MM.
func (h HandlerJadwal) DaftarKegiatan(w http.ResponseWriter, r *http.Request) {
	bulan := strings.TrimSpace(r.URL.Query().Get("month"))
	if bulan != "" {
		if _, err := time.Parse("2006-01", bulan); err != nil {
			tulisGalat(w, http.StatusBadRequest, "month harus format YYYY-MM")
			return
		}
	}
	p := PenggunaDariKonteks(r.Context())
	daftar, err := h.Simpan.DaftarKegiatan(r.Context(), p.PosyanduID, bulan)
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	for i := range daftar {
		daftar[i] = h.denganStatus(daftar[i])
	}
	tulisJSONData(w, http.StatusOK, map[string]any{"activities": daftar})
}

// BuatKegiatan menangani POST /api/activities.
func (h HandlerJadwal) BuatKegiatan(w http.ResponseWriter, r *http.Request) {
	k, ok := bacaKegiatan(w, r)
	if !ok {
		return
	}
	p := PenggunaDariKonteks(r.Context())
	k, err := h.Simpan.BuatKegiatan(r.Context(), p.PosyanduID, k)
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	tulisJSONData(w, http.StatusCreated, map[string]any{"activity": h.denganStatus(k)})
}

// UbahKegiatan menangani PUT /api/activities/{id}.
func (h HandlerJadwal) UbahKegiatan(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		tulisGalat(w, http.StatusBadRequest, "id kegiatan tidak valid")
		return
	}
	k, ok := bacaKegiatan(w, r)
	if !ok {
		return
	}
	k.ID = id
	p := PenggunaDariKonteks(r.Context())
	k, err = h.Simpan.UbahKegiatan(r.Context(), p.PosyanduID, k)
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	tulisJSONData(w, http.StatusOK, map[string]any{"activity": h.denganStatus(k)})
}

// KegiatanBerikutnya menangani GET /api/activities/next: satu kegiatan
// terdekat yang belum lewat, untuk dashboard (FR-JADWAL-02).
func (h HandlerJadwal) KegiatanBerikutnya(w http.ResponseWriter, r *http.Request) {
	p := PenggunaDariKonteks(r.Context())
	mulai := h.hariIni().Format("2006-01-02")
	k, err := h.Simpan.KegiatanBerikutnya(r.Context(), p.PosyanduID, mulai)
	if errors.Is(err, ErrTidakDitemukan) {
		tulisJSONData(w, http.StatusOK, map[string]any{"activity": nil})
		return
	}
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	tulisJSONData(w, http.StatusOK, map[string]any{"activity": h.denganStatus(k)})
}
