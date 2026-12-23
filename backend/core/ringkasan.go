// Berkas ini menangani Pengingat Jadwal (FR-INGAT-01 sampai
// FR-INGAT-03), Grafik Pertumbuhan (FR-GRAFIK-01), dan Dashboard
// Puskesmas (FR-LAP-02). Pengingat berupa tautan WhatsApp atau SMS
// siap kirim; kader meninjau dan mengirim sendiri, tidak ada
// pengiriman otomatis.
package core

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strconv"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Pengingat struct {
	MotherID     int64  `json:"motherId"`
	MotherName   string `json:"motherName"`
	Phone        string `json:"phone"`
	Children     string `json:"children"`
	Confirmation string `json:"confirmation"`
	Message      string `json:"message"`
	Link         string `json:"link"`
}

type TitikPertumbuhan struct {
	Date     string  `json:"date"`
	WeightKg float64 `json:"weightKg"`
	HeightCm float64 `json:"heightCm"`
}

type RingkasanKegiatan struct {
	ActivityID      int64  `json:"activityId"`
	Title           string `json:"title"`
	Date            string `json:"date"`
	CheckedInCount  int64  `json:"checkedInCount"`
	ImmunizedCount  int64  `json:"immunizedCount"`
	ReferralCount   int64  `json:"referralCount"`
	ReferralWaiting int64  `json:"referralWaiting"`
}

// PenyimpanRingkasan memisahkan handler dari database supaya bisa
// diuji tanpa PostgreSQL.
type PenyimpanRingkasan interface {
	Pengingat(ctx context.Context, posyanduID, kegiatanID int64, kanal string) (Kegiatan, []Pengingat, error)
	Pertumbuhan(ctx context.Context, balitaID int64) (Balita, []TitikPertumbuhan, error)
	DashboardPuskesmas(ctx context.Context, posyanduID int64) ([]RingkasanKegiatan, error)
}

type penyimpanRingkasanDB struct{ pool *pgxpool.Pool }

// PenyimpanRingkasanDB membuat penyimpan ringkasan dari pool PostgreSQL.
func PenyimpanRingkasanDB(pool *pgxpool.Pool) PenyimpanRingkasan {
	return penyimpanRingkasanDB{pool: pool}
}

// normalisasiNomor mengubah nomor HP Indonesia menjadi format
// internasional tanpa tanda tambah untuk tautan wa.me.
func normalisasiNomor(nomor string) string {
	var b strings.Builder
	for _, r := range nomor {
		if r >= '0' && r <= '9' {
			b.WriteRune(r)
		}
	}
	n := b.String()
	if strings.HasPrefix(n, "0") {
		n = "62" + n[1:]
	}
	return n
}

func tautanPengingat(kanal, nomor, pesan string) string {
	if kanal == "sms" {
		return "sms:" + nomor + "?body=" + url.QueryEscape(pesan)
	}
	return "https://wa.me/" + normalisasiNomor(nomor) + "?text=" + url.QueryEscape(pesan)
}

