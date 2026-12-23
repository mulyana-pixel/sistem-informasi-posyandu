// Berkas ini menangani Portal Ibu (FR-PORTAL-01 sampai FR-PORTAL-03)
// dan Konfirmasi Kehadiran (FR-KONF-01 sampai FR-KONF-03). Ibu hanya
// melihat data anaknya sendiri dan bersifat lihat-saja, kecuali
// menyatakan berencana hadir atau batal. Konfirmasi tidak membuat
// kunjungan dan tidak masuk laporan kehadiran.
package core

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type AnakPortal struct {
	ID           int64        `json:"id"`
	Name         string       `json:"name"`
	BirthDate    string       `json:"birthDate"`
	Sex          string       `json:"sex"`
	Measurement  *Penimbangan `json:"lastMeasurement,omitempty"`
	Confirmation string       `json:"confirmation,omitempty"`
}

type PortalSaya struct {
	MotherName    string             `json:"motherName"`
	NextActivity  *Kegiatan          `json:"nextActivity"`
	Children      []AnakPortal       `json:"children"`
	Immunizations []Imunisasi        `json:"immunizations,omitempty"`
	Materials     []MateriPenyuluhan `json:"materials,omitempty"`
}

// PenyimpanPortal memisahkan handler dari database supaya bisa
// diuji tanpa PostgreSQL.
type PenyimpanPortal interface {
	PortalSaya(ctx context.Context, posyanduID, ibuID int64, mulai string) (PortalSaya, error)
	Konfirmasi(ctx context.Context, ibuID, kegiatanID, balitaID int64, status string) error
}

type penyimpanPortalDB struct{ pool *pgxpool.Pool }

// PenyimpanPortalDB membuat penyimpan portal dari pool PostgreSQL.
func PenyimpanPortalDB(pool *pgxpool.Pool) PenyimpanPortal {
	return penyimpanPortalDB{pool: pool}
}

func (d penyimpanPortalDB) PortalSaya(ctx context.Context, posyanduID, ibuID int64, mulai string) (PortalSaya, error) {
	var portal PortalSaya
	err := d.pool.QueryRow(ctx, `SELECT name FROM ibu WHERE id = $1`, ibuID).
		Scan(&portal.MotherName)
	if errors.Is(err, pgx.ErrNoRows) {
		return portal, ErrTidakDitemukan
	}
	if err != nil {
		return portal, err
	}

	var k Kegiatan
	err = d.pool.QueryRow(ctx, `
		SELECT `+kolomKegiatan+` FROM kegiatan
		WHERE posyandu_id = $1 AND date >= $2
		ORDER BY date, start_time LIMIT 1`, posyanduID, mulai).
		Scan(&k.ID, &k.Title, &k.Date, &k.StartTime, &k.EndTime, &k.Location)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return portal, err
	}
	if err == nil {
		k.Status = StatusKegiatan(k.Date, parseTanggal(mulai))
		portal.NextActivity = &k
	}

	rows, err := d.pool.Query(ctx, `
		SELECT b.id, b.name, b.birth_date::text, b.sex,
			(SELECT p.weight_kg FROM penimbangan p
				JOIN kunjungan kj ON kj.id = p.kunjungan_id
				WHERE kj.balita_id = b.id ORDER BY p.measured_at DESC LIMIT 1),
			(SELECT p.height_cm FROM penimbangan p
				JOIN kunjungan kj ON kj.id = p.kunjungan_id
				WHERE kj.balita_id = b.id ORDER BY p.measured_at DESC LIMIT 1),
			COALESCE((SELECT kh.status FROM konfirmasi_kehadiran kh
				WHERE kh.balita_id = b.id AND kh.kegiatan_id = $2), '')
		FROM balita b
		WHERE b.ibu_id = $1
		ORDER BY b.name`, ibuID, kegiatanIDAtauNol(portal.NextActivity))
	if err != nil {
		return portal, err
	}
	defer rows.Close()
	portal.Children = []AnakPortal{}
	for rows.Next() {
		var a AnakPortal
		var berat, tinggi *float64
		if err := rows.Scan(&a.ID, &a.Name, &a.BirthDate, &a.Sex,
			&berat, &tinggi, &a.Confirmation); err != nil {
			return portal, err
		}
		if berat != nil && tinggi != nil {
			a.Measurement = &Penimbangan{WeightKg: *berat, HeightCm: *tinggi}
		}
		portal.Children = append(portal.Children, a)
	}
	return portal, rows.Err()
}

func kegiatanIDAtauNol(k *Kegiatan) int64 {
	if k == nil {
		return 0
	}
	return k.ID
}

