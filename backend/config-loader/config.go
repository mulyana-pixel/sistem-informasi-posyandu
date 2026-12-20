// Package configloader membaca dan memvalidasi berkas konfigurasi produk
// (FR-CFG-01): grup OR Layanan Tambahan, grup XOR Kanal Pengingat,
// dan 5 batasan lintas-pohon CTC-01 sampai CTC-05.
package configloader

import (
	"bytes"
	"encoding/json"
	"fmt"
	"os"
)

// FiturInti selalu aktif di semua konfigurasi produk.
var FiturInti = []string{
	"autentikasiDanPeran",
	"dataIbuDanBalita",
	"jadwalKegiatan",
	"pencatatanKunjungan",
	"penimbanganDanPengukuran",
	"laporanDasar",
}

type Fitur struct {
	DataKontakIbu       bool    `json:"dataKontakIbu"`
	GrafikPertumbuhan   bool    `json:"grafikPertumbuhan"`
	Imunisasi           bool    `json:"imunisasi"`
	VitaminDanPMT       bool    `json:"vitaminDanPmt"`
	Penyuluhan          bool    `json:"penyuluhan"`
	RujukanKePuskesmas  bool    `json:"rujukanKePuskesmas"`
	DashboardPuskesmas  bool    `json:"dashboardPuskesmas"`
	EksporLaporan       bool    `json:"eksporLaporan"`
	PengingatJadwal     bool    `json:"pengingatJadwal"`
	KanalPengingat      *string `json:"kanalPengingat"`
	PortalIbu           bool    `json:"portalIbu"`
	KonfirmasiKehadiran bool    `json:"konfirmasiKehadiran"`
}

type Konfigurasi struct {
	NamaProduk string `json:"namaProduk"`
	Fitur      Fitur  `json:"fitur"`
}

// Muat membaca berkas konfigurasi lalu memvalidasinya. Konfigurasi yang
// melanggar model fitur ditolak, aplikasi tidak dijalankan.
func Muat(path string) (*Konfigurasi, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, fmt.Errorf("membaca konfigurasi %s: %w", path, err)
	}
	dec := json.NewDecoder(bytes.NewReader(data))
	dec.DisallowUnknownFields()
	var k Konfigurasi
	if err := dec.Decode(&k); err != nil {
		return nil, fmt.Errorf("konfigurasi %s tidak valid: %w", path, err)
	}
	if err := k.Validasi(); err != nil {
		return nil, fmt.Errorf("konfigurasi %s ditolak: %w", path, err)
	}
	return &k, nil
}

func (k *Konfigurasi) Validasi() error {
	f := k.Fitur
	if k.NamaProduk == "" {
		return fmt.Errorf("namaProduk kosong")
	}
	// Grup OR Layanan Tambahan: minimal satu dipilih.
	if !f.Imunisasi && !f.VitaminDanPMT && !f.Penyuluhan {
		return fmt.Errorf("grup OR Layanan Tambahan: pilih minimal satu dari imunisasi, vitaminDanPmt, penyuluhan")
	}
	// Grup XOR Kanal Pengingat: tepat satu kanal bila pengingat aktif.
	if f.PengingatJadwal {
		if f.KanalPengingat == nil || (*f.KanalPengingat != "whatsapp" && *f.KanalPengingat != "sms") {
			return fmt.Errorf("grup XOR Kanal Pengingat: kanalPengingat harus whatsapp atau sms")
		}
	} else if f.KanalPengingat != nil {
		return fmt.Errorf("grup XOR Kanal Pengingat: kanalPengingat harus null bila pengingatJadwal tidak aktif")
	}
	// Batasan lintas-pohon CTC-01 sampai CTC-05.
	if f.DashboardPuskesmas && !f.EksporLaporan {
		return fmt.Errorf("CTC-01: dashboardPuskesmas membutuhkan eksporLaporan")
	}
	if f.PengingatJadwal && !f.DataKontakIbu {
		return fmt.Errorf("CTC-02: pengingatJadwal membutuhkan dataKontakIbu")
	}
	if f.RujukanKePuskesmas && !f.DashboardPuskesmas {
		return fmt.Errorf("CTC-03: rujukanKePuskesmas membutuhkan dashboardPuskesmas")
	}
	if f.PortalIbu && !f.DataKontakIbu {
		return fmt.Errorf("CTC-04: portalIbu membutuhkan dataKontakIbu")
	}
	if f.KonfirmasiKehadiran && !f.PortalIbu {
		return fmt.Errorf("CTC-05: konfirmasiKehadiran membutuhkan portalIbu")
	}
	return nil
}
