// Berkas ini menangani data ibu dan balita (FR-DATA-01, FR-DATA-02):
// daftar, cari, tambah, ubah, dan detail balita beserta riwayat
// penimbangannya. Nomor HP ibu hanya dicatat dan ditampilkan bila
// fitur Data Kontak Ibu aktif pada konfigurasi produk (FR-DATA-03).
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

type Ibu struct {
	ID    int64   `json:"id"`
	Name  string  `json:"name"`
	Phone *string `json:"phone,omitempty"`
}

type Balita struct {
	ID         int64  `json:"id"`
	MotherID   int64  `json:"motherId"`
	MotherName string `json:"motherName"`
	Name       string `json:"name"`
	BirthDate  string `json:"birthDate"`
	Sex        string `json:"sex"`
}

type RiwayatPenimbangan struct {
	ID         int64   `json:"id"`
	ActivityID int64   `json:"activityId"`
	Date       string  `json:"date"`
	WeightKg   float64 `json:"weightKg"`
	HeightCm   float64 `json:"heightCm"`
}

var (
	ErrTidakDitemukan = errors.New("data tidak ditemukan")
	ErrIbuTidakAda    = errors.New("ibu tidak terdaftar")
)

// PenyimpanData memisahkan handler dari database supaya bisa diuji
// tanpa PostgreSQL, sama seperti PencariPengguna pada login.
type PenyimpanData interface {
	DaftarIbu(ctx context.Context, cari string) ([]Ibu, error)
	BuatIbu(ctx context.Context, ibu Ibu) (Ibu, error)
	UbahIbu(ctx context.Context, ibu Ibu) (Ibu, error)
	DaftarBalita(ctx context.Context, cari string) ([]Balita, error)
	BuatBalita(ctx context.Context, balita Balita) (Balita, error)
	UbahBalita(ctx context.Context, balita Balita) (Balita, error)
	DetailBalita(ctx context.Context, id int64) (Balita, []RiwayatPenimbangan, error)
}

type penyimpanDB struct{ pool *pgxpool.Pool }

// PenyimpanDataDB membuat penyimpan data dari pool PostgreSQL.
func PenyimpanDataDB(pool *pgxpool.Pool) PenyimpanData {
	return penyimpanDB{pool: pool}
}

func (d penyimpanDB) DaftarIbu(ctx context.Context, cari string) ([]Ibu, error) {
	rows, err := d.pool.Query(ctx, `
		SELECT id, name, phone FROM ibu
		WHERE $1 = '' OR name ILIKE '%' || $1 || '%'
		ORDER BY name`, cari)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	daftar := []Ibu{}
	for rows.Next() {
		var ibu Ibu
		if err := rows.Scan(&ibu.ID, &ibu.Name, &ibu.Phone); err != nil {
			return nil, err
		}
		daftar = append(daftar, ibu)
	}
	return daftar, rows.Err()
}

func (d penyimpanDB) BuatIbu(ctx context.Context, ibu Ibu) (Ibu, error) {
	err := d.pool.QueryRow(ctx, `
		INSERT INTO ibu (name, phone) VALUES ($1, $2) RETURNING id`,
		ibu.Name, ibu.Phone).Scan(&ibu.ID)
	return ibu, err
}

func (d penyimpanDB) UbahIbu(ctx context.Context, ibu Ibu) (Ibu, error) {
	tag, err := d.pool.Exec(ctx, `
		UPDATE ibu SET name = $2, phone = $3 WHERE id = $1`,
		ibu.ID, ibu.Name, ibu.Phone)
	if err == nil && tag.RowsAffected() == 0 {
		return ibu, ErrTidakDitemukan
	}
	return ibu, err
}

const kolomBalita = `b.id, b.ibu_id, i.name, b.name, b.birth_date::text, b.sex`

func (d penyimpanDB) DaftarBalita(ctx context.Context, cari string) ([]Balita, error) {
	rows, err := d.pool.Query(ctx, `
		SELECT `+kolomBalita+` FROM balita b JOIN ibu i ON i.id = b.ibu_id
		WHERE $1 = '' OR b.name ILIKE '%' || $1 || '%' OR i.name ILIKE '%' || $1 || '%'
		ORDER BY b.name`, cari)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	daftar := []Balita{}
	for rows.Next() {
		var b Balita
		if err := rows.Scan(&b.ID, &b.MotherID, &b.MotherName, &b.Name, &b.BirthDate, &b.Sex); err != nil {
			return nil, err
		}
		daftar = append(daftar, b)
	}
	return daftar, rows.Err()
}

