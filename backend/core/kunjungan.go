// Berkas ini menangani kunjungan dan penimbangan (FR-KUNJ-01,
// FR-KUNJ-02, FR-TIMBANG-01, FR-TIMBANG-02): check-in resmi balita
// pada satu kegiatan, daftar kunjungan kegiatan itu, dan pencatatan
// berat serta tinggi badan. Satu balita hanya satu kunjungan per
// kegiatan dan satu kunjungan paling banyak satu penimbangan; aturan
// itu juga dijaga database.
package core

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Penimbangan struct {
	WeightKg float64 `json:"weightKg"`
	HeightCm float64 `json:"heightCm"`
}

type Kunjungan struct {
	ID          int64        `json:"id"`
	ChildID     int64        `json:"childId"`
	ChildName   string       `json:"childName"`
	MotherName  string       `json:"motherName"`
	CheckedIn   bool         `json:"checkedIn"`
	Measurement *Penimbangan `json:"measurement,omitempty"`
}

var ErrSudahCheckIn = errors.New("balita sudah check-in pada kegiatan ini")

// PenyimpanKunjungan memisahkan handler dari database supaya bisa
// diuji tanpa PostgreSQL.
type PenyimpanKunjungan interface {
	DaftarKunjungan(ctx context.Context, posyanduID, kegiatanID int64) ([]Kunjungan, error)
	CheckIn(ctx context.Context, posyanduID, kegiatanID, balitaID int64, dicatatOleh string) (Kunjungan, error)
	CatatPenimbangan(ctx context.Context, posyanduID, kunjunganID int64, p Penimbangan) (Kunjungan, error)
}

type penyimpanKunjunganDB struct{ pool *pgxpool.Pool }

// PenyimpanKunjunganDB membuat penyimpan kunjungan dari pool PostgreSQL.
func PenyimpanKunjunganDB(pool *pgxpool.Pool) PenyimpanKunjungan {
	return penyimpanKunjunganDB{pool: pool}
}

const kolomKunjungan = `k.id, k.balita_id, b.name, i.name, p.weight_kg, p.height_cm`

func pindaiKunjungan(scan func(...any) error) (Kunjungan, error) {
	var k Kunjungan
	var berat, tinggi *float64
	err := scan(&k.ID, &k.ChildID, &k.ChildName, &k.MotherName, &berat, &tinggi)
	if err != nil {
		return k, err
	}
	k.CheckedIn = true
	if berat != nil && tinggi != nil {
		k.Measurement = &Penimbangan{WeightKg: *berat, HeightCm: *tinggi}
	}
	return k, nil
}