func (d penyimpanPortalDB) Konfirmasi(ctx context.Context, ibuID, kegiatanID, balitaID int64, status string) error {
	// Hanya anak milik ibu yang login yang bisa dikonfirmasi.
	tag, err := d.pool.Exec(ctx, `
		INSERT INTO konfirmasi_kehadiran (balita_id, kegiatan_id, status)
		SELECT b.id, g.id, $4
		FROM balita b, kegiatan g
		WHERE b.id = $3 AND b.ibu_id = $1 AND g.id = $2
		ON CONFLICT (balita_id, kegiatan_id) DO UPDATE
		SET status = EXCLUDED.status, updated_at = now()`,
		ibuID, kegiatanID, balitaID, status)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrTidakDitemukan
	}
	return nil
}

// HandlerPortal memegang penyimpan portal ibu. Layanan dipakai
// untuk riwayat imunisasi dan materi penyuluhan anak sendiri
// (FR-PORTAL-02) bila fitur itu aktif.
type HandlerPortal struct {
	Simpan          PenyimpanPortal
	Layanan         PenyimpanLayanan
	ImunisasiAktif  bool
	PenyuluhanAktif bool
}

func ibuIDDari(w http.ResponseWriter, r *http.Request) (int64, bool) {
	p := PenggunaDariKonteks(r.Context())
	if p.IbuID == nil {
		tulisGalat(w, http.StatusForbidden, "akun ini tidak terhubung ke data ibu")
		return 0, false
	}
	return *p.IbuID, true
}

// PortalSaya menangani GET /api/portal/me.
func (h HandlerPortal) PortalSaya(w http.ResponseWriter, r *http.Request) {
	ibuID, ok := ibuIDDari(w, r)
	if !ok {
		return
	}
	p := PenggunaDariKonteks(r.Context())
	mulai := tanggalHariIni()
	portal, err := h.Simpan.PortalSaya(r.Context(), p.PosyanduID, ibuID, mulai)
	if errors.Is(err, ErrTidakDitemukan) {
		tulisGalat(w, http.StatusNotFound, "data ibu tidak ditemukan")
		return
	}
	if err != nil {
		tulisGalat(w, http.StatusInternalServerError, "database tidak bisa dihubungi")
		return
	}
	if h.Layanan != nil && h.ImunisasiAktif {
		portal.Immunizations = []Imunisasi{}
		for _, anak := range portal.Children {
			daftar, err := h.Layanan.DaftarImunisasi(r.Context(), anak.ID)
			if err == nil {
				portal.Immunizations = append(portal.Immunizations, daftar...)
			}
		}
	}
	if h.Layanan != nil && h.PenyuluhanAktif {
		if daftar, err := h.Layanan.DaftarMateri(r.Context()); err == nil {
			portal.Materials = daftar
		}
	}
	tulisJSONData(w, http.StatusOK, map[string]any{"portal": portal})
}

// Konfirmasi menangani PUT /api/portal/activities/{id}/confirmation,
// isi {childId, status} dengan status BERENCANA_HADIR atau BATAL.
func (h HandlerPortal) Konfirmasi(w http.ResponseWriter, r *http.Request) {
	kegiatanID, ok := idPath(w, r, "id kegiatan tidak valid")
	if !ok {
		return
	}
	ibuID, ok := ibuIDDari(w, r)
	if !ok {
		return
	}
	var req struct {
		ChildID int64  `json:"childId"`
		Status  string `json:"status"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil ||
		req.ChildID <= 0 ||
		(req.Status != "BERENCANA_HADIR" && req.Status != "BATAL") {
		tulisGalat(w, http.StatusBadRequest,
			"childId wajib diisi dan status harus BERENCANA_HADIR atau BATAL")
		return
	}
	err := h.Simpan.Konfirmasi(r.Context(), ibuID, kegiatanID, req.ChildID, req.Status)
	if errors.Is(err, ErrTidakDitemukan) {
		tulisGalat(w, http.StatusNotFound, "kegiatan atau anak tidak ditemukan")
		return
	}
	if err != nil {
		tulisGalat(w, http.StatusInternalServerError, "database tidak bisa dihubungi")
		return
	}
	tulisJSONData(w, http.StatusOK, map[string]any{
		"activityId": kegiatanID, "childId": req.ChildID, "status": req.Status,
	})
}

func parseTanggal(s string) time.Time {
	t, _ := time.Parse("2006-01-02", s)
	return t
}

func tanggalHariIni() string {
	return time.Now().Format("2006-01-02")
}
