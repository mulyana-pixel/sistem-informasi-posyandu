package core

import (
	"context"
	"net/http"
	"net/http/httptest"
	"sort"
	"strings"
	"testing"
	"time"
)

type simpanJadwalPalsu struct{ daftar []Kegiatan }

func (s *simpanJadwalPalsu) DaftarKegiatan(_ context.Context, _ int64, bulan string) ([]Kegiatan, error) {
	hasil := []Kegiatan{}
	for _, k := range s.daftar {
		if bulan == "" || strings.HasPrefix(k.Date, bulan) {
			hasil = append(hasil, k)
		}
	}
	sort.Slice(hasil, func(i, j int) bool { return hasil[i].Date < hasil[j].Date })
	return hasil, nil
}

func (s *simpanJadwalPalsu) BuatKegiatan(_ context.Context, _ int64, k Kegiatan) (Kegiatan, error) {
	k.ID = int64(len(s.daftar) + 1)
	s.daftar = append(s.daftar, k)
	return k, nil
}

func (s *simpanJadwalPalsu) UbahKegiatan(_ context.Context, _ int64, k Kegiatan) (Kegiatan, error) {
	for i := range s.daftar {
		if s.daftar[i].ID == k.ID {
			s.daftar[i] = k
			return k, nil
		}
	}
	return k, ErrTidakDitemukan
}

func (s *simpanJadwalPalsu) KegiatanBerikutnya(_ context.Context, _ int64, mulai string) (Kegiatan, error) {
	daftar, _ := s.DaftarKegiatan(context.Background(), 1, "")
	for _, k := range daftar {
		if k.Date >= mulai {
			return k, nil
		}
	}
	return Kegiatan{}, ErrTidakDitemukan
}

func cobaJadwal(h http.HandlerFunc, metode, path, isi string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(metode, path, strings.NewReader(isi))
	ctx := context.WithValue(req.Context(), kunciPengguna,
		&Pengguna{ID: 1, PosyanduID: 1, Roles: []string{PeranKader}})
	mux := http.NewServeMux()
	pola := path
	if i := strings.Index(path, "?"); i >= 0 {
		pola = path[:i]
	}
	mux.HandleFunc(metode+" "+pola, h)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req.WithContext(ctx))
	return rec
}

func TestJadwal(t *testing.T) {
	simpan := &simpanJadwalPalsu{daftar: []Kegiatan{
		{ID: 1, Title: "Posyandu Balita Desember", Date: "2026-12-19",
			StartTime: "08:00", EndTime: "11:00", Location: "Balai RW 05"},
		{ID: 2, Title: "Posyandu Balita Januari", Date: "2027-01-16",
			StartTime: "08:00", EndTime: "11:00", Location: "Balai RW 05"},
	}}
	h := HandlerJadwal{Simpan: simpan, HariIni: func() time.Time {
		return time.Date(2026, 12, 23, 0, 0, 0, 0, time.UTC)
	}}

	// Status dihitung dari tanggal.
	rec := cobaJadwal(h.DaftarKegiatan, "GET", "/api/activities", "")
	isi := rec.Body.String()
	if rec.Code != http.StatusOK ||
		!strings.Contains(isi, `"status":"Selesai"`) ||
		!strings.Contains(isi, `"status":"Akan datang"`) {
		t.Errorf("daftar kegiatan: %d %s", rec.Code, isi)
	}
	// Saring per bulan.
	rec = cobaJadwal(h.DaftarKegiatan, "GET", "/api/activities?month=2027-01", "")
	if strings.Contains(rec.Body.String(), "Desember") ||
		!strings.Contains(rec.Body.String(), "Januari") {
		t.Errorf("saring bulan: %s", rec.Body)
	}
	// Kegiatan berikutnya adalah yang Januari.
	rec = cobaJadwal(h.KegiatanBerikutnya, "GET", "/api/activities/next", "")
	if !strings.Contains(rec.Body.String(), "2027-01-16") {
		t.Errorf("kegiatan berikutnya: %s", rec.Body)
	}
	// Buat jadwal baru.
	rec = cobaJadwal(h.BuatKegiatan, "POST", "/api/activities",
		`{"title":"Posyandu Balita Februari","date":"2027-02-13","startTime":"08:00","endTime":"11:00","location":"Balai RW 05"}`)
	if rec.Code != http.StatusCreated {
		t.Fatalf("buat kegiatan: %d %s", rec.Code, rec.Body)
	}
	// Jam selesai sebelum jam mulai ditolak, judul kosong ditolak.
	for _, isi := range []string{
		`{"title":"X","date":"2027-02-13","startTime":"11:00","endTime":"08:00"}`,
		`{"title":" ","date":"2027-02-13","startTime":"08:00","endTime":"11:00"}`,
		`{"title":"X","date":"13-02-2027","startTime":"08:00","endTime":"11:00"}`,
	} {
		if rec := cobaJadwal(h.BuatKegiatan, "POST", "/api/activities", isi); rec.Code != http.StatusBadRequest {
			t.Errorf("kegiatan tidak valid %s: %d, maunya 400", isi, rec.Code)
		}
	}
}
