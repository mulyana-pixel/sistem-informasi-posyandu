package core

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type simpanKunjunganPalsu struct{ daftar []Kunjungan }

func (s *simpanKunjunganPalsu) DaftarKunjungan(_ context.Context, _, kegiatanID int64) ([]Kunjungan, error) {
	if kegiatanID != 1 {
		return nil, ErrTidakDitemukan
	}
	return s.daftar, nil
}

func (s *simpanKunjunganPalsu) CheckIn(_ context.Context, _, kegiatanID, balitaID int64, _ string) (Kunjungan, error) {
	if kegiatanID != 1 || balitaID > 4 {
		return Kunjungan{}, ErrTidakDitemukan
	}
	for _, k := range s.daftar {
		if k.ChildID == balitaID {
			return Kunjungan{}, ErrSudahCheckIn
		}
	}
	k := Kunjungan{ID: int64(len(s.daftar) + 1), ChildID: balitaID, CheckedIn: true}
	s.daftar = append(s.daftar, k)
	return k, nil
}

func (s *simpanKunjunganPalsu) CatatPenimbangan(_ context.Context, _, kunjunganID int64, p Penimbangan) (Kunjungan, error) {
	for i := range s.daftar {
		if s.daftar[i].ID == kunjunganID {
			s.daftar[i].Measurement = &p
			return s.daftar[i], nil
		}
	}
	return Kunjungan{}, ErrTidakDitemukan
}

func cobaKunjungan(h HandlerKunjungan, metode, pola, path, isi string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(metode, path, strings.NewReader(isi))
	ctx := context.WithValue(req.Context(), kunciPengguna,
		&Pengguna{ID: 1, PosyanduID: 1, Username: "kader", Roles: []string{PeranKader}})
	mux := http.NewServeMux()
	switch pola {
	case "daftar":
		mux.HandleFunc("GET /api/activities/{id}/visits", h.DaftarKunjungan)
	case "checkin":
		mux.HandleFunc("POST /api/activities/{id}/check-ins", h.CheckIn)
	case "timbang":
		mux.HandleFunc("POST /api/visits/{id}/measurement", h.CatatPenimbangan)
	}
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req.WithContext(ctx))
	return rec
}

func TestKunjunganCheckInDanPenimbangan(t *testing.T) {
	h := HandlerKunjungan{Simpan: &simpanKunjunganPalsu{}}

	rec := cobaKunjungan(h, "POST", "checkin", "/api/activities/1/check-ins", `{"childId":2}`)
	if rec.Code != http.StatusCreated {
		t.Fatalf("check-in: status %d, isi %s", rec.Code, rec.Body)
	}
	var hasil struct {
		Visit Kunjungan `json:"visit"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &hasil); err != nil || !hasil.Visit.CheckedIn {
		t.Fatalf("check-in: jawaban tidak valid: %s", rec.Body)
	}

	// FR-KUNJ-01: check-in kedua untuk balita yang sama ditolak.
	rec = cobaKunjungan(h, "POST", "checkin", "/api/activities/1/check-ins", `{"childId":2}`)
	if rec.Code != http.StatusConflict {
		t.Fatalf("check-in dobel: status %d, mau 409", rec.Code)
	}

	// FR-TIMBANG-01: nilai nol atau negatif ditolak.
	rec = cobaKunjungan(h, "POST", "timbang", "/api/visits/1/measurement", `{"weightKg":0,"heightCm":80}`)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("penimbangan nol: status %d, mau 400", rec.Code)
	}

	rec = cobaKunjungan(h, "POST", "timbang", "/api/visits/1/measurement", `{"weightKg":9.5,"heightCm":82}`)
	if rec.Code != http.StatusOK {
		t.Fatalf("penimbangan: status %d, isi %s", rec.Code, rec.Body)
	}

	rec = cobaKunjungan(h, "GET", "daftar", "/api/activities/1/visits", "")
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"weightKg":9.5`) {
		t.Fatalf("daftar kunjungan: status %d, isi %s", rec.Code, rec.Body)
	}

	// Kegiatan yang tidak ada dijawab 404, bukan daftar kosong.
	rec = cobaKunjungan(h, "GET", "daftar", "/api/activities/99/visits", "")
	if rec.Code != http.StatusNotFound {
		t.Fatalf("kegiatan tidak ada: status %d, mau 404", rec.Code)
	}
}
