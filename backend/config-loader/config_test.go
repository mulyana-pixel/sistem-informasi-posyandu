package configloader

import "testing"

func kanal(s string) *string { return &s }

func TestKonfigurasiValid(t *testing.T) {
	kasus := []Konfigurasi{
		{NamaProduk: "Posyandu Dasar", Fitur: Fitur{GrafikPertumbuhan: true, Penyuluhan: true}},
		{NamaProduk: "Posyandu Menengah", Fitur: Fitur{
			DataKontakIbu: true, GrafikPertumbuhan: true, Imunisasi: true, Penyuluhan: true,
			PengingatJadwal: true, KanalPengingat: kanal("sms"),
			PortalIbu: true, KonfirmasiKehadiran: true}},
		{NamaProduk: "Posyandu Lengkap", Fitur: Fitur{
			DataKontakIbu: true, GrafikPertumbuhan: true, Imunisasi: true, VitaminDanPMT: true,
			Penyuluhan: true, RujukanKePuskesmas: true, DashboardPuskesmas: true, EksporLaporan: true,
			PengingatJadwal: true, KanalPengingat: kanal("whatsapp"),
			PortalIbu: true, KonfirmasiKehadiran: true}},
	}
	for _, k := range kasus {
		if err := k.Validasi(); err != nil {
			t.Errorf("%s seharusnya valid: %v", k.NamaProduk, err)
		}
	}
}

func TestKonfigurasiDitolak(t *testing.T) {
	kasus := map[string]Konfigurasi{
		"OR kosong":         {NamaProduk: "X", Fitur: Fitur{}},
		"XOR kosong":        {NamaProduk: "X", Fitur: Fitur{Penyuluhan: true, DataKontakIbu: true, PengingatJadwal: true}},
		"CTC-03 rujukan":    {NamaProduk: "X", Fitur: Fitur{Penyuluhan: true, RujukanKePuskesmas: true}},
		"CTC-05 konfirmasi": {NamaProduk: "X", Fitur: Fitur{Penyuluhan: true, KonfirmasiKehadiran: true}},
	}
	for nama, k := range kasus {
		if err := k.Validasi(); err == nil {
			t.Errorf("%s seharusnya ditolak", nama)
		}
	}
}
