// Berkas ini menangani laporan dasar per kegiatan (FR-LAP-01):
// jumlah check-in resmi dan jumlah ditimbang untuk tiap kegiatan.
// Rencana hadir dihitung terpisah dan tidak menambah kehadiran resmi
// (FR-KONF-03). Unduhan CSV mengikuti fitur Ekspor Laporan (FR-LAP-03).
package core

import (
	"context"
	"encoding/csv"
	"net/http"
	"strconv"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

type LaporanKegiatan struct {
	ActivityID     int64  `json:"activityId"`
	Title          string `json:"title"`
	Date           string `json:"date"`
	Location       string `json:"location"`
	Status         string `json:"status"`
	CheckedInCount int64  `json:"checkedInCount"`
	MeasuredCount  int64  `json:"measuredCount"`
	PlannedCount   int64  `json:"plannedCount"`
}

// PenyimpanLaporan memisahkan handler dari database supaya bisa
// diuji tanpa PostgreSQL.
type PenyimpanLaporan interface {
	LaporanKegiatan(ctx context.Context, posyanduID int64) ([]LaporanKegiatan, error)
}

type penyimpanLaporanDB struct{ pool *pgxpool.Pool }

// PenyimpanLaporanDB membuat penyimpan laporan dari pool PostgreSQL.
func PenyimpanLaporanDB(pool *pgxpool.Pool) PenyimpanLaporan {
	return penyimpanLaporanDB{pool: pool}
}

func (d penyimpanLaporanDB) LaporanKegiatan(ctx context.Context, posyanduID int64) ([]LaporanKegiatan, error) {
	rows, err := d.pool.Query(ctx, `
		SELECT g.id, g.title, g.date::text, g.location,
			COUNT(DISTINCT k.id),
			COUNT(DISTINCT p.id),
			COUNT(DISTINCT kh.id)
		FROM kegiatan g
		LEFT JOIN kunjungan k ON k.kegiatan_id = g.id
		LEFT JOIN penimbangan p ON p.kunjungan_id = k.id
		LEFT JOIN konfirmasi_kehadiran kh
			ON kh.kegiatan_id = g.id AND kh.status = 'BERENCANA_HADIR'
		WHERE g.posyandu_id = $1
		GROUP BY g.id, g.title, g.date, g.location
		ORDER BY g.date, g.start_time`, posyanduID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	daftar := []LaporanKegiatan{}
	for rows.Next() {
		var l LaporanKegiatan
		if err := rows.Scan(&l.ActivityID, &l.Title, &l.Date, &l.Location,
			&l.CheckedInCount, &l.MeasuredCount, &l.PlannedCount); err != nil {
			return nil, err
		}
		daftar = append(daftar, l)
	}
	return daftar, rows.Err()
}

// HandlerLaporan memegang penyimpan laporan. HariIni bisa diganti
// saat pengujian, sama seperti HandlerJadwal.
type HandlerLaporan struct {
	Simpan  PenyimpanLaporan
	HariIni func() time.Time
}

func (h HandlerLaporan) daftar(w http.ResponseWriter, r *http.Request) ([]LaporanKegiatan, bool) {
	p := PenggunaDariKonteks(r.Context())
	daftar, err := h.Simpan.LaporanKegiatan(r.Context(), p.PosyanduID)
	if err != nil {
		tulisGalat(w, http.StatusInternalServerError, "database tidak bisa dihubungi")
		return nil, false
	}
	hariIni := time.Now()
	if h.HariIni != nil {
		hariIni = h.HariIni()
	}
	for i := range daftar {
		daftar[i].Status = StatusKegiatan(daftar[i].Date, hariIni)
	}
	return daftar, true
}

// DaftarLaporan menangani GET /api/reports/activities.
func (h HandlerLaporan) DaftarLaporan(w http.ResponseWriter, r *http.Request) {
	daftar, ok := h.daftar(w, r)
	if !ok {
		return
	}
	tulisJSONData(w, http.StatusOK, map[string]any{"reports": daftar})
}

// UnduhCSV menangani GET /api/reports/activities.csv, hanya ada bila
// fitur Ekspor Laporan aktif pada konfigurasi produk.
func (h HandlerLaporan) UnduhCSV(w http.ResponseWriter, r *http.Request) {
	daftar, ok := h.daftar(w, r)
	if !ok {
		return
	}
	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", `attachment; filename="laporan-kegiatan-posyandu.csv"`)
	penulis := csv.NewWriter(w)
	_ = penulis.Write([]string{"Kegiatan", "Tanggal", "Lokasi", "Status",
		"Check-in resmi", "Ditimbang", "Berencana hadir"})
	for _, l := range daftar {
		_ = penulis.Write([]string{l.Title, l.Date, l.Location, l.Status,
			strconv.FormatInt(l.CheckedInCount, 10),
			strconv.FormatInt(l.MeasuredCount, 10),
			strconv.FormatInt(l.PlannedCount, 10)})
	}
	penulis.Flush()
}