func (d penyimpanRingkasanDB) Pengingat(ctx context.Context, posyanduID, kegiatanID int64, kanal string) (Kegiatan, []Pengingat, error) {
	var k Kegiatan
	err := d.pool.QueryRow(ctx, `
		SELECT `+kolomKegiatan+` FROM kegiatan
		WHERE posyandu_id = $1 AND ($2 = 0 OR id = $2)
			AND ($2 <> 0 OR date >= CURRENT_DATE)
		ORDER BY date, start_time LIMIT 1`, posyanduID, kegiatanID).
		Scan(&k.ID, &k.Title, &k.Date, &k.StartTime, &k.EndTime, &k.Location)
	if errors.Is(err, pgx.ErrNoRows) {
		return k, nil, ErrTidakDitemukan
	}
	if err != nil {
		return k, nil, err
	}
	k.Status = StatusKegiatan(k.Date, parseTanggal(tanggalHariIni()))

	rows, err := d.pool.Query(ctx, `
		SELECT i.id, i.name, COALESCE(i.phone, ''),
			string_agg(b.name, ', ' ORDER BY b.name),
			COALESCE(MAX(kh.status), '')
		FROM ibu i
		JOIN balita b ON b.ibu_id = i.id
		LEFT JOIN konfirmasi_kehadiran kh
			ON kh.balita_id = b.id AND kh.kegiatan_id = $1
		GROUP BY i.id, i.name, i.phone
		ORDER BY i.name`, k.ID)
	if err != nil {
		return k, nil, err
	}
	defer rows.Close()
	daftar := []Pengingat{}
	for rows.Next() {
		var p Pengingat
		if err := rows.Scan(&p.MotherID, &p.MotherName, &p.Phone,
			&p.Children, &p.Confirmation); err != nil {
			return k, nil, err
		}
		p.Message = fmt.Sprintf(
			"Assalamualaikum Ibu %s, mengingatkan kegiatan %s pada %s pukul %s di %s. Ditunggu kehadiran %s ya, Bu. Terima kasih.",
			p.MotherName, k.Title, k.Date, k.StartTime, k.Location, p.Children)
		if p.Phone != "" {
			p.Link = tautanPengingat(kanal, p.Phone, p.Message)
			// Nomor ditampilkan tersamar (FR-DATA-03); tautan tetap
			// memakai nomor asli supaya bisa dikirim kader.
			p.Phone = samarkanNomor(p.Phone)
		}
		daftar = append(daftar, p)
	}
	return k, daftar, rows.Err()
}

func (d penyimpanRingkasanDB) Pertumbuhan(ctx context.Context, balitaID int64) (Balita, []TitikPertumbuhan, error) {
	var b Balita
	err := d.pool.QueryRow(ctx, `
		SELECT b.id, b.ibu_id, i.name, b.name, b.birth_date::text, b.sex
		FROM balita b JOIN ibu i ON i.id = b.ibu_id
		WHERE b.id = $1`, balitaID).
		Scan(&b.ID, &b.MotherID, &b.MotherName, &b.Name, &b.BirthDate, &b.Sex)
	if errors.Is(err, pgx.ErrNoRows) {
		return b, nil, ErrTidakDitemukan
	}
	if err != nil {
		return b, nil, err
	}
	rows, err := d.pool.Query(ctx, `
		SELECT g.date::text, p.weight_kg, p.height_cm
		FROM penimbangan p
		JOIN kunjungan k ON k.id = p.kunjungan_id
		JOIN kegiatan g ON g.id = k.kegiatan_id
		WHERE k.balita_id = $1
		ORDER BY g.date`, balitaID)
	if err != nil {
		return b, nil, err
	}
	defer rows.Close()
	titik := []TitikPertumbuhan{}
	for rows.Next() {
		var t TitikPertumbuhan
		if err := rows.Scan(&t.Date, &t.WeightKg, &t.HeightCm); err != nil {
			return b, nil, err
		}
		titik = append(titik, t)
	}
	return b, titik, rows.Err()
}

