// Berkas ini menangani pengelolaan akun pengguna oleh bidan/admin
// (FR-AUTH-02) dan pembuatan akun Portal Ibu oleh kader untuk ibu
// yang nomor HP-nya tercatat (FR-DATA-04).
package core

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"
)

type AkunPengguna struct {
	ID       int64    `json:"id"`
	Name     string   `json:"name"`
	Username string   `json:"username"`
	Roles    []string `json:"roles"`
	Active   bool     `json:"active"`
	MotherID *int64   `json:"motherId,omitempty"`
}

// ErrSudahAda dipakai bila nama pengguna sudah dipakai atau ibu
// sudah punya akun Portal Ibu.
var ErrSudahAda = errors.New("sudah ada")

// PenyimpanPengguna memisahkan handler dari database supaya bisa
// diuji tanpa PostgreSQL.
type PenyimpanPengguna interface {
	DaftarPengguna(ctx context.Context, posyanduID int64) ([]AkunPengguna, error)
	BuatPengguna(ctx context.Context, posyanduID int64, a AkunPengguna, hash string) (AkunPengguna, error)
	UbahPengguna(ctx context.Context, posyanduID, id int64, nama string, aktif *bool) (AkunPengguna, error)
	BuatAkunPortalIbu(ctx context.Context, posyanduID, ibuID int64, username, hash string) (AkunPengguna, error)
}

type penyimpanPenggunaDB struct{ pool *pgxpool.Pool }

// PenyimpanPenggunaDB membuat penyimpan pengguna dari pool PostgreSQL.
func PenyimpanPenggunaDB(pool *pgxpool.Pool) PenyimpanPengguna {
	return penyimpanPenggunaDB{pool: pool}
}

const kolomPengguna = `id, name, username, roles, active, ibu_id`

func pindaiPengguna(scan func(...any) error) (AkunPengguna, error) {
	var a AkunPengguna
	err := scan(&a.ID, &a.Name, &a.Username, &a.Roles, &a.Active, &a.MotherID)
	return a, err
}

func galatUnik(err error) error {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23505" {
		return ErrSudahAda
	}
	return err
}

func (d penyimpanPenggunaDB) DaftarPengguna(ctx context.Context, posyanduID int64) ([]AkunPengguna, error) {
	rows, err := d.pool.Query(ctx, `
		SELECT `+kolomPengguna+` FROM pengguna
		WHERE posyandu_id = $1 ORDER BY name`, posyanduID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	daftar := []AkunPengguna{}
	for rows.Next() {
		a, err := pindaiPengguna(rows.Scan)
		if err != nil {
			return nil, err
		}
		daftar = append(daftar, a)
	}
	return daftar, rows.Err()
}

func (d penyimpanPenggunaDB) BuatPengguna(ctx context.Context, posyanduID int64, a AkunPengguna, hash string) (AkunPengguna, error) {
	row := d.pool.QueryRow(ctx, `
		INSERT INTO pengguna (posyandu_id, name, username, password_hash, roles)
		VALUES ($1, $2, $3, $4, $5)
		RETURNING `+kolomPengguna,
		posyanduID, a.Name, a.Username, hash, a.Roles)
	hasil, err := pindaiPengguna(row.Scan)
	return hasil, galatUnik(err)
}

func (d penyimpanPenggunaDB) UbahPengguna(ctx context.Context, posyanduID, id int64, nama string, aktif *bool) (AkunPengguna, error) {
	row := d.pool.QueryRow(ctx, `
		UPDATE pengguna
		SET name = CASE WHEN $3 <> '' THEN $3 ELSE name END,
			active = COALESCE($4, active)
		WHERE id = $1 AND posyandu_id = $2
		RETURNING `+kolomPengguna, id, posyanduID, nama, aktif)
	a, err := pindaiPengguna(row.Scan)
	if errors.Is(err, pgx.ErrNoRows) {
		return a, ErrTidakDitemukan
	}
	return a, err
}

func (d penyimpanPenggunaDB) BuatAkunPortalIbu(ctx context.Context, posyanduID, ibuID int64, username, hash string) (AkunPengguna, error) {
	// Hanya ibu yang nomor HP-nya tercatat yang dibuatkan akun.
	row := d.pool.QueryRow(ctx, `
		INSERT INTO pengguna (posyandu_id, ibu_id, name, username, password_hash, roles)
		SELECT $1, i.id, i.name, $3, $4, ARRAY['IBU']
		FROM ibu i
		WHERE i.id = $2 AND COALESCE(i.phone, '') <> ''
		RETURNING `+kolomPengguna, posyanduID, ibuID, username, hash)
	a, err := pindaiPengguna(row.Scan)
	if errors.Is(err, pgx.ErrNoRows) {
		return a, ErrTidakDitemukan
	}
	return a, galatUnik(err)
}

// HandlerPengguna memegang penyimpan pengguna.
type HandlerPengguna struct{ Simpan PenyimpanPengguna }

func (h HandlerPengguna) galat(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, ErrTidakDitemukan):
		tulisGalat(w, http.StatusNotFound,
			"data tidak ditemukan atau nomor HP ibu belum tercatat")
	case errors.Is(err, ErrSudahAda):
		tulisGalat(w, http.StatusConflict,
			"nama pengguna sudah dipakai atau ibu sudah punya akun")
	default:
		tulisGalat(w, http.StatusInternalServerError, "database tidak bisa dihubungi")
	}
}

