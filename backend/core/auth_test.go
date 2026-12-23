package core

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"golang.org/x/crypto/bcrypt"
)

const secretUji = "rahasia-uji"

func penggunaUji() *Pengguna {
	ibuID := int64(4)
	return &Pengguna{
		ID: 3, PosyanduID: 1, IbuID: &ibuID, Name: "Dina",
		Username: "ibu", Roles: []string{PeranIbu}, Active: true,
	}
}

func TestTokenBolakBalik(t *testing.T) {
	token, err := BuatToken(secretUji, penggunaUji())
	if err != nil {
		t.Fatal(err)
	}
	p, err := VerifikasiToken(secretUji, token)
	if err != nil {
		t.Fatal(err)
	}
	if p.Username != "ibu" || !p.PunyaPeran(PeranIbu) || p.IbuID == nil || *p.IbuID != 4 {
		t.Errorf("isi token berubah: %+v", p)
	}
}

func TestTokenDipalsukanDitolak(t *testing.T) {
	token, _ := BuatToken(secretUji, penggunaUji())
	bagian := strings.Split(token, ".")
	// Ganti peran IBU menjadi BIDAN_ADMIN tanpa tahu rahasia server.
	isi, _ := json.Marshal(isiToken{
		PenggunaID: 3, Username: "ibu", Roles: []string{PeranBidanAdmin},
		Kedaluwarsa: time.Now().Add(time.Hour).Unix(),
	})
	palsu := bagian[0] + "." + base64.RawURLEncoding.EncodeToString(isi) + "." + bagian[2]
	if _, err := VerifikasiToken(secretUji, palsu); err == nil {
		t.Error("token palsu diterima")
	}
	if _, err := VerifikasiToken("rahasia-lain", token); err == nil {
		t.Error("token dengan rahasia lain diterima")
	}
}

type pencariPalsu struct{ p *Pengguna }

func (f pencariPalsu) CariPengguna(_ context.Context, username string) (*Pengguna, error) {
	if f.p != nil && f.p.Username == username {
		return f.p, nil
	}
	return nil, nil
}

func cobaLogin(t *testing.T, pencari PencariPengguna, isi string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(http.MethodPost, "/api/auth/login", strings.NewReader(isi))
	rec := httptest.NewRecorder()
	HandlerLogin(pencari, secretUji)(rec, req)
	return rec
}

func TestLogin(t *testing.T) {
	hash, _ := bcrypt.GenerateFromPassword([]byte("demo123"), bcrypt.MinCost)
	kader := &Pengguna{
		ID: 1, PosyanduID: 1, Name: "Kader Demo", Username: "kader",
		PasswordHash: string(hash), Roles: []string{PeranKader}, Active: true,
	}
	pencari := pencariPalsu{p: kader}

	rec := cobaLogin(t, pencari, `{"username":"kader","password":"demo123"}`)
	if rec.Code != http.StatusOK {
		t.Fatalf("login benar ditolak: %d %s", rec.Code, rec.Body)
	}
	var jawab struct {
		Token string `json:"token"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &jawab); err != nil || jawab.Token == "" {
		t.Fatalf("jawaban login tidak berisi token: %s", rec.Body)
	}
	if strings.Contains(rec.Body.String(), string(hash)) {
		t.Error("password_hash ikut terkirim ke frontend")
	}

	for nama, isi := range map[string]string{
		"password salah":     `{"username":"kader","password":"salah"}`,
		"username tidak ada": `{"username":"tidakada","password":"demo123"}`,
	} {
		if rec := cobaLogin(t, pencari, isi); rec.Code != http.StatusUnauthorized {
			t.Errorf("%s: status %d, maunya 401", nama, rec.Code)
		}
	}

	kader.Active = false
	if rec := cobaLogin(t, pencari, `{"username":"kader","password":"demo123"}`); rec.Code != http.StatusUnauthorized {
		t.Errorf("akun tidak aktif: status %d, maunya 401", rec.Code)
	}
}

func routeUji(secret string, penjaga ...func(http.Handler) http.Handler) http.Handler {
	var h http.Handler = http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	})
	for i := len(penjaga) - 1; i >= 0; i-- {
		h = penjaga[i](h)
	}
	return h
}

func cobaRoute(h http.Handler, token string) int {
	req := httptest.NewRequest(http.MethodGet, "/uji", nil)
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec.Code
}

func TestPenjaga(t *testing.T) {
	tokenIbu, _ := BuatToken(secretUji, penggunaUji())

	h := routeUji(secretUji, WajibLogin(secretUji))
	if kode := cobaRoute(h, ""); kode != http.StatusUnauthorized {
		t.Errorf("tanpa token: %d, maunya 401", kode)
	}
	if kode := cobaRoute(h, tokenIbu); kode != http.StatusOK {
		t.Errorf("dengan token: %d, maunya 200", kode)
	}

	// Ibu ditolak masuk route kader.
	h = routeUji(secretUji, WajibLogin(secretUji), WajibPeran(PeranKader, PeranBidanAdmin))
	if kode := cobaRoute(h, tokenIbu); kode != http.StatusForbidden {
		t.Errorf("ibu ke route kader: %d, maunya 403", kode)
	}

	// Fitur mati pada konfigurasi produk: tidak tersedia sama sekali.
	h = routeUji(secretUji, WajibFitur(false), WajibLogin(secretUji), WajibPeran(PeranIbu))
	if kode := cobaRoute(h, tokenIbu); kode != http.StatusNotFound {
		t.Errorf("fitur mati: %d, maunya 404", kode)
	}
	h = routeUji(secretUji, WajibFitur(true), WajibLogin(secretUji), WajibPeran(PeranIbu))
	if kode := cobaRoute(h, tokenIbu); kode != http.StatusOK {
		t.Errorf("fitur aktif: %d, maunya 200", kode)
	}
}