func (d penyimpanRingkasanDB) DashboardPuskesmas(ctx context.Context, posyanduID int64) ([]RingkasanKegiatan, error) {
	rows, err := d.pool.Query(ctx, `
		SELECT g.id, g.title, g.date::text,
			COUNT(DISTINCT k.id),
			(SELECT COUNT(*) FROM imunisasi i
				JOIN kunjungan kj ON kj.balita_id = i.balita_id
				WHERE kj.kegiatan_id = g.id AND i.given_at = g.date),
			(SELECT COUNT(*) FROM rujukan r
				JOIN kunjungan kj ON kj.balita_id = r.balita_id
				WHERE kj.kegiatan_id = g.id),
			(SELECT COUNT(*) FROM rujukan r
				WHERE r.status = 'MENUNGGU_TINDAK_LANJUT')
		FROM kegiatan g
		LEFT JOIN kunjungan k ON k.kegiatan_id = g.id
		WHERE g.posyandu_id = $1
		GROUP BY g.id, g.title, g.date
		ORDER BY g.date DESC`, posyanduID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	daftar := []RingkasanKegiatan{}
	for rows.Next() {
		var r RingkasanKegiatan
		if err := rows.Scan(&r.ActivityID, &r.Title, &r.Date, &r.CheckedInCount,
			&r.ImmunizedCount, &r.ReferralCount, &r.ReferralWaiting); err != nil {
			return nil, err
		}
		daftar = append(daftar, r)
	}
	return daftar, rows.Err()
}

// HandlerRingkasan memegang penyimpan ringkasan dan kanal pengingat
// dari konfigurasi produk.
type HandlerRingkasan struct {
	Simpan PenyimpanRingkasan
	Kanal  string
}

// Pengingat menangani GET /api/reminders, kegiatan berikutnya atau
// ?activityId= untuk kegiatan tertentu.
func (h HandlerRingkasan) Pengingat(w http.ResponseWriter, r *http.Request) {
	kegiatanID, _ := strconv.ParseInt(r.URL.Query().Get("activityId"), 10, 64)
	p := PenggunaDariKonteks(r.Context())
	kegiatan, daftar, err := h.Simpan.Pengingat(r.Context(), p.PosyanduID, kegiatanID, h.Kanal)
	if errors.Is(err, ErrTidakDitemukan) {
		tulisGalat(w, http.StatusNotFound, "kegiatan tidak ditemukan")
		return
	}
	if err != nil {
		tulisGalat(w, http.StatusInternalServerError, "database tidak bisa dihubungi")
		return
	}
	tulisJSONData(w, http.StatusOK, map[string]any{
		"activity": kegiatan, "channel": h.Kanal, "reminders": daftar,
	})
}

// Pertumbuhan menangani GET /api/children/{id}/growth.
func (h HandlerRingkasan) Pertumbuhan(w http.ResponseWriter, r *http.Request) {
	balitaID, ok := idPath(w, r, "id balita tidak valid")
	if !ok {
		return
	}
	balita, titik, err := h.Simpan.Pertumbuhan(r.Context(), balitaID)
	// Ibu hanya boleh melihat grafik anaknya sendiri (FR-PORTAL-03).
	if err == nil {
		p := PenggunaDariKonteks(r.Context())
		ibuSaja := len(p.Roles) == 1 && p.Roles[0] == PeranIbu
		if ibuSaja && (p.IbuID == nil || balita.MotherID != *p.IbuID) {
			tulisGalat(w, http.StatusForbidden, "hanya data anak sendiri yang bisa dilihat")
			return
		}
	}
	if errors.Is(err, ErrTidakDitemukan) {
		tulisGalat(w, http.StatusNotFound, "balita tidak ditemukan")
		return
	}
	if err != nil {
		tulisGalat(w, http.StatusInternalServerError, "database tidak bisa dihubungi")
		return
	}
	tulisJSONData(w, http.StatusOK, map[string]any{
		"child": balita, "points": titik,
	})
}

// DashboardPuskesmas menangani GET /api/dashboard/puskesmas.
func (h HandlerRingkasan) DashboardPuskesmas(w http.ResponseWriter, r *http.Request) {
	p := PenggunaDariKonteks(r.Context())
	daftar, err := h.Simpan.DashboardPuskesmas(r.Context(), p.PosyanduID)
	if err != nil {
		tulisGalat(w, http.StatusInternalServerError, "database tidak bisa dihubungi")
		return
	}
	tulisJSONData(w, http.StatusOK, map[string]any{"activities": daftar})
}

// samarkanNomor menyembunyikan bagian tengah nomor HP, menyisakan
// 4 digit awal dan 3 digit akhir.
func samarkanNomor(nomor string) string {
	if len(nomor) <= 7 {
		return nomor
	}
	return nomor[:4] + strings.Repeat("*", len(nomor)-7) + nomor[len(nomor)-3:]
}