func hashKataSandi(w http.ResponseWriter, kataSandi string) (string, bool) {
	if len(kataSandi) < 6 {
		tulisGalat(w, http.StatusBadRequest, "kata sandi minimal 6 karakter")
		return "", false
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(kataSandi), bcrypt.DefaultCost)
	if err != nil {
		tulisGalat(w, http.StatusInternalServerError, "kata sandi tidak bisa diproses")
		return "", false
	}
	return string(hash), true
}

// DaftarPengguna menangani GET /api/users.
func (h HandlerPengguna) DaftarPengguna(w http.ResponseWriter, r *http.Request) {
	p := PenggunaDariKonteks(r.Context())
	daftar, err := h.Simpan.DaftarPengguna(r.Context(), p.PosyanduID)
	if err != nil {
		h.galat(w, err)
		return
	}
	tulisJSONData(w, http.StatusOK, map[string]any{"users": daftar})
}

// BuatPengguna menangani POST /api/users, isi name, username,
// password, roles (KADER dan/atau BIDAN_ADMIN).
func (h HandlerPengguna) BuatPengguna(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Name     string   `json:"name"`
		Username string   `json:"username"`
		Password string   `json:"password"`
		Roles    []string `json:"roles"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		tulisGalat(w, http.StatusBadRequest, "isi permintaan tidak valid")
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	req.Username = strings.TrimSpace(req.Username)
	if req.Name == "" || req.Username == "" || len(req.Roles) == 0 {
		tulisGalat(w, http.StatusBadRequest, "name, username, dan roles wajib diisi")
		return
	}
	for _, peran := range req.Roles {
		if peran != PeranKader && peran != PeranBidanAdmin {
			tulisGalat(w, http.StatusBadRequest,
				"roles hanya boleh KADER atau BIDAN_ADMIN")
			return
		}
	}
	hash, ok := hashKataSandi(w, req.Password)
	if !ok {
		return
	}
	p := PenggunaDariKonteks(r.Context())
	a, err := h.Simpan.BuatPengguna(r.Context(), p.PosyanduID,
		AkunPengguna{Name: req.Name, Username: req.Username, Roles: req.Roles}, hash)
	if err != nil {
		h.galat(w, err)
		return
	}
	tulisJSONData(w, http.StatusCreated, map[string]any{"user": a})
}

// UbahPengguna menangani PATCH /api/users/{id}, isi name dan/atau
// active untuk menonaktifkan atau mengaktifkan lagi akun.
func (h HandlerPengguna) UbahPengguna(w http.ResponseWriter, r *http.Request) {
	id, ok := idPath(w, r, "id pengguna tidak valid")
	if !ok {
		return
	}
	var req struct {
		Name   string `json:"name"`
		Active *bool  `json:"active"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		tulisGalat(w, http.StatusBadRequest, "isi permintaan tidak valid")
		return
	}
	p := PenggunaDariKonteks(r.Context())
	if id == p.ID && req.Active != nil && !*req.Active {
		tulisGalat(w, http.StatusBadRequest, "akun sendiri tidak bisa dinonaktifkan")
		return
	}
	a, err := h.Simpan.UbahPengguna(r.Context(), p.PosyanduID, id,
		strings.TrimSpace(req.Name), req.Active)
	if err != nil {
		h.galat(w, err)
		return
	}
	tulisJSONData(w, http.StatusOK, map[string]any{"user": a})
}

// BuatAkunPortalIbu menangani POST /api/mothers/{id}/portal-account,
// isi username dan password awal untuk ibu tersebut.
func (h HandlerPengguna) BuatAkunPortalIbu(w http.ResponseWriter, r *http.Request) {
	ibuID, ok := idPath(w, r, "id ibu tidak valid")
	if !ok {
		return
	}
	var req struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		tulisGalat(w, http.StatusBadRequest, "isi permintaan tidak valid")
		return
	}
	req.Username = strings.TrimSpace(req.Username)
	if req.Username == "" {
		tulisGalat(w, http.StatusBadRequest, "username wajib diisi")
		return
	}
	hash, ok := hashKataSandi(w, req.Password)
	if !ok {
		return
	}
	p := PenggunaDariKonteks(r.Context())
	a, err := h.Simpan.BuatAkunPortalIbu(r.Context(), p.PosyanduID, ibuID, req.Username, hash)
	if err != nil {
		h.galat(w, err)
		return
	}
	tulisJSONData(w, http.StatusCreated, map[string]any{"user": a})
}
