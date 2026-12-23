package core

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type simpanPalsu struct {
	ibu    []Ibu
	balita []Balita
}

func (s *simpanPalsu) DaftarIbu(_ context.Context, cari string) ([]Ibu, error) {
	hasil := []Ibu{}
	for _, ibu := range s.ibu {
		if cari == "" || strings.Contains(strings.ToLower(ibu.Name), strings.ToLower(cari)) {
			hasil = append(hasil, ibu)
		}
	}
	return hasil, nil
}

func (s *simpanPalsu) BuatIbu(_ context.Context, ibu Ibu) (Ibu, error) {
	ibu.ID = int64(len(s.ibu) + 1)
	s.ibu = append(s.ibu, ibu)
	return ibu, nil
}

func (s *simpanPalsu) UbahIbu(_ context.Context, ibu Ibu) (Ibu, error) {
	for i := range s.ibu {
		if s.ibu[i].ID == ibu.ID {
			s.ibu[i] = ibu
			return ibu, nil
		}
	}
	return ibu, ErrTidakDitemukan
}

func (s *simpanPalsu) DaftarBalita(_ context.Context, cari string) ([]Balita, error) {
	hasil := []Balita{}
	for _, b := range s.balita {
		if cari == "" || strings.Contains(strings.ToLower(b.Name), strings.ToLower(cari)) {
			hasil = append(hasil, b)
		}
	}
	return hasil, nil
}

func (s *simpanPalsu) ibuAda(id int64) (Ibu, bool) {
	for _, ibu := range s.ibu {
		if ibu.ID == id {
			return ibu, true
		}
	}
	return Ibu{}, false
}

func (s *simpanPalsu) BuatBalita(_ context.Context, b Balita) (Balita, error) {
	ibu, ada := s.ibuAda(b.MotherID)
	if !ada {
		return b, ErrIbuTidakAda
	}
	b.ID = int64(len(s.balita) + 1)
	b.MotherName = ibu.Name
	s.balita = append(s.balita, b)
	return b, nil
}

func (s *simpanPalsu) UbahBalita(_ context.Context, b Balita) (Balita, error) {
	ibu, ada := s.ibuAda(b.MotherID)
	if !ada {
		return b, ErrIbuTidakAda
	}
	for i := range s.balita {
		if s.balita[i].ID == b.ID {
			b.MotherName = ibu.Name
			s.balita[i] = b
			return b, nil
		}
	}
	return b, ErrTidakDitemukan
}

func (s *simpanPalsu) DetailBalita(_ context.Context, id int64) (Balita, []RiwayatPenimbangan, error) {
	for _, b := range s.balita {
		if b.ID == id {
			return b, []RiwayatPenimbangan{}, nil
		}
	}
	return Balita{}, nil, ErrTidakDitemukan
}

func cobaHandler(h http.HandlerFunc, metode, path, isi string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(metode, path, strings.NewReader(isi))
	// PathValue hanya terisi lewat ServeMux, jadi daftarkan pola aslinya.
	mux := http.NewServeMux()
	mux.HandleFunc(metode+" "+path, h)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	return rec
}

func TestDataIbuBalita(t *testing.T) {
	nomor := "081234567890"
	simpan := &simpanPalsu{ibu: []Ibu{{ID: 1, Name: "Dina", Phone: &nomor}}}
	dasar := HandlerData{Simpan: simpan, KontakAktif: false}
	lengkap := HandlerData{Simpan: simpan, KontakAktif: true}

	// Di konfigurasi Dasar nomor HP tidak ditampilkan.
	rec := cobaHandler(dasar.DaftarIbu, "GET", "/api/mothers", "")
	if rec.Code != http.StatusOK || strings.Contains(rec.Body.String(), nomor) {
		t.Errorf("daftar ibu Dasar membocorkan nomor HP: %d %s", rec.Code, rec.Body)
	}
	// Di konfigurasi Lengkap nomor HP tampil.
	rec = cobaHandler(lengkap.DaftarIbu, "GET", "/api/mothers", "")
	if !strings.Contains(rec.Body.String(), nomor) {
		t.Errorf("daftar ibu Lengkap tidak menampilkan nomor HP: %s", rec.Body)
	}
	// Nomor HP ditolak dicatat di konfigurasi Dasar.
	rec = cobaHandler(dasar.BuatIbu, "POST", "/api/mothers",
		`{"name":"Sari","phone":"081200000000"}`)
	if rec.Code != http.StatusBadRequest {
		t.Errorf("catat nomor HP di Dasar: %d, maunya 400", rec.Code)
	}
	// Tambah ibu tanpa nomor HP boleh di semua konfigurasi.
	rec = cobaHandler(dasar.BuatIbu, "POST", "/api/mothers", `{"name":"Sari"}`)
	if rec.Code != http.StatusCreated {
		t.Fatalf("tambah ibu: %d %s", rec.Code, rec.Body)
	}
	// Nama kosong ditolak.
	rec = cobaHandler(dasar.BuatIbu, "POST", "/api/mothers", `{"name":"  "}`)
	if rec.Code != http.StatusBadRequest {
		t.Errorf("nama kosong: %d, maunya 400", rec.Code)
	}

	// Tambah balita untuk ibu yang ada.
	rec = cobaHandler(dasar.BuatBalita, "POST", "/api/children",
		`{"motherId":1,"name":"Raka","birthDate":"2024-05-01","sex":"LAKI_LAKI"}`)
	if rec.Code != http.StatusCreated || !strings.Contains(rec.Body.String(), "Dina") {
		t.Fatalf("tambah balita: %d %s", rec.Code, rec.Body)
	}
	// Ibu tidak terdaftar ditolak.
	rec = cobaHandler(dasar.BuatBalita, "POST", "/api/children",
		`{"motherId":99,"name":"Raka","birthDate":"2024-05-01","sex":"LAKI_LAKI"}`)
	if rec.Code != http.StatusBadRequest {
		t.Errorf("ibu tidak ada: %d, maunya 400", rec.Code)
	}
	// Tanggal lahir masa depan dan jenis kelamin salah ditolak.
	for _, isi := range []string{
		`{"motherId":1,"name":"Raka","birthDate":"2999-01-01","sex":"LAKI_LAKI"}`,
		`{"motherId":1,"name":"Raka","birthDate":"2024-05-01","sex":"LAIN"}`,
	} {
		if rec := cobaHandler(dasar.BuatBalita, "POST", "/api/children", isi); rec.Code != http.StatusBadRequest {
			t.Errorf("balita tidak valid %s: %d, maunya 400", isi, rec.Code)
		}
	}
	// Detail balita ada, yang tidak ada 404.
	rec = cobaHandler(dasar.DetailBalita, "GET", "/api/children/{id}", "")
	_ = rec // path tanpa id tidak dipakai, diganti di bawah
	req := httptest.NewRequest("GET", "/api/children/1", nil)
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/children/{id}", dasar.DetailBalita)
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), "measurements") {
		t.Errorf("detail balita: %d %s", rec.Code, rec.Body)
	}
	req = httptest.NewRequest("GET", "/api/children/99", nil)
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusNotFound {
		t.Errorf("detail balita tidak ada: %d, maunya 404", rec.Code)
	}
}
