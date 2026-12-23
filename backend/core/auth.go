// Berkas ini menangani login dan pemeriksaan peran (FR-AUTH-01).
// Login memeriksa username dan password ke tabel pengguna, lalu memberi
// token bertanda tangan HMAC. Tiga penjaga (middleware) memeriksa setiap
// permintaan: sudah login, perannya boleh, dan fiturnya aktif pada
// konfigurasi produk yang sedang berjalan.
package core

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"
)

// Peran pengguna sesuai kolom roles di tabel pengguna.
const (
	PeranKader      = "KADER"
	PeranBidanAdmin = "BIDAN_ADMIN"
	PeranIbu        = "IBU"
)

// Pengguna adalah akun yang bisa login. PasswordHash tidak pernah
// dikirim ke frontend.
type Pengguna struct {
	ID           int64    `json:"id"`
	PosyanduID   int64    `json:"posyanduId"`
	IbuID        *int64   `json:"ibuId,omitempty"`
	Name         string   `json:"name"`
	Username     string   `json:"username"`
	PasswordHash string   `json:"-"`
	Roles        []string `json:"roles"`
	Active       bool     `json:"-"`
}

func (p *Pengguna) PunyaPeran(peran string) bool {
	for _, r := range p.Roles {
		if r == peran {
			return true
		}
	}
	return false
}

// PencariPengguna memisahkan handler login dari database supaya bisa
// diuji tanpa PostgreSQL.
type PencariPengguna interface {
	CariPengguna(ctx context.Context, username string) (*Pengguna, error)
}

type pencariDB struct{ pool *pgxpool.Pool }

// PencariPenggunaDB membuat pencari pengguna dari pool PostgreSQL.
func PencariPenggunaDB(pool *pgxpool.Pool) PencariPengguna {
	return pencariDB{pool: pool}
}

func (d pencariDB) CariPengguna(ctx context.Context, username string) (*Pengguna, error) {
	var p Pengguna
	err := d.pool.QueryRow(ctx, `
		SELECT id, posyandu_id, ibu_id, name, username, password_hash, roles, active
		FROM pengguna WHERE username = $1`, username).
		Scan(&p.ID, &p.PosyanduID, &p.IbuID, &p.Name, &p.Username,
			&p.PasswordHash, &p.Roles, &p.Active)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &p, nil
}

// isiToken adalah data yang dibawa token: siapa penggunanya, perannya,
// dan kapan token kedaluwarsa.
type isiToken struct {
	PenggunaID  int64    `json:"sub"`
	PosyanduID  int64    `json:"posyanduId"`
	IbuID       *int64   `json:"ibuId,omitempty"`
	Name        string   `json:"name"`
	Username    string   `json:"username"`
	Roles       []string `json:"roles"`
	Kedaluwarsa int64    `json:"exp"`
}

const umurToken = 12 * time.Hour

func tandaTangan(secret, data string) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(data))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

// BuatToken membuat token login bertanda tangan rahasia server.
// Bentuknya header.isi.tandaTangan, sama seperti JWT.
func BuatToken(secret string, p *Pengguna) (string, error) {
	header, err := json.Marshal(map[string]string{"alg": "HS256", "typ": "JWT"})
	if err != nil {
		return "", err
	}
	isi, err := json.Marshal(isiToken{
		PenggunaID:  p.ID,
		PosyanduID:  p.PosyanduID,
		IbuID:       p.IbuID,
		Name:        p.Name,
		Username:    p.Username,
		Roles:       p.Roles,
		Kedaluwarsa: time.Now().Add(umurToken).Unix(),
	})
	if err != nil {
		return "", err
	}
	data := base64.RawURLEncoding.EncodeToString(header) + "." +
		base64.RawURLEncoding.EncodeToString(isi)
	return data + "." + tandaTangan(secret, data), nil
}

var errTokenTidakValid = errors.New("token tidak valid")

