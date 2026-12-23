// Berkas ini menangani layanan tambahan (fitur variabel): imunisasi
// (FR-IMUN-01, FR-IMUN-02), vitamin dan PMT (FR-VIT-01, FR-VIT-02),
// materi penyuluhan (FR-SULUH-01), dan rujukan ke Puskesmas
// (FR-RUJUK-01, FR-RUJUK-02). Endpoint tiap fitur hanya ada bila
// fitur itu dipilih pada konfigurasi produk.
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

type Imunisasi struct {
	ID        int64  `json:"id"`
	ChildID   int64  `json:"childId"`
	ChildName string `json:"childName"`
	Vaccine   string `json:"vaccine"`
	Dose      string `json:"dose"`
	GivenAt   string `json:"givenAt"`
}

type VitaminPMT struct {
	ID        int64  `json:"id"`
	ChildID   int64  `json:"childId"`
	ChildName string `json:"childName"`
	Type      string `json:"type"`
	Item      string `json:"item"`
	GivenAt   string `json:"givenAt"`
}

type MateriPenyuluhan struct {
	ID         int64  `json:"id"`
	ActivityID *int64 `json:"activityId,omitempty"`
	Title      string `json:"title"`
	Summary    string `json:"summary"`
}

type Rujukan struct {
	ID          int64  `json:"id"`
	ChildID     int64  `json:"childId"`
	ChildName   string `json:"childName"`
	Destination string `json:"destination"`
	Reason      string `json:"reason"`
	Status      string `json:"status"`
	ReferredAt  string `json:"referredAt"`
}

// PenyimpanLayanan memisahkan handler dari database supaya bisa
// diuji tanpa PostgreSQL.
type PenyimpanLayanan interface {
	DaftarImunisasi(ctx context.Context, balitaID int64) ([]Imunisasi, error)
	BuatImunisasi(ctx context.Context, i Imunisasi) (Imunisasi, error)
	DaftarVitaminPMT(ctx context.Context, balitaID int64) ([]VitaminPMT, error)
	BuatVitaminPMT(ctx context.Context, v VitaminPMT) (VitaminPMT, error)
	DaftarMateri(ctx context.Context) ([]MateriPenyuluhan, error)
	BuatMateri(ctx context.Context, m MateriPenyuluhan) (MateriPenyuluhan, error)
	DaftarRujukan(ctx context.Context, balitaID int64) ([]Rujukan, error)
	BuatRujukan(ctx context.Context, r Rujukan) (Rujukan, error)
	UbahStatusRujukan(ctx context.Context, id int64, status string) (Rujukan, error)
}

type penyimpanLayananDB struct{ pool *pgxpool.Pool }

// PenyimpanLayananDB membuat penyimpan layanan dari pool PostgreSQL.
func PenyimpanLayananDB(pool *pgxpool.Pool) PenyimpanLayanan {
	return penyimpanLayananDB{pool: pool}
}