func (d penyimpanKunjunganDB) DaftarKunjungan(ctx context.Context, posyanduID, kegiatanID int64) ([]Kunjungan, error) {
	// Kegiatan harus ada dan milik posyandu pengguna, supaya daftar
	// kosong tidak menyembunyikan kegiatan yang salah alamat.
	var ada bool
	err := d.pool.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM kegiatan WHERE id = $1 AND posyandu_id = $2)`,
		kegiatanID, posyanduID).Scan(&ada)
	if err != nil {
		return nil, err
	}
	if !ada {
		return nil, ErrTidakDitemukan
	}
	rows, err := d.pool.Query(ctx, `
		SELECT `+kolomKunjungan+`
		FROM kunjungan k
		JOIN balita b ON b.id = k.balita_id
		JOIN ibu i ON i.id = b.ibu_id
		LEFT JOIN penimbangan p ON p.kunjungan_id = k.id
		WHERE k.kegiatan_id = $1
		ORDER BY b.name`, kegiatanID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	daftar := []Kunjungan{}
	for rows.Next() {
		k, err := pindaiKunjungan(rows.Scan)
		if err != nil {
			return nil, err
		}
		daftar = append(daftar, k)
	}
	return daftar, rows.Err()
}

func (d penyimpanKunjunganDB) CheckIn(ctx context.Context, posyanduID, kegiatanID, balitaID int64, dicatatOleh string) (Kunjungan, error) {
	var k Kunjungan
	err := d.pool.QueryRow(ctx, `
		INSERT INTO kunjungan (balita_id, kegiatan_id, recorded_by)
		SELECT b.id, g.id, $4
		FROM balita b, kegiatan g
		WHERE b.id = $3 AND g.id = $2 AND g.posyandu_id = $1
		RETURNING id`, posyanduID, kegiatanID, balitaID, dicatatOleh).Scan(&k.ID)
	if errors.Is(err, pgx.ErrNoRows) {
		return k, ErrTidakDitemukan
	}
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23505" {
		return k, ErrSudahCheckIn
	}
	if err != nil {
		return k, err
	}
	return d.satuKunjungan(ctx, k.ID)
}

func (d penyimpanKunjunganDB) CatatPenimbangan(ctx context.Context, posyanduID, kunjunganID int64, p Penimbangan) (Kunjungan, error) {
	// POST yang sama dipakai untuk mencatat dan mengoreksi: baris
	// penimbangan kunjungan itu dibuat atau diperbarui.
	tag, err := d.pool.Exec(ctx, `
		INSERT INTO penimbangan (kunjungan_id, weight_kg, height_cm)
		SELECT k.id, $3, $4
		FROM kunjungan k
		JOIN kegiatan g ON g.id = k.kegiatan_id
		WHERE k.id = $2 AND g.posyandu_id = $1
		ON CONFLICT (kunjungan_id) DO UPDATE
		SET weight_kg = EXCLUDED.weight_kg, height_cm = EXCLUDED.height_cm,
			measured_at = now()`,
		posyanduID, kunjunganID, p.WeightKg, p.HeightCm)
	if err != nil {
		return Kunjungan{}, err
	}
	if tag.RowsAffected() == 0 {
		return Kunjungan{}, ErrTidakDitemukan
	}
	return d.satuKunjungan(ctx, kunjunganID)
}

func (d penyimpanKunjunganDB) satuKunjungan(ctx context.Context, id int64) (Kunjungan, error) {
	row := d.pool.QueryRow(ctx, `
		SELECT `+kolomKunjungan+`
		FROM kunjungan k
		JOIN balita b ON b.id = k.balita_id
		JOIN ibu i ON i.id = b.ibu_id
		LEFT JOIN penimbangan p ON p.kunjungan_id = k.id
		WHERE k.id = $1`, id)
	k, err := pindaiKunjungan(row.Scan)
	if errors.Is(err, pgx.ErrNoRows) {
		return k, ErrTidakDitemukan
	}
	return k, err
}

// HandlerKunjungan memegang penyimpan kunjungan.
type HandlerKunjungan struct{ Simpan PenyimpanKunjungan }

func (h HandlerKunjungan) galatSimpan(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, ErrSudahCheckIn):
		tulisGalat(w, http.StatusConflict, "balita sudah check-in pada kegiatan ini")
	case errors.Is(err, ErrTidakDitemukan):
		tulisGalat(w, http.StatusNotFound, "kegiatan, balita, atau kunjungan tidak ditemukan")
	default:
		tulisGalat(w, http.StatusInternalServerError, "database tidak bisa dihubungi")
	}
}

func idPath(w http.ResponseWriter, r *http.Request, pesan string) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		tulisGalat(w, http.StatusBadRequest, pesan)
		return 0, false
	}
	return id, true
}

// DaftarKunjungan menangani GET /api/activities/{id}/visits.
func (h HandlerKunjungan) DaftarKunjungan(w http.ResponseWriter, r *http.Request) {
	kegiatanID, ok := idPath(w, r, "id kegiatan tidak valid")
	if !ok {
		return
	}
	p := PenggunaDariKonteks(r.Context())
	daftar, err := h.Simpan.DaftarKunjungan(r.Context(), p.PosyanduID, kegiatanID)
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	tulisJSONData(w, http.StatusOK, map[string]any{"visits": daftar})
}

// CheckIn menangani POST /api/activities/{id}/check-ins, isi {childId}.
func (h HandlerKunjungan) CheckIn(w http.ResponseWriter, r *http.Request) {
	kegiatanID, ok := idPath(w, r, "id kegiatan tidak valid")
	if !ok {
		return
	}
	var req struct {
		ChildID int64 `json:"childId"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.ChildID <= 0 {
		tulisGalat(w, http.StatusBadRequest, "childId wajib diisi")
		return
	}
	p := PenggunaDariKonteks(r.Context())
	k, err := h.Simpan.CheckIn(r.Context(), p.PosyanduID, kegiatanID, req.ChildID, p.Username)
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	tulisJSONData(w, http.StatusCreated, map[string]any{"visit": k})
}

// CatatPenimbangan menangani POST /api/visits/{id}/measurement,
// isi {weightKg, heightCm}; keduanya harus lebih besar dari nol.
func (h HandlerKunjungan) CatatPenimbangan(w http.ResponseWriter, r *http.Request) {
	kunjunganID, ok := idPath(w, r, "id kunjungan tidak valid")
	if !ok {
		return
	}
	var req Penimbangan
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		tulisGalat(w, http.StatusBadRequest, "isi permintaan tidak valid")
		return
	}
	if req.WeightKg <= 0 || req.HeightCm <= 0 {
		tulisGalat(w, http.StatusBadRequest, "berat dan tinggi badan harus lebih besar dari nol")
		return
	}
	p := PenggunaDariKonteks(r.Context())
	k, err := h.Simpan.CatatPenimbangan(r.Context(), p.PosyanduID, kunjunganID, req)
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	tulisJSONData(w, http.StatusOK, map[string]any{"visit": k})
}
