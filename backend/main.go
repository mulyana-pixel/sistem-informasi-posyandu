// Backend Sistem Informasi Posyandu: REST API Go di bawah /api.
// Memuat dan memvalidasi konfigurasi produk (FR-CFG-01), menyediakan
// GET /health dan GET /api/config (FR-CFG-02), serta login dan
// pemeriksaan peran (FR-AUTH-01).
package main

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"os"

	"github.com/jackc/pgx/v5/pgxpool"

	configloader "posyandu/backend/config-loader"
	"posyandu/backend/core"
)

func tulisJSON(w http.ResponseWriter, status int, isi any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(isi)
}

func main() {
	path := os.Getenv("PRODUCT_CONFIG")
	if path == "" {
		path = "config/p1-dasar.json"
	}
	konf, err := configloader.Muat(path)
	if err != nil {
		log.Fatalf("%v", err)
	}
	log.Printf("konfigurasi aktif: %s (%s)", konf.NamaProduk, path)

	var pool *pgxpool.Pool
	if databaseURL := os.Getenv("DATABASE_URL"); databaseURL != "" {
		var err error
		pool, err = core.HubungkanDB(context.Background(), databaseURL)
		if err != nil {
			log.Fatalf("%v", err)
		}
		defer pool.Close()
		balita, kegiatan, err := core.RingkasanDB(context.Background(), pool)
		if err != nil {
			log.Fatalf("membaca ringkasan database: %v", err)
		}
		log.Printf("database terhubung, migrasi dan data contoh siap: %d balita, %d kegiatan", balita, kegiatan)
	} else {
		log.Printf("DATABASE_URL tidak diatur, backend jalan tanpa database")
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		isi := map[string]any{"status": "ok", "namaProduk": konf.NamaProduk, "database": "tidak diatur"}
		if pool != nil {
			balita, kegiatan, err := core.RingkasanDB(r.Context(), pool)
			if err != nil {
				isi["database"] = "tidak terhubung"
			} else {
				isi["database"] = "terhubung"
				isi["jumlahBalita"] = balita
				isi["jumlahKegiatan"] = kegiatan
			}
		}
		tulisJSON(w, http.StatusOK, isi)
	})
	// Rahasia penanda tangan token login. Di deploy wajib diisi lewat
	// AUTH_SECRET; nilai bawaan ini hanya untuk menjalankan lokal.
	secret := os.Getenv("AUTH_SECRET")
	if secret == "" {
		secret = "rahasia-lokal-ganti-di-deploy"
		log.Printf("AUTH_SECRET tidak diatur, memakai rahasia lokal")
	}
	if pool != nil {
		mux.Handle("POST /api/auth/login",
			core.HandlerLogin(core.PencariPenggunaDB(pool), secret))
	} else {
		mux.HandleFunc("POST /api/auth/login", func(w http.ResponseWriter, r *http.Request) {
			tulisJSON(w, http.StatusServiceUnavailable,
				map[string]string{"error": "database tidak diatur, login tidak tersedia"})
		})
	}
	mux.Handle("GET /api/auth/me", core.WajibLogin(secret)(core.HandlerSaya()))
	// Data ibu dan balita (FR-DATA-01, FR-DATA-02): fitur inti, hanya
	// kader dan bidan/admin. Nomor HP mengikuti fitur Data Kontak Ibu.
	if pool != nil {
		data := core.HandlerData{
			Simpan:      core.PenyimpanDataDB(pool),
			KontakAktif: konf.Fitur.DataKontakIbu,
		}
		jagaData := func(h http.HandlerFunc) http.Handler {
			return core.WajibLogin(secret)(
				core.WajibPeran(core.PeranKader, core.PeranBidanAdmin)(h))
		}
		mux.Handle("GET /api/mothers", jagaData(data.DaftarIbu))
		mux.Handle("POST /api/mothers", jagaData(data.BuatIbu))
		mux.Handle("PUT /api/mothers/{id}", jagaData(data.UbahIbu))
		mux.Handle("GET /api/children", jagaData(data.DaftarBalita))
		mux.Handle("POST /api/children", jagaData(data.BuatBalita))
		mux.Handle("PUT /api/children/{id}", jagaData(data.UbahBalita))
		mux.Handle("GET /api/children/{id}", jagaData(data.DetailBalita))

		// Jadwal kegiatan (FR-JADWAL-01 sampai 03): fitur inti, hanya
		// kader dan bidan/admin.
		jadwal := core.HandlerJadwal{Simpan: core.PenyimpanJadwalDB(pool)}
		mux.Handle("GET /api/activities", jagaData(jadwal.DaftarKegiatan))
		mux.Handle("POST /api/activities", jagaData(jadwal.BuatKegiatan))
		mux.Handle("PUT /api/activities/{id}", jagaData(jadwal.UbahKegiatan))
		mux.Handle("GET /api/activities/next", jagaData(jadwal.KegiatanBerikutnya))

		// Kunjungan dan penimbangan (FR-KUNJ-01, FR-KUNJ-02,
		// FR-TIMBANG-01, FR-TIMBANG-02): fitur inti, hanya kader
		// dan bidan/admin.
		kunjungan := core.HandlerKunjungan{Simpan: core.PenyimpanKunjunganDB(pool)}
		mux.Handle("GET /api/activities/{id}/visits", jagaData(kunjungan.DaftarKunjungan))
		mux.Handle("POST /api/activities/{id}/check-ins", jagaData(kunjungan.CheckIn))
		mux.Handle("POST /api/visits/{id}/measurement", jagaData(kunjungan.CatatPenimbangan))

		// Laporan dasar per kegiatan (FR-LAP-01): fitur inti, hanya
		// kader dan bidan/admin. CSV mengikuti fitur Ekspor Laporan.
		laporan := core.HandlerLaporan{Simpan: core.PenyimpanLaporanDB(pool)}
		mux.Handle("GET /api/reports/activities", jagaData(laporan.DaftarLaporan))
		mux.Handle("GET /api/reports/activities.csv",
			core.WajibFitur(konf.Fitur.EksporLaporan)(jagaData(laporan.UnduhCSV)))

		// Layanan tambahan (fitur variabel): endpoint hanya ada bila
		// fiturnya dipilih pada konfigurasi produk.
		layanan := core.HandlerLayanan{Simpan: core.PenyimpanLayananDB(pool)}
		jagaFitur := func(aktif bool, h http.HandlerFunc) http.Handler {
			return core.WajibFitur(aktif)(jagaData(h))
		}
		mux.Handle("GET /api/immunizations", jagaFitur(konf.Fitur.Imunisasi, layanan.DaftarImunisasi))
		mux.Handle("POST /api/immunizations", jagaFitur(konf.Fitur.Imunisasi, layanan.BuatImunisasi))
		mux.Handle("GET /api/supplements", jagaFitur(konf.Fitur.VitaminDanPMT, layanan.DaftarVitaminPMT))
		mux.Handle("POST /api/supplements", jagaFitur(konf.Fitur.VitaminDanPMT, layanan.BuatVitaminPMT))
		mux.Handle("POST /api/counseling-materials", jagaFitur(konf.Fitur.Penyuluhan, layanan.BuatMateri))
		// Materi penyuluhan juga boleh dibaca ibu (FR-SULUH-02).
		mux.Handle("GET /api/counseling-materials",
			core.WajibFitur(konf.Fitur.Penyuluhan)(
				core.WajibLogin(secret)(
					core.WajibPeran(core.PeranKader, core.PeranBidanAdmin, core.PeranIbu)(
						http.HandlerFunc(layanan.DaftarMateri)))))
		mux.Handle("GET /api/referrals", jagaFitur(konf.Fitur.RujukanKePuskesmas, layanan.DaftarRujukan))
		mux.Handle("POST /api/referrals", jagaFitur(konf.Fitur.RujukanKePuskesmas, layanan.BuatRujukan))
		// Status tindak lanjut rujukan diubah bidan/admin (FR-RUJUK-02).
		// Portal Ibu dan Konfirmasi Kehadiran (fitur variabel):
		// hanya peran IBU, dan hanya data anaknya sendiri.
		portal := core.HandlerPortal{
			Simpan:          core.PenyimpanPortalDB(pool),
			Layanan:         core.PenyimpanLayananDB(pool),
			ImunisasiAktif:  konf.Fitur.Imunisasi,
			PenyuluhanAktif: konf.Fitur.Penyuluhan,
		}
		// Kelola akun pengguna (FR-AUTH-02) khusus bidan/admin, dan
		// buatkan akun Portal Ibu (FR-DATA-04) oleh kader/bidan.
		pengguna := core.HandlerPengguna{Simpan: core.PenyimpanPenggunaDB(pool)}
		jagaAdmin := func(h http.HandlerFunc) http.Handler {
			return core.WajibLogin(secret)(
				core.WajibPeran(core.PeranBidanAdmin)(h))
		}
		mux.Handle("GET /api/users", jagaAdmin(pengguna.DaftarPengguna))
		mux.Handle("POST /api/users", jagaAdmin(pengguna.BuatPengguna))
		mux.Handle("PATCH /api/users/{id}", jagaAdmin(pengguna.UbahPengguna))
		mux.Handle("POST /api/mothers/{id}/portal-account",
			jagaFitur(konf.Fitur.PortalIbu, pengguna.BuatAkunPortalIbu))
		jagaPortal := func(aktif bool, h http.HandlerFunc) http.Handler {
			return core.WajibFitur(aktif)(
				core.WajibLogin(secret)(
					core.WajibPeran(core.PeranIbu)(h)))
		}
		mux.Handle("GET /api/portal/me", jagaPortal(konf.Fitur.PortalIbu, portal.PortalSaya))
		mux.Handle("PUT /api/portal/activities/{id}/confirmation",
			jagaPortal(konf.Fitur.KonfirmasiKehadiran, portal.Konfirmasi))
		// Pengingat, grafik pertumbuhan, dan dashboard Puskesmas
		// (fitur variabel).
		kanal := ""
		if konf.Fitur.KanalPengingat != nil {
			kanal = *konf.Fitur.KanalPengingat
		}
		ringkasan := core.HandlerRingkasan{
			Simpan: core.PenyimpanRingkasanDB(pool), Kanal: kanal,
		}
		mux.Handle("GET /api/reminders",
			jagaFitur(konf.Fitur.PengingatJadwal, ringkasan.Pengingat))
		mux.Handle("GET /api/children/{id}/growth",
			core.WajibFitur(konf.Fitur.GrafikPertumbuhan)(
				core.WajibLogin(secret)(
					core.WajibPeran(core.PeranKader, core.PeranBidanAdmin, core.PeranIbu)(
						http.HandlerFunc(ringkasan.Pertumbuhan)))))
		mux.Handle("GET /api/dashboard/puskesmas",
			core.WajibFitur(konf.Fitur.DashboardPuskesmas)(
				core.WajibLogin(secret)(
					core.WajibPeran(core.PeranBidanAdmin)(
						http.HandlerFunc(ringkasan.DashboardPuskesmas)))))
		mux.Handle("PATCH /api/referrals/{id}",
			core.WajibFitur(konf.Fitur.RujukanKePuskesmas)(
				core.WajibLogin(secret)(
					core.WajibPeran(core.PeranBidanAdmin)(
						http.HandlerFunc(layanan.UbahStatusRujukan)))))
	}
	// Contoh route fitur variabel: hanya ada bila Portal Ibu dipilih pada
	// konfigurasi produk, dan hanya untuk peran IBU.
	mux.Handle("GET /api/portal-ibu/profil",
		core.WajibFitur(konf.Fitur.PortalIbu)(
			core.WajibLogin(secret)(
				core.WajibPeran(core.PeranIbu)(
					http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
						p := core.PenggunaDariKonteks(r.Context())
						tulisJSON(w, http.StatusOK, map[string]any{
							"pengguna": p, "ibuId": p.IbuID,
						})
					})))))

	mux.HandleFunc("GET /api/config", func(w http.ResponseWriter, r *http.Request) {
		tulisJSON(w, http.StatusOK, map[string]any{
			"namaProduk": konf.NamaProduk,
			"fiturInti":  configloader.FiturInti,
			"fitur":      konf.Fitur,
		})
	})

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	log.Printf("backend Go berjalan di :%s", port)
	log.Fatal(http.ListenAndServe(":"+port, mux))
}
