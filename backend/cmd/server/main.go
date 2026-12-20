// Backend Sistem Informasi Posyandu: REST API Go di bawah /api.
// Kerangka awal: memuat dan memvalidasi konfigurasi produk (FR-CFG-01),
// lalu menyediakan GET /health dan GET /api/config (FR-CFG-02).
package main

import (
	"encoding/json"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"time"

	"posyandu/backend/core/config"
)

func tulisJSON(w http.ResponseWriter, status int, isi any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(isi)
}

// cekDatabase memeriksa PostgreSQL bisa dihubungi lewat TCP.
// Query data menyusul bersama fitur inti.
func cekDatabase() string {
	raw := os.Getenv("DATABASE_URL")
	if raw == "" {
		return "tidak diatur"
	}
	u, err := url.Parse(raw)
	if err != nil || u.Host == "" {
		return "DATABASE_URL tidak valid"
	}
	conn, err := net.DialTimeout("tcp", u.Host, 2*time.Second)
	if err != nil {
		return "tidak terhubung"
	}
	_ = conn.Close()
	return "terhubung"
}

func main() {
	path := os.Getenv("PRODUCT_CONFIG")
	if path == "" {
		path = "config/p1-dasar.json"
	}
	konf, err := config.Muat(path)
	if err != nil {
		log.Fatalf("%v", err)
	}
	log.Printf("konfigurasi aktif: %s (%s)", konf.NamaProduk, path)

	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		tulisJSON(w, http.StatusOK, map[string]any{
			"status":     "ok",
			"namaProduk": konf.NamaProduk,
			"database":   cekDatabase(),
		})
	})
	mux.HandleFunc("GET /api/config", func(w http.ResponseWriter, r *http.Request) {
		tulisJSON(w, http.StatusOK, map[string]any{
			"namaProduk": konf.NamaProduk,
			"fiturInti":  config.FiturInti,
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