func (d penyimpanLayananDB) DaftarImunisasi(ctx context.Context, balitaID int64) ([]Imunisasi, error) {
	rows, err := d.pool.Query(ctx, `
		SELECT i.id, i.balita_id, b.name, i.vaccine, i.dose, i.given_at::text
		FROM imunisasi i JOIN balita b ON b.id = i.balita_id
		WHERE ($1 = 0 OR i.balita_id = $1)
		ORDER BY i.given_at DESC, i.id DESC`, balitaID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	daftar := []Imunisasi{}
	for rows.Next() {
		var i Imunisasi
		if err := rows.Scan(&i.ID, &i.ChildID, &i.ChildName, &i.Vaccine, &i.Dose, &i.GivenAt); err != nil {
			return nil, err
		}
		daftar = append(daftar, i)
	}
	return daftar, rows.Err()
}

func (d penyimpanLayananDB) BuatImunisasi(ctx context.Context, i Imunisasi) (Imunisasi, error) {
	err := d.pool.QueryRow(ctx, `
		INSERT INTO imunisasi (balita_id, vaccine, dose, given_at)
		SELECT id, $2, $3, $4 FROM balita WHERE id = $1
		RETURNING id`, i.ChildID, i.Vaccine, i.Dose, i.GivenAt).Scan(&i.ID)
	if errors.Is(err, pgx.ErrNoRows) {
		return i, ErrTidakDitemukan
	}
	return i, err
}

func (d penyimpanLayananDB) DaftarVitaminPMT(ctx context.Context, balitaID int64) ([]VitaminPMT, error) {
	rows, err := d.pool.Query(ctx, `
		SELECT v.id, v.balita_id, b.name, v.type, v.item, v.given_at::text
		FROM pemberian_vitamin_pmt v JOIN balita b ON b.id = v.balita_id
		WHERE ($1 = 0 OR v.balita_id = $1)
		ORDER BY v.given_at DESC, v.id DESC`, balitaID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	daftar := []VitaminPMT{}
	for rows.Next() {
		var v VitaminPMT
		if err := rows.Scan(&v.ID, &v.ChildID, &v.ChildName, &v.Type, &v.Item, &v.GivenAt); err != nil {
			return nil, err
		}
		daftar = append(daftar, v)
	}
	return daftar, rows.Err()
}

func (d penyimpanLayananDB) BuatVitaminPMT(ctx context.Context, v VitaminPMT) (VitaminPMT, error) {
	err := d.pool.QueryRow(ctx, `
		INSERT INTO pemberian_vitamin_pmt (balita_id, type, item, given_at)
		SELECT id, $2, $3, $4 FROM balita WHERE id = $1
		RETURNING id`, v.ChildID, v.Type, v.Item, v.GivenAt).Scan(&v.ID)
	if errors.Is(err, pgx.ErrNoRows) {
		return v, ErrTidakDitemukan
	}
	return v, err
}

func (d penyimpanLayananDB) DaftarMateri(ctx context.Context) ([]MateriPenyuluhan, error) {
	rows, err := d.pool.Query(ctx, `
		SELECT id, kegiatan_id, title, summary FROM materi_penyuluhan
		ORDER BY id DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	daftar := []MateriPenyuluhan{}
	for rows.Next() {
		var m MateriPenyuluhan
		if err := rows.Scan(&m.ID, &m.ActivityID, &m.Title, &m.Summary); err != nil {
			return nil, err
		}
		daftar = append(daftar, m)
	}
	return daftar, rows.Err()
}

func (d penyimpanLayananDB) BuatMateri(ctx context.Context, m MateriPenyuluhan) (MateriPenyuluhan, error) {
	err := d.pool.QueryRow(ctx, `
		INSERT INTO materi_penyuluhan (kegiatan_id, title, summary)
		VALUES ($1, $2, $3) RETURNING id`,
		m.ActivityID, m.Title, m.Summary).Scan(&m.ID)
	return m, err
}

const kolomRujukan = `r.id, r.balita_id, b.name, r.destination, r.reason, r.status, r.referred_at::text`

func pindaiRujukan(scan func(...any) error) (Rujukan, error) {
	var r Rujukan
	err := scan(&r.ID, &r.ChildID, &r.ChildName, &r.Destination, &r.Reason, &r.Status, &r.ReferredAt)
	return r, err
}

func (d penyimpanLayananDB) DaftarRujukan(ctx context.Context, balitaID int64) ([]Rujukan, error) {
	rows, err := d.pool.Query(ctx, `
		SELECT `+kolomRujukan+`
		FROM rujukan r JOIN balita b ON b.id = r.balita_id
		WHERE ($1 = 0 OR r.balita_id = $1)
		ORDER BY r.referred_at DESC, r.id DESC`, balitaID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	daftar := []Rujukan{}
	for rows.Next() {
		r, err := pindaiRujukan(rows.Scan)
		if err != nil {
			return nil, err
		}
		daftar = append(daftar, r)
	}
	return daftar, rows.Err()
}

func (d penyimpanLayananDB) BuatRujukan(ctx context.Context, r Rujukan) (Rujukan, error) {
	err := d.pool.QueryRow(ctx, `
		INSERT INTO rujukan (balita_id, destination, reason)
		SELECT id, $2, $3 FROM balita WHERE id = $1
		RETURNING id, status, referred_at::text`,
		r.ChildID, r.Destination, r.Reason).Scan(&r.ID, &r.Status, &r.ReferredAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return r, ErrTidakDitemukan
	}
	return r, err
}

func (d penyimpanLayananDB) UbahStatusRujukan(ctx context.Context, id int64, status string) (Rujukan, error) {
	row := d.pool.QueryRow(ctx, `
		UPDATE rujukan r SET status = $2
		FROM balita b
		WHERE r.id = $1 AND b.id = r.balita_id
		RETURNING `+kolomRujukan, id, status)
	r, err := pindaiRujukan(row.Scan)
	if errors.Is(err, pgx.ErrNoRows) {
		return r, ErrTidakDitemukan
	}
	return r, err
}

// HandlerLayanan memegang penyimpan layanan tambahan.
type HandlerLayanan struct{ Simpan PenyimpanLayanan }

func (h HandlerLayanan) galatSimpan(w http.ResponseWriter, err error) {
	if errors.Is(err, ErrTidakDitemukan) {
		tulisGalat(w, http.StatusNotFound, "balita atau data tidak ditemukan")
		return
	}
	tulisGalat(w, http.StatusInternalServerError, "database tidak bisa dihubungi")
}

func saringBalita(r *http.Request) int64 {
	id, _ := strconv.ParseInt(r.URL.Query().Get("childId"), 10, 64)
	return id
}

func tanggalValid(w http.ResponseWriter, tanggal string) bool {
	if _, err := time.Parse("2006-01-02", tanggal); err != nil {
		tulisGalat(w, http.StatusBadRequest, "tanggal harus format YYYY-MM-DD")
		return false
	}
	return true
}

// DaftarImunisasi menangani GET /api/immunizations, saring ?childId=.
func (h HandlerLayanan) DaftarImunisasi(w http.ResponseWriter, r *http.Request) {
	daftar, err := h.Simpan.DaftarImunisasi(r.Context(), saringBalita(r))
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	tulisJSONData(w, http.StatusOK, map[string]any{"immunizations": daftar})
}

// BuatImunisasi menangani POST /api/immunizations.
func (h HandlerLayanan) BuatImunisasi(w http.ResponseWriter, r *http.Request) {
	var req Imunisasi
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		tulisGalat(w, http.StatusBadRequest, "isi permintaan tidak valid")
		return
	}
	req.Vaccine = strings.TrimSpace(req.Vaccine)
	req.Dose = strings.TrimSpace(req.Dose)
	if req.ChildID <= 0 || req.Vaccine == "" {
		tulisGalat(w, http.StatusBadRequest, "childId dan vaccine wajib diisi")
		return
	}
	if !tanggalValid(w, req.GivenAt) {
		return
	}
	i, err := h.Simpan.BuatImunisasi(r.Context(), req)
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	tulisJSONData(w, http.StatusCreated, map[string]any{"immunization": i})
}

// DaftarVitaminPMT menangani GET /api/supplements, saring ?childId=.
func (h HandlerLayanan) DaftarVitaminPMT(w http.ResponseWriter, r *http.Request) {
	daftar, err := h.Simpan.DaftarVitaminPMT(r.Context(), saringBalita(r))
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	tulisJSONData(w, http.StatusOK, map[string]any{"supplements": daftar})
}

// BuatVitaminPMT menangani POST /api/supplements.
func (h HandlerLayanan) BuatVitaminPMT(w http.ResponseWriter, r *http.Request) {
	var req VitaminPMT
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		tulisGalat(w, http.StatusBadRequest, "isi permintaan tidak valid")
		return
	}
	req.Type = strings.TrimSpace(req.Type)
	req.Item = strings.TrimSpace(req.Item)
	if req.ChildID <= 0 || req.Type == "" || req.Item == "" {
		tulisGalat(w, http.StatusBadRequest, "childId, type, dan item wajib diisi")
		return
	}
	if !tanggalValid(w, req.GivenAt) {
		return
	}
	v, err := h.Simpan.BuatVitaminPMT(r.Context(), req)
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	tulisJSONData(w, http.StatusCreated, map[string]any{"supplement": v})
}

// DaftarMateri menangani GET /api/counseling-materials.
func (h HandlerLayanan) DaftarMateri(w http.ResponseWriter, r *http.Request) {
	daftar, err := h.Simpan.DaftarMateri(r.Context())
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	tulisJSONData(w, http.StatusOK, map[string]any{"materials": daftar})
}

// BuatMateri menangani POST /api/counseling-materials.
func (h HandlerLayanan) BuatMateri(w http.ResponseWriter, r *http.Request) {
	var req MateriPenyuluhan
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		tulisGalat(w, http.StatusBadRequest, "isi permintaan tidak valid")
		return
	}
	req.Title = strings.TrimSpace(req.Title)
	req.Summary = strings.TrimSpace(req.Summary)
	if req.Title == "" {
		tulisGalat(w, http.StatusBadRequest, "title wajib diisi")
		return
	}
	m, err := h.Simpan.BuatMateri(r.Context(), req)
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	tulisJSONData(w, http.StatusCreated, map[string]any{"material": m})
}

// DaftarRujukan menangani GET /api/referrals, saring ?childId=.
func (h HandlerLayanan) DaftarRujukan(w http.ResponseWriter, r *http.Request) {
	daftar, err := h.Simpan.DaftarRujukan(r.Context(), saringBalita(r))
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	tulisJSONData(w, http.StatusOK, map[string]any{"referrals": daftar})
}

// BuatRujukan menangani POST /api/referrals.
func (h HandlerLayanan) BuatRujukan(w http.ResponseWriter, r *http.Request) {
	var req Rujukan
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		tulisGalat(w, http.StatusBadRequest, "isi permintaan tidak valid")
		return
	}
	req.Destination = strings.TrimSpace(req.Destination)
	req.Reason = strings.TrimSpace(req.Reason)
	if req.ChildID <= 0 || req.Reason == "" {
		tulisGalat(w, http.StatusBadRequest, "childId dan reason wajib diisi")
		return
	}
	if req.Destination == "" {
		req.Destination = "Puskesmas"
	}
	rujukan, err := h.Simpan.BuatRujukan(r.Context(), req)
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	tulisJSONData(w, http.StatusCreated, map[string]any{"referral": rujukan})
}

// UbahStatusRujukan menangani PATCH /api/referrals/{id}, isi {status}.
func (h HandlerLayanan) UbahStatusRujukan(w http.ResponseWriter, r *http.Request) {
	id, ok := idPath(w, r, "id rujukan tidak valid")
	if !ok {
		return
	}
	var req struct {
		Status string `json:"status"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil ||
		(req.Status != "MENUNGGU_TINDAK_LANJUT" && req.Status != "DITINDAKLANJUTI") {
		tulisGalat(w, http.StatusBadRequest,
			"status harus MENUNGGU_TINDAK_LANJUT atau DITINDAKLANJUTI")
		return
	}
	rujukan, err := h.Simpan.UbahStatusRujukan(r.Context(), id, req.Status)
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	tulisJSONData(w, http.StatusOK, map[string]any{"referral": rujukan})
}