// VerifikasiToken memeriksa tanda tangan dan masa berlaku token,
// lalu mengembalikan pengguna yang dibawanya.
func VerifikasiToken(secret, token string) (*Pengguna, error) {
	bagian := strings.Split(token, ".")
	if len(bagian) != 3 {
		return nil, errTokenTidakValid
	}
	data := bagian[0] + "." + bagian[1]
	if !hmac.Equal([]byte(tandaTangan(secret, data)), []byte(bagian[2])) {
		return nil, errTokenTidakValid
	}
	mentah, err := base64.RawURLEncoding.DecodeString(bagian[1])
	if err != nil {
		return nil, errTokenTidakValid
	}
	var isi isiToken
	if err := json.Unmarshal(mentah, &isi); err != nil {
		return nil, errTokenTidakValid
	}
	if time.Now().Unix() > isi.Kedaluwarsa {
		return nil, errTokenTidakValid
	}
	return &Pengguna{
		ID:         isi.PenggunaID,
		PosyanduID: isi.PosyanduID,
		IbuID:      isi.IbuID,
		Name:       isi.Name,
		Username:   isi.Username,
		Roles:      isi.Roles,
		Active:     true,
	}, nil
}

type kunciKonteks string

const kunciPengguna kunciKonteks = "pengguna"

// PenggunaDariKonteks mengambil pengguna yang sudah lolos penjaga login.
func PenggunaDariKonteks(ctx context.Context) *Pengguna {
	p, _ := ctx.Value(kunciPengguna).(*Pengguna)
	return p
}

func tulisGalat(w http.ResponseWriter, status int, pesan string) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": pesan})
}

// WajibLogin adalah penjaga pertama: permintaan harus membawa token
// yang valid pada header Authorization: Bearer <token>.
func WajibLogin(secret string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			token := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
			if token == "" || token == r.Header.Get("Authorization") {
				tulisGalat(w, http.StatusUnauthorized, "belum login")
				return
			}
			p, err := VerifikasiToken(secret, token)
			if err != nil {
				tulisGalat(w, http.StatusUnauthorized, "token tidak valid atau kedaluwarsa")
				return
			}
			ctx := context.WithValue(r.Context(), kunciPengguna, p)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

// WajibPeran adalah penjaga kedua: peran pengguna harus salah satu
// dari peran yang diizinkan route tersebut.
func WajibPeran(peran ...string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			p := PenggunaDariKonteks(r.Context())
			if p == nil {
				tulisGalat(w, http.StatusUnauthorized, "belum login")
				return
			}
			for _, boleh := range peran {
				if p.PunyaPeran(boleh) {
					next.ServeHTTP(w, r)
					return
				}
			}
			tulisGalat(w, http.StatusForbidden, "peran tidak diizinkan")
		})
	}
}

// WajibFitur adalah penjaga ketiga: fitur variabel yang tidak dipilih
// pada konfigurasi produk aktif tidak tersedia sama sekali.
func WajibFitur(aktif bool) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if !aktif {
				tulisGalat(w, http.StatusNotFound, "fitur tidak aktif pada konfigurasi produk ini")
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

type permintaanLogin struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

// HandlerLogin menangani POST /api/auth/login. Username tidak ada,
// password salah, dan akun tidak aktif dijawab pesan yang sama supaya
// tidak ketahuan username mana yang terdaftar.
func HandlerLogin(pencari PencariPengguna, secret string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var req permintaanLogin
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil ||
			req.Username == "" || req.Password == "" {
			tulisGalat(w, http.StatusBadRequest, "username dan password wajib diisi")
			return
		}
		p, err := pencari.CariPengguna(r.Context(), req.Username)
		if err != nil {
			tulisGalat(w, http.StatusInternalServerError, "database tidak bisa dihubungi")
			return
		}
		if p == nil || !p.Active ||
			bcrypt.CompareHashAndPassword([]byte(p.PasswordHash), []byte(req.Password)) != nil {
			tulisGalat(w, http.StatusUnauthorized, "username atau password salah")
			return
		}
		token, err := BuatToken(secret, p)
		if err != nil {
			tulisGalat(w, http.StatusInternalServerError, "gagal membuat token")
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Access-Control-Allow-Origin", "*")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"token":    token,
			"pengguna": p,
		})
	}
}

// HandlerSaya menangani GET /api/auth/me: siapa yang sedang login,
// dipakai frontend untuk menentukan menu yang ditampilkan.
func HandlerSaya() http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		p := PenggunaDariKonteks(r.Context())
		if p == nil {
			tulisGalat(w, http.StatusUnauthorized, "belum login")
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Access-Control-Allow-Origin", "*")
		_ = json.NewEncoder(w).Encode(map[string]any{"pengguna": p})
	}
}