func (d penyimpanDB) ibuAda(ctx context.Context, id int64) (bool, error) {
	var ada bool
	err := d.pool.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM ibu WHERE id = $1)`, id).Scan(&ada)
	return ada, err
}

func (d penyimpanDB) namaIbu(ctx context.Context, id int64) (string, error) {
	var nama string
	err := d.pool.QueryRow(ctx, `SELECT name FROM ibu WHERE id = $1`, id).Scan(&nama)
	return nama, err
}

func (d penyimpanDB) BuatBalita(ctx context.Context, b Balita) (Balita, error) {
	ada, err := d.ibuAda(ctx, b.MotherID)
	if err != nil {
		return b, err
	}
	if !ada {
		return b, ErrIbuTidakAda
	}
	err = d.pool.QueryRow(ctx, `
		INSERT INTO balita (ibu_id, name, birth_date, sex)
		VALUES ($1, $2, $3, $4) RETURNING id`,
		b.MotherID, b.Name, b.BirthDate, b.Sex).Scan(&b.ID)
	if err != nil {
		return b, err
	}
	b.MotherName, err = d.namaIbu(ctx, b.MotherID)
	return b, err
}

func (d penyimpanDB) UbahBalita(ctx context.Context, b Balita) (Balita, error) {
	ada, err := d.ibuAda(ctx, b.MotherID)
	if err != nil {
		return b, err
	}
	if !ada {
		return b, ErrIbuTidakAda
	}
	tag, err := d.pool.Exec(ctx, `
		UPDATE balita SET ibu_id = $2, name = $3, birth_date = $4, sex = $5
		WHERE id = $1`, b.ID, b.MotherID, b.Name, b.BirthDate, b.Sex)
	if err != nil {
		return b, err
	}
	if tag.RowsAffected() == 0 {
		return b, ErrTidakDitemukan
	}
	b.MotherName, err = d.namaIbu(ctx, b.MotherID)
	return b, err
}

func (d penyimpanDB) DetailBalita(ctx context.Context, id int64) (Balita, []RiwayatPenimbangan, error) {
	var b Balita
	err := d.pool.QueryRow(ctx, `
		SELECT `+kolomBalita+` FROM balita b JOIN ibu i ON i.id = b.ibu_id
		WHERE b.id = $1`, id).
		Scan(&b.ID, &b.MotherID, &b.MotherName, &b.Name, &b.BirthDate, &b.Sex)
	if errors.Is(err, pgx.ErrNoRows) {
		return b, nil, ErrTidakDitemukan
	}
	if err != nil {
		return b, nil, err
	}
	rows, err := d.pool.Query(ctx, `
		SELECT p.id, k.kegiatan_id, kg.date::text, p.weight_kg, p.height_cm
		FROM penimbangan p
		JOIN kunjungan k ON k.id = p.kunjungan_id
		JOIN kegiatan kg ON kg.id = k.kegiatan_id
		WHERE k.balita_id = $1
		ORDER BY kg.date`, id)
	if err != nil {
		return b, nil, err
	}
	defer rows.Close()
	riwayat := []RiwayatPenimbangan{}
	for rows.Next() {
		var r RiwayatPenimbangan
		if err := rows.Scan(&r.ID, &r.ActivityID, &r.Date, &r.WeightKg, &r.HeightCm); err != nil {
			return b, nil, err
		}
		riwayat = append(riwayat, r)
	}
	return b, riwayat, rows.Err()
}

// HandlerData memegang penyimpan data dan status fitur Data Kontak Ibu.
type HandlerData struct {
	Simpan      PenyimpanData
	KontakAktif bool
}

func tulisJSONData(w http.ResponseWriter, status int, isi any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(isi)
}

func (h HandlerData) galatSimpan(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, ErrTidakDitemukan):
		tulisGalat(w, http.StatusNotFound, "data tidak ditemukan")
	case errors.Is(err, ErrIbuTidakAda):
		tulisGalat(w, http.StatusBadRequest, "ibu tidak terdaftar, pilih ibu yang sudah ada")
	default:
		tulisGalat(w, http.StatusInternalServerError, "database tidak bisa dihubungi")
	}
}

// tanpaKontak menyembunyikan nomor HP bila fitur Data Kontak Ibu mati.
func (h HandlerData) tanpaKontak(ibu Ibu) Ibu {
	if !h.KontakAktif {
		ibu.Phone = nil
	}
	return ibu
}

type permintaanIbu struct {
	Name  string  `json:"name"`
	Phone *string `json:"phone"`
}

func (h HandlerData) bacaIbu(w http.ResponseWriter, r *http.Request) (Ibu, bool) {
	var req permintaanIbu
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		tulisGalat(w, http.StatusBadRequest, "isi permintaan tidak valid")
		return Ibu{}, false
	}
	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" {
		tulisGalat(w, http.StatusBadRequest, "nama ibu wajib diisi")
		return Ibu{}, false
	}
	if req.Phone != nil {
		nomor := strings.TrimSpace(*req.Phone)
		if nomor == "" {
			req.Phone = nil
		} else {
			req.Phone = &nomor
		}
	}
	if req.Phone != nil && !h.KontakAktif {
		tulisGalat(w, http.StatusBadRequest,
			"nomor HP tidak dicatat pada konfigurasi produk ini")
		return Ibu{}, false
	}
	return Ibu{Name: req.Name, Phone: req.Phone}, true
}

// DaftarIbu menangani GET /api/mothers, pencarian lewat ?q=nama.
func (h HandlerData) DaftarIbu(w http.ResponseWriter, r *http.Request) {
	daftar, err := h.Simpan.DaftarIbu(r.Context(), strings.TrimSpace(r.URL.Query().Get("q")))
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	for i := range daftar {
		daftar[i] = h.tanpaKontak(daftar[i])
	}
	tulisJSONData(w, http.StatusOK, map[string]any{"mothers": daftar})
}

// BuatIbu menangani POST /api/mothers.
func (h HandlerData) BuatIbu(w http.ResponseWriter, r *http.Request) {
	ibu, ok := h.bacaIbu(w, r)
	if !ok {
		return
	}
	ibu, err := h.Simpan.BuatIbu(r.Context(), ibu)
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	tulisJSONData(w, http.StatusCreated, map[string]any{"mother": h.tanpaKontak(ibu)})
}

// UbahIbu menangani PUT /api/mothers/{id}.
func (h HandlerData) UbahIbu(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		tulisGalat(w, http.StatusBadRequest, "id ibu tidak valid")
		return
	}
	ibu, ok := h.bacaIbu(w, r)
	if !ok {
		return
	}
	ibu.ID = id
	ibu, err = h.Simpan.UbahIbu(r.Context(), ibu)
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	tulisJSONData(w, http.StatusOK, map[string]any{"mother": h.tanpaKontak(ibu)})
}

type permintaanBalita struct {
	MotherID  int64  `json:"motherId"`
	Name      string `json:"name"`
	BirthDate string `json:"birthDate"`
	Sex       string `json:"sex"`
}

func bacaBalita(w http.ResponseWriter, r *http.Request) (Balita, bool) {
	var req permintaanBalita
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		tulisGalat(w, http.StatusBadRequest, "isi permintaan tidak valid")
		return Balita{}, false
	}
	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" {
		tulisGalat(w, http.StatusBadRequest, "nama balita wajib diisi")
		return Balita{}, false
	}
	if req.MotherID <= 0 {
		tulisGalat(w, http.StatusBadRequest, "ibu wajib dipilih")
		return Balita{}, false
	}
	lahir, err := time.Parse("2006-01-02", req.BirthDate)
	if err != nil {
		tulisGalat(w, http.StatusBadRequest, "tanggal lahir harus format YYYY-MM-DD")
		return Balita{}, false
	}
	if lahir.After(time.Now()) {
		tulisGalat(w, http.StatusBadRequest, "tanggal lahir tidak boleh di masa depan")
		return Balita{}, false
	}
	if req.Sex != "LAKI_LAKI" && req.Sex != "PEREMPUAN" {
		tulisGalat(w, http.StatusBadRequest, "jenis kelamin harus LAKI_LAKI atau PEREMPUAN")
		return Balita{}, false
	}
	return Balita{
		MotherID: req.MotherID, Name: req.Name,
		BirthDate: req.BirthDate, Sex: req.Sex,
	}, true
}

// DaftarBalita menangani GET /api/children, pencarian lewat ?q=nama.
func (h HandlerData) DaftarBalita(w http.ResponseWriter, r *http.Request) {
	daftar, err := h.Simpan.DaftarBalita(r.Context(), strings.TrimSpace(r.URL.Query().Get("q")))
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	tulisJSONData(w, http.StatusOK, map[string]any{"children": daftar})
}

// BuatBalita menangani POST /api/children.
func (h HandlerData) BuatBalita(w http.ResponseWriter, r *http.Request) {
	balita, ok := bacaBalita(w, r)
	if !ok {
		return
	}
	balita, err := h.Simpan.BuatBalita(r.Context(), balita)
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	tulisJSONData(w, http.StatusCreated, map[string]any{"child": balita})
}

// UbahBalita menangani PUT /api/children/{id}.
func (h HandlerData) UbahBalita(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		tulisGalat(w, http.StatusBadRequest, "id balita tidak valid")
		return
	}
	balita, ok := bacaBalita(w, r)
	if !ok {
		return
	}
	balita.ID = id
	balita, err = h.Simpan.UbahBalita(r.Context(), balita)
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	tulisJSONData(w, http.StatusOK, map[string]any{"child": balita})
}

// DetailBalita menangani GET /api/children/{id}: data balita beserta
// riwayat penimbangannya (FR-DATA-02).
func (h HandlerData) DetailBalita(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		tulisGalat(w, http.StatusBadRequest, "id balita tidak valid")
		return
	}
	balita, riwayat, err := h.Simpan.DetailBalita(r.Context(), id)
	if err != nil {
		h.galatSimpan(w, err)
		return
	}
	tulisJSONData(w, http.StatusOK, map[string]any{
		"child": balita, "measurements": riwayat,
	})
}
