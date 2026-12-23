package core

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

type simpanLaporanPalsu struct{}

func (simpanLaporanPalsu) LaporanKegiatan(_ context.Context, _ int64) ([]LaporanKegiatan, error) {
	return []LaporanKegiatan{
		{ActivityID: 1, Title: "Posyandu Balita Desember", Date: "2026-12-19",
			Location: "Balai RW 05", CheckedInCount: 2, MeasuredCount: 2, PlannedCount: 1},
		{ActivityID: 2, Title: "Posyandu Balita Januari", Date: "2027-01-16",
			Location: "Balai RW 05", CheckedInCount: 1, MeasuredCount: 1},
	}, nil
}

func cobaLaporan(h HandlerLaporan, csv bool) *httptest.ResponseRecorder {
	path := "/api/reports/activities"
	if csv {
		path += ".csv"
	}
	req := httptest.NewRequest("GET", path, nil)
	ctx := context.WithValue(req.Context(), kunciPengguna,
		&Pengguna{ID: 1, PosyanduID: 1, Roles: []string{PeranKader}})
	rec := httptest.NewRecorder()
	if csv {
		h.UnduhCSV(rec, req.WithContext(ctx))
	} else {
		h.DaftarLaporan(rec, req.WithContext(ctx))
	}
	return rec
}

func TestLaporanDasar(t *testing.T) {
	h := HandlerLaporan{
		Simpan:  simpanLaporanPalsu{},
		HariIni: func() time.Time { return time.Date(2026, 12, 23, 0, 0, 0, 0, time.UTC) },
	}
	rec := cobaLaporan(h, false)
	if rec.Code != http.StatusOK {
		t.Fatalf("laporan: status %d, isi %s", rec.Code, rec.Body)
	}
	isi := rec.Body.String()
	// FR-LAP-01: check-in resmi dan ditimbang; rencana hadir terpisah.
	for _, mau := range []string{`"checkedInCount":2`, `"measuredCount":2`,
		`"plannedCount":1`, `"status":"Selesai"`, `"status":"Akan datang"`} {
		if !strings.Contains(isi, mau) {
			t.Fatalf("laporan tidak berisi %s: %s", mau, isi)
		}
	}

	rec = cobaLaporan(h, true)
	if rec.Code != http.StatusOK ||
		!strings.HasPrefix(rec.Header().Get("Content-Type"), "text/csv") ||
		!strings.Contains(rec.Body.String(), "Posyandu Balita Desember,2026-12-19") {
		t.Fatalf("csv: status %d, isi %s", rec.Code, rec.Body)
	}
}
